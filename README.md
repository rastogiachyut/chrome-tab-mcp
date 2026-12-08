# chrome-tab-mcp

Let Claude Code list, open, close and group the tabs in **your own Chrome** from the terminal.
No third-party code, no network ports, no cloud service.

```
Claude Code ──stdio(MCP)──> mcp/server.js ──Unix socket (0600)──> host/native-host.js ──native messaging──> extension ──> chrome.tabs / chrome.tabGroups
```

| Part | What it does |
|---|---|
| `extension/` | Unpacked MV3 extension. Permissions: `tabs`, `tabGroups`, `nativeMessaging` only. It cannot read page contents or history. |
| `host/native-host.js` | Launched by Chrome when the extension starts. Relays requests between a per-user Unix socket (`$XDG_RUNTIME_DIR/claude-tab-bridge.sock`) and the extension. Chrome only lets the extension id in `allowed_origins` start it. |
| `mcp/server.js` | stdio MCP server that Claude Code runs. Each tool call goes over the socket. |

## Setup

```sh
npm install
npm run setup          # registers the native host with Google Chrome (--chromium for Chromium)
```

1. In Chrome, open `chrome://extensions`, turn on **Developer mode**, click **Load unpacked** and pick `extension/`.
   The id is fixed by the `key` in the manifest: `kffmbcnfolmcmehgoelikmjgbcbnppjb`.
2. Register the MCP server:
   ```sh
   claude mcp add --scope user chrome-tabs -- node /absolute/path/to/chrome-tab-mcp/mcp/server.js
   ```
3. Restart Claude Code, then ask it to "list my tabs".

If you move the repo, run `npm run setup` again. To remove: `npm run unregister`, remove the extension, and `claude mcp remove chrome-tabs`.

## Tools

`list_tabs` (filter by window, group or text) · `list_windows` · `list_groups` · `open_tabs` · `close_tabs` · `focus_tab` ·
`group_tabs` (new or existing group; title, color, collapsed) · `update_group` (rename, recolor, collapse/expand) ·
`ungroup_tabs` · `close_group` (closes its tabs) · `move_tabs` · `move_group`

`close_tabs` and `close_group` are marked destructive. Closed tabs are still in **History → Recently closed** (Ctrl+H).
To make Claude Code always ask before closing, leave those two tools out of your allow list.

## Troubleshooting

- **"Chrome bridge not running"**: Chrome isn't open, the extension is disabled, or the native host isn't registered.
  Open the extension's service worker console (chrome://extensions → Claude Tab Bridge → *service worker*) to see connection errors.
- **"Specified native messaging host not found"**: run `npm run setup` again. Check that
  `~/.config/google-chrome/NativeMessagingHosts/com.claude.tab_bridge.json` exists.
- Only one Chrome profile at a time: the newest profile to start the host takes over the socket.
