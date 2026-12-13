#!/usr/bin/env node
// Checks each link in the chain: native host registered -> bridge socket up -> extension answers
// -> MCP server registered with the clients (Claude Code, ZCode).
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import net from "node:net";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { socketPath } from "../host/socket-path.js";

const MCP_NAME = "chrome-tabs";
const serverPath = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "mcp", "server.js");

const sock = socketPath();
const ok = (m) => console.log("✓", m);
const bad = (m) => {
  console.log("✗", m);
  process.exitCode = 1;
};

if (!fs.existsSync(new URL("../host/run-host.sh", import.meta.url))) bad("Not set up yet: run `npm run setup`.");
else ok("Native host wrapper present");

if (!fs.existsSync(sock)) {
  bad(`No bridge socket at ${sock}. Is the browser open with the 'Claude Tab Bridge' extension loaded and enabled?`);
} else {
  const s = net.createConnection(sock);
  const t = setTimeout(() => (bad("Bridge socket exists but the extension did not answer."), s.destroy()), 15000);
  s.on("connect", () => s.write(JSON.stringify({ id: 1, method: "list_windows" }) + "\n"));
  s.on("data", (d) => {
    clearTimeout(t);
    const msg = JSON.parse(String(d).split("\n")[0]);
    if (msg.error) bad(`Extension error: ${msg.error}`);
    else ok(`Extension connected: ${msg.result.length} window(s), ${msg.result.reduce((n, w) => n + w.tabCount, 0)} tab(s)`);
    s.end();
  });
  s.on("error", (e) => (clearTimeout(t), bad(`Cannot reach bridge: ${e.message}`)));
}

// Claude Code registration (only checked when the CLI is installed).
try {
  execFileSync("claude", ["--version"], { stdio: "ignore" });
  const list = execFileSync("claude", ["mcp", "list"], { encoding: "utf8", timeout: 15000 });
  if (list.includes(MCP_NAME)) ok(`Registered with Claude Code as "${MCP_NAME}"`);
  else bad(`Not registered with Claude Code. Run: claude mcp add --scope user ${MCP_NAME} -- node ${serverPath}`);
} catch {
  console.log("· Claude Code CLI not found — skipped");
}

// ZCode registration (user scope: ~/.zcode/cli/config.json -> mcp.servers).
const zcodeConfigPath = path.join(os.homedir(), ".zcode", "cli", "config.json");
if (!fs.existsSync(path.join(os.homedir(), ".zcode"))) {
  console.log("· ZCode not installed — skipped");
} else {
  try {
    const cfg = JSON.parse(fs.readFileSync(zcodeConfigPath, "utf8"));
    const entry = cfg.mcp && cfg.mcp.servers && cfg.mcp.servers[MCP_NAME];
    if (!entry) {
      bad(`Not registered with ZCode. Re-run \`npm run setup\` (adds "${MCP_NAME}" to ${zcodeConfigPath}).`);
    } else if (entry.command !== process.execPath || !entry.args || !entry.args.includes(serverPath)) {
      bad(`ZCode entry for "${MCP_NAME}" points elsewhere (${JSON.stringify(entry)}). Re-run \`npm run setup\`.`);
    } else {
      ok(`Registered with ZCode as "${MCP_NAME}" (${zcodeConfigPath})`);
    }
  } catch (e) {
    bad(`Could not read ${zcodeConfigPath}: ${e.message}`);
  }
}
