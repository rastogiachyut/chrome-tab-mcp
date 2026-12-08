// Claude Tab Bridge — background service worker.
// Connects to the native host (com.claude.tab_bridge) and executes tab/group
// commands it relays from the local MCP server. Requests: {id, method, params}.
// Responses: {id, result} or {id, error}.

const HOST = "com.claude.tab_bridge";
const GROUP_COLORS = ["grey", "blue", "red", "yellow", "green", "pink", "purple", "cyan", "orange"];

let port = null;
let retryMs = 1000;

function connect() {
  if (port) return;
  try {
    port = chrome.runtime.connectNative(HOST);
  } catch (e) {
    console.warn("[tab-bridge] connectNative failed:", e);
    scheduleReconnect();
    return;
  }
  port.onMessage.addListener(onRequest);
  port.onDisconnect.addListener(() => {
    console.warn("[tab-bridge] native host disconnected:", chrome.runtime.lastError?.message);
    port = null;
    scheduleReconnect();
  });
  retryMs = 1000;
}

function scheduleReconnect() {
  setTimeout(connect, retryMs);
  retryMs = Math.min(retryMs * 2, 60000);
}

async function onRequest(msg) {
  const { id, method, params } = msg || {};
  try {
    const fn = handlers[method];
    if (!fn) throw new Error(`Unknown method: ${method}`);
    const result = await fn(params || {});
    port?.postMessage({ id, result });
  } catch (e) {
    port?.postMessage({ id, error: String(e?.message || e) });
  }
}

const tabInfo = (t) => ({
  id: t.id,
  windowId: t.windowId,
  index: t.index,
  groupId: t.groupId === -1 ? null : t.groupId,
  title: t.title,
  url: t.url || t.pendingUrl,
  active: t.active,
  pinned: t.pinned,
  audible: t.audible || false,
  discarded: t.discarded,
  lastAccessed: t.lastAccessed ? new Date(t.lastAccessed).toISOString() : null,
});

async function groupInfo(g) {
  const tabs = await chrome.tabs.query({ groupId: g.id });
  return {
    id: g.id,
    windowId: g.windowId,
    title: g.title,
    color: g.color,
    collapsed: g.collapsed,
    tabIds: tabs.map((t) => t.id),
  };
}

function checkColor(color) {
  if (color !== undefined && !GROUP_COLORS.includes(color)) {
    throw new Error(`Invalid color "${color}". Use one of: ${GROUP_COLORS.join(", ")}`);
  }
}

const handlers = {
  async ping() {
    return { ok: true, version: chrome.runtime.getManifest().version };
  },

  async list_tabs({ windowId, groupId }) {
    const q = {};
    if (windowId !== undefined) q.windowId = windowId;
    if (groupId !== undefined) q.groupId = groupId;
    return (await chrome.tabs.query(q)).map(tabInfo);
  },

  async list_windows() {
    const wins = await chrome.windows.getAll({ populate: true });
    return wins.map((w) => ({ id: w.id, focused: w.focused, incognito: w.incognito, type: w.type, tabCount: w.tabs.length }));
  },

  async list_groups({ windowId }) {
    const groups = await chrome.tabGroups.query(windowId !== undefined ? { windowId } : {});
    return Promise.all(groups.map(groupInfo));
  },

  async open_tabs({ urls, windowId, active = false, groupId }) {
    const created = [];
    for (const url of urls) {
      const opts = { url, active };
      if (windowId !== undefined) opts.windowId = windowId;
      created.push(await chrome.tabs.create(opts));
    }
    if (groupId !== undefined && created.length) {
      await chrome.tabs.group({ groupId, tabIds: created.map((t) => t.id) });
    }
    return created.map(tabInfo);
  },

  async close_tabs({ tabIds }) {
    await chrome.tabs.remove(tabIds);
    return { closed: tabIds.length };
  },

  async focus_tab({ tabId }) {
    const t = await chrome.tabs.update(tabId, { active: true });
    await chrome.windows.update(t.windowId, { focused: true });
    return tabInfo(t);
  },

  async group_tabs({ tabIds, groupId, title, color, collapsed }) {
    checkColor(color);
    const opts = { tabIds };
    if (groupId !== undefined) opts.groupId = groupId;
    const gid = await chrome.tabs.group(opts);
    const upd = {};
    if (title !== undefined) upd.title = title;
    if (color !== undefined) upd.color = color;
    if (collapsed !== undefined) upd.collapsed = collapsed;
    const g = Object.keys(upd).length ? await chrome.tabGroups.update(gid, upd) : await chrome.tabGroups.get(gid);
    return groupInfo(g);
  },

  async update_group({ groupId, title, color, collapsed }) {
    checkColor(color);
    const upd = {};
    if (title !== undefined) upd.title = title;
    if (color !== undefined) upd.color = color;
    if (collapsed !== undefined) upd.collapsed = collapsed;
    return groupInfo(await chrome.tabGroups.update(groupId, upd));
  },

  async ungroup_tabs({ tabIds }) {
    await chrome.tabs.ungroup(tabIds);
    return { ungrouped: tabIds.length };
  },

  async close_group({ groupId }) {
    const tabs = await chrome.tabs.query({ groupId });
    await chrome.tabs.remove(tabs.map((t) => t.id));
    return { closed: tabs.length };
  },

  async move_tabs({ tabIds, index = -1, windowId }) {
    const opts = { index };
    if (windowId !== undefined) opts.windowId = windowId;
    const moved = await chrome.tabs.move(tabIds, opts);
    return (Array.isArray(moved) ? moved : [moved]).map(tabInfo);
  },

  async move_group({ groupId, index = -1, windowId }) {
    const opts = { index };
    if (windowId !== undefined) opts.windowId = windowId;
    return groupInfo(await chrome.tabGroups.move(groupId, opts));
  },
};

chrome.runtime.onStartup.addListener(connect);
chrome.runtime.onInstalled.addListener(connect);
connect();
