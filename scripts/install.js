#!/usr/bin/env node
// One-step setup: registers the native messaging host with your browser(s) and the
// MCP server with Claude Code.
//
//   npm run setup                         auto-detect installed browsers
//   npm run setup -- --browser=chromium   only one browser (chrome|chromium|brave|edge)
//   npm run setup -- --no-claude          skip `claude mcp add`
//   npm run unregister                    undo all of the above
import { execFileSync } from "node:child_process";
import crypto from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const HOST_NAME = "com.claude.tab_bridge";
const MCP_NAME = "chrome-tabs";
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const args = process.argv.slice(2);
const flag = (name) => args.find((a) => a === `--${name}` || a.startsWith(`--${name}=`));
const uninstall = !!flag("uninstall");
const home = os.homedir();

// Native messaging host directories (user-level) per browser and OS.
const BROWSERS = {
  linux: {
    chrome: ".config/google-chrome",
    chromium: ".config/chromium",
    brave: ".config/BraveSoftware/Brave-Browser",
    edge: ".config/microsoft-edge",
  },
  darwin: {
    chrome: "Library/Application Support/Google/Chrome",
    chromium: "Library/Application Support/Chromium",
    brave: "Library/Application Support/BraveSoftware/Brave-Browser",
    edge: "Library/Application Support/Microsoft Edge",
  },
}[process.platform];

if (!BROWSERS) {
  console.error(`Unsupported platform "${process.platform}". Linux and macOS are supported.`);
  process.exit(1);
}

const only = flag("browser")?.split("=")[1];
if (only && !BROWSERS[only]) {
  console.error(`Unknown browser "${only}". Use one of: ${Object.keys(BROWSERS).join(", ")}`);
  process.exit(1);
}
const targets = Object.entries(BROWSERS)
  .filter(([name, dir]) => (only ? name === only : uninstall || fs.existsSync(path.join(home, dir))))
  .map(([name, dir]) => ({ name, file: path.join(home, dir, "NativeMessagingHosts", `${HOST_NAME}.json`) }));

const wrapper = path.join(root, "host", "run-host.sh");
const hasClaude = (() => {
  try {
    execFileSync("claude", ["--version"], { stdio: "ignore" });
    return true;
  } catch {
    return false;
  }
})();

if (uninstall) {
  for (const t of targets) fs.rmSync(t.file, { force: true });
  fs.rmSync(wrapper, { force: true });
  console.log("Removed native host registrations.");
  if (hasClaude) {
    try {
      execFileSync("claude", ["mcp", "remove", "--scope", "user", MCP_NAME], { stdio: "inherit" });
    } catch {}
  }
  console.log("Remove the 'Claude Tab Bridge' extension from your browser's extensions page to finish.");
  process.exit(0);
}

if (!targets.length) {
  console.error("No supported browser profile found. Start your browser once, or pass --browser=<name>.");
  process.exit(1);
}

// Extension id is derived from the public key pinned in extension/manifest.json,
// so it is the same for everyone who loads this folder.
const extManifest = JSON.parse(fs.readFileSync(path.join(root, "extension", "manifest.json"), "utf8"));
const der = Buffer.from(extManifest.key, "base64");
const extId = [...crypto.createHash("sha256").update(der).digest("hex").slice(0, 32)]
  .map((h) => String.fromCharCode(97 + parseInt(h, 16)))
  .join("");

// Browsers launch the host with a minimal environment, so pin the absolute node path.
fs.writeFileSync(wrapper, `#!/bin/sh\nexec "${process.execPath}" "${path.join(root, "host", "native-host.js")}" "$@"\n`, {
  mode: 0o755,
});

const hostManifest =
  JSON.stringify(
    {
      name: HOST_NAME,
      description: "Claude Tab Bridge native host",
      path: wrapper,
      type: "stdio",
      allowed_origins: [`chrome-extension://${extId}/`],
    },
    null,
    2,
  ) + "\n";

for (const t of targets) {
  fs.mkdirSync(path.dirname(t.file), { recursive: true });
  fs.writeFileSync(t.file, hostManifest);
  console.log(`✓ Native host registered for ${t.name}: ${t.file}`);
}

const serverPath = path.join(root, "mcp", "server.js");
let claudeDone = false;
if (!flag("no-claude") && hasClaude) {
  try {
    execFileSync("claude", ["mcp", "remove", "--scope", "user", MCP_NAME], { stdio: "ignore" });
  } catch {}
  try {
    execFileSync("claude", ["mcp", "add", "--scope", "user", MCP_NAME, "--", process.execPath, serverPath], {
      stdio: "ignore",
    });
    claudeDone = true;
    console.log(`✓ MCP server "${MCP_NAME}" added to Claude Code (user scope)`);
  } catch (e) {
    console.warn(`! Could not run "claude mcp add": ${e.message}`);
  }
}

console.log(`
Extension id: ${extId}

Remaining step:
  Open your browser's extensions page (chrome://extensions), turn on Developer mode,
  click "Load unpacked" and choose:
    ${path.join(root, "extension")}
${
  claudeDone
    ? ""
    : `
Then register the MCP server with Claude Code:
  claude mcp add --scope user ${MCP_NAME} -- ${process.execPath} ${serverPath}
`
}
Restart Claude Code and ask it to "list my tabs".`);
