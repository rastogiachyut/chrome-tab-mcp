#!/usr/bin/env node
// MCP server (stdio) for Claude Code, ZCode and any MCP client. Each tool call is
// forwarded over a local Unix socket to the native host, which relays it to the
// Chrome extension.
import net from "node:net";
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { z } from "zod";
import { socketPath } from "../host/socket-path.js";

const TIMEOUT_MS = 15000;
const COLORS = ["grey", "blue", "red", "yellow", "green", "pink", "purple", "cyan", "orange"];

function callBridge(method, params = {}) {
  return new Promise((resolve, reject) => {
    const sock = net.createConnection(socketPath());
    let buf = "";
    const timer = setTimeout(() => {
      sock.destroy();
      reject(new Error(`Timed out waiting for Chrome (${method}).`));
    }, TIMEOUT_MS);
    sock.setEncoding("utf8");
    sock.on("connect", () => sock.write(JSON.stringify({ id: 1, method, params }) + "\n"));
    sock.on("data", (d) => {
      buf += d;
      const nl = buf.indexOf("\n");
      if (nl < 0) return;
      clearTimeout(timer);
      sock.end();
      const msg = JSON.parse(buf.slice(0, nl));
      msg.error ? reject(new Error(msg.error)) : resolve(msg.result);
    });
    sock.on("error", (e) => {
      clearTimeout(timer);
      reject(
        e.code === "ENOENT" || e.code === "ECONNREFUSED"
          ? new Error("Chrome bridge not running. Is Chrome open with the 'Claude Tab Bridge' extension loaded and enabled?")
          : e,
      );
    });
  });
}

const ok = (data) => ({ content: [{ type: "text", text: JSON.stringify(data) }] });
const fail = (e) => ({ content: [{ type: "text", text: `Error: ${e.message}` }], isError: true });

const server = new McpServer({ name: "chrome-tabs", version: "0.1.0" });

function tool(name, description, inputSchema, run, annotations = {}) {
  server.registerTool(name, { description, inputSchema, annotations }, async (args) => {
    try {
      return ok(await run(args ?? {}));
    } catch (e) {
      return fail(e);
    }
  });
}

const tabIds = z.array(z.number().int()).min(1).describe("Chrome tab ids (from list_tabs)");
const color = z.enum(COLORS).optional().describe("Group color");

tool(
  "list_tabs",
  "List open Chrome tabs (id, windowId, index, groupId, title, url, active, pinned, audible, lastAccessed). Optionally filter by window, group, or a case-insensitive substring of title/url.",
  {
    windowId: z.number().int().optional(),
    groupId: z.number().int().optional(),
    query: z.string().optional().describe("Substring match on title or URL"),
  },
  async ({ windowId, groupId, query }) => {
    let tabs = await callBridge("list_tabs", { windowId, groupId });
    if (query) {
      const q = query.toLowerCase();
      tabs = tabs.filter((t) => (t.title || "").toLowerCase().includes(q) || (t.url || "").toLowerCase().includes(q));
    }
    return tabs;
  },
  { readOnlyHint: true },
);

tool("list_windows", "List Chrome windows with tab counts.", {}, () => callBridge("list_windows"), { readOnlyHint: true });

tool(
  "list_groups",
  "List tab groups (id, title, color, collapsed, windowId, tabIds).",
  { windowId: z.number().int().optional() },
  (a) => callBridge("list_groups", a),
  { readOnlyHint: true },
);

tool(
  "open_tabs",
  "Open one or more URLs in new tabs, optionally in a given window and/or adding them to an existing group.",
  {
    urls: z.array(z.string()).min(1),
    windowId: z.number().int().optional(),
    groupId: z.number().int().optional().describe("Existing group to add the new tabs to"),
    active: z.boolean().optional().describe("Focus the new tab(s); default false"),
  },
  (a) => callBridge("open_tabs", a),
);

tool(
  "close_tabs",
  "Close tabs by id. Closed tabs remain recoverable from Chrome's History > Recently closed.",
  { tabIds },
  (a) => callBridge("close_tabs", a),
  { destructiveHint: true },
);

tool("focus_tab", "Switch to a tab and focus its window.", { tabId: z.number().int() }, (a) => callBridge("focus_tab", a));

tool(
  "group_tabs",
  "Put tabs into a group. Creates a new group unless groupId is given. Optionally set title, color and collapsed state. Tabs must be in the same window as the group.",
  {
    tabIds,
    groupId: z.number().int().optional().describe("Add to this existing group instead of creating one"),
    title: z.string().optional(),
    color,
    collapsed: z.boolean().optional(),
  },
  (a) => callBridge("group_tabs", a),
);

tool(
  "update_group",
  "Rename, recolor, collapse or expand a tab group.",
  { groupId: z.number().int(), title: z.string().optional(), color, collapsed: z.boolean().optional() },
  (a) => callBridge("update_group", a),
);

tool("ungroup_tabs", "Remove tabs from their groups (tabs stay open).", { tabIds }, (a) => callBridge("ungroup_tabs", a));

tool(
  "close_group",
  "Close a tab group AND all tabs in it. To just fold a group away, use update_group with collapsed=true.",
  { groupId: z.number().int() },
  (a) => callBridge("close_group", a),
  { destructiveHint: true },
);

tool(
  "move_tabs",
  "Move tabs to a position (index, -1 = end), optionally into another window.",
  { tabIds, index: z.number().int().optional(), windowId: z.number().int().optional() },
  (a) => callBridge("move_tabs", a),
);

tool(
  "move_group",
  "Move a whole tab group to a position (index, -1 = end), optionally into another window.",
  { groupId: z.number().int(), index: z.number().int().optional(), windowId: z.number().int().optional() },
  (a) => callBridge("move_group", a),
);

await server.connect(new StdioServerTransport());
