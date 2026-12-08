#!/usr/bin/env node
// Checks each link in the chain: native host registered -> bridge socket up -> extension answers.
import fs from "node:fs";
import net from "node:net";
import { socketPath } from "../host/socket-path.js";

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
  const t = setTimeout(() => (bad("Bridge socket exists but the extension did not answer."), s.destroy()), 5000);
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
