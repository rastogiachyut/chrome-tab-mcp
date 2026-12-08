// Native messaging host, launched by Chrome when the extension connects.
// Relays newline-delimited JSON from local socket clients (the MCP server) to the
// extension over stdio (Chrome's 4-byte length-prefixed framing), and routes replies back.
// stdout is reserved for Chrome: log only to stderr.
import fs from "node:fs";
import net from "node:net";
import { socketPath } from "./socket-path.js";

const SOCK = socketPath();
const log = (...a) => console.error("[tab-bridge host]", ...a);

// ---- Chrome side (stdin/stdout) ----
function sendToChrome(obj) {
  const body = Buffer.from(JSON.stringify(obj), "utf8");
  const header = Buffer.alloc(4);
  header.writeUInt32LE(body.length, 0);
  process.stdout.write(Buffer.concat([header, body]));
}

let inBuf = Buffer.alloc(0);
process.stdin.on("data", (chunk) => {
  inBuf = Buffer.concat([inBuf, chunk]);
  while (inBuf.length >= 4) {
    const len = inBuf.readUInt32LE(0);
    if (inBuf.length < 4 + len) break;
    const msg = JSON.parse(inBuf.subarray(4, 4 + len).toString("utf8"));
    inBuf = inBuf.subarray(4 + len);
    onChromeMessage(msg);
  }
});
process.stdin.on("end", shutdown);

// ---- Routing ----
let nextId = 1;
const pending = new Map(); // hostId -> { socket, clientId }

function onChromeMessage(msg) {
  const p = pending.get(msg.id);
  if (!p) return;
  pending.delete(msg.id);
  if (!p.socket.destroyed) p.socket.write(JSON.stringify({ ...msg, id: p.clientId }) + "\n");
}

// ---- Local socket side ----
try { fs.unlinkSync(SOCK); } catch {}
const server = net.createServer((socket) => {
  let buf = "";
  socket.setEncoding("utf8");
  socket.on("data", (d) => {
    buf += d;
    let nl;
    while ((nl = buf.indexOf("\n")) >= 0) {
      const line = buf.slice(0, nl).trim();
      buf = buf.slice(nl + 1);
      if (!line) continue;
      let req;
      try { req = JSON.parse(line); } catch { continue; }
      const hostId = nextId++;
      pending.set(hostId, { socket, clientId: req.id });
      sendToChrome({ id: hostId, method: req.method, params: req.params });
    }
  });
  socket.on("close", () => {
    for (const [k, v] of pending) if (v.socket === socket) pending.delete(k);
  });
  socket.on("error", () => {});
});

let myIno = null;
const oldMask = process.umask(0o177); // socket file created as 0600
server.listen(SOCK, () => {
  process.umask(oldMask);
  myIno = fs.statSync(SOCK).ino;
  log("listening on", SOCK);
});

function shutdown() {
  try { if (myIno !== null && fs.statSync(SOCK).ino === myIno) fs.unlinkSync(SOCK); } catch {}
  process.exit(0);
}
process.on("SIGTERM", shutdown);
process.on("SIGINT", shutdown);
