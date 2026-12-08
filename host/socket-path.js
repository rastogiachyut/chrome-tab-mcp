// Where the native host listens and the MCP server connects.
// Prefers $XDG_RUNTIME_DIR (per-user, mode 0700); falls back to a private dir in /tmp.
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

export function socketPath() {
  if (process.env.CLAUDE_TAB_BRIDGE_SOCKET) return process.env.CLAUDE_TAB_BRIDGE_SOCKET;
  const uid = os.userInfo().uid;
  let dir = process.env.XDG_RUNTIME_DIR || `/run/user/${uid}`;
  if (!fs.existsSync(dir)) {
    dir = path.join(os.tmpdir(), `claude-tab-bridge-${uid}`);
    fs.mkdirSync(dir, { recursive: true, mode: 0o700 });
    fs.chmodSync(dir, 0o700);
  }
  return path.join(dir, "claude-tab-bridge.sock");
}
