#!/usr/bin/env node
// Registers the native messaging host with Chrome for this user.
//   node scripts/install.js            install (Google Chrome)
//   node scripts/install.js --chromium install for Chromium (non-snap) instead
//   node scripts/install.js --uninstall
import crypto from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const HOST_NAME = "com.claude.tab_bridge";
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const args = process.argv.slice(2);
const browserDir = args.includes("--chromium") ? "chromium" : "google-chrome";
const nmDir = path.join(os.homedir(), ".config", browserDir, "NativeMessagingHosts");
const manifestPath = path.join(nmDir, `${HOST_NAME}.json`);
const wrapper = path.join(root, "host", "run-host.sh");

if (args.includes("--uninstall")) {
  for (const f of [manifestPath, wrapper]) fs.rmSync(f, { force: true });
  console.log("Removed", manifestPath);
  process.exit(0);
}

// Extension id is derived from the public key pinned in extension/manifest.json.
const extManifest = JSON.parse(fs.readFileSync(path.join(root, "extension", "manifest.json"), "utf8"));
const der = Buffer.from(extManifest.key, "base64");
const extId = [...crypto.createHash("sha256").update(der).digest("hex").slice(0, 32)]
  .map((h) => String.fromCharCode(97 + parseInt(h, 16)))
  .join("");

// Chrome launches the host with a minimal environment, so pin the absolute node path.
fs.writeFileSync(wrapper, `#!/bin/sh\nexec "${process.execPath}" "${path.join(root, "host", "native-host.js")}" "$@"\n`, { mode: 0o755 });

fs.mkdirSync(nmDir, { recursive: true });
fs.writeFileSync(
  manifestPath,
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
  ) + "\n",
);

console.log(`Native host registered: ${manifestPath}
Extension id: ${extId}

Next:
  1. Open chrome://extensions, enable Developer mode, click "Load unpacked",
     and pick: ${path.join(root, "extension")}
  2. Register the MCP server with Claude Code:
     claude mcp add --scope user chrome-tabs -- node ${path.join(root, "mcp", "server.js")}`);
