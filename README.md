# chrome-tab-mcp

Let [Claude Code](https://claude.com/claude-code) or [ZCode](https://z.ai) list, open, close, group and move the tabs in **your own browser**, from the terminal.

> "Group my tabs by topic and close the old Google searches."

Everything runs on your machine. There are no network ports, no cloud service and no third-party code: a small Chrome extension, a local bridge, and an MCP server for Claude Code.

## Requirements

- **Linux or macOS** (Windows is not supported yet)
- **Node.js 18+**
- **Claude Code** (`claude` on your PATH), [ZCode](https://z.ai), or both — any MCP client
- **Chrome 116+**, or Chromium, Brave or Edge (not the Snap or Flatpak builds of Chromium, which sandbox native messaging)

## Setup (about 2 minutes)

```sh
git clone https://github.com/rastogiachyut/chrome-tab-mcp.git
cd chrome-tab-mcp
npm install
npm run setup
```

`npm run setup` registers the bridge with every supported browser it finds and adds the `chrome-tabs` MCP server to **both** Claude Code and ZCode (user scope). Either client can be skipped: `--no-claude` / `--no-zcode`.

Then load the extension:

1. Open `chrome://extensions` (in Brave: `brave://extensions`; in Edge: `edge://extensions`).
2. Turn on **Developer mode** (top right).
3. Click **Load unpacked** and choose the `extension/` folder of this repo.

Check that everything is connected:

```sh
npm run doctor
# ✓ Native host wrapper present
# ✓ Extension connected: 1 window(s), 42 tab(s)
# ✓ Registered with Claude Code as "chrome-tabs"
# ✓ Registered with ZCode as "chrome-tabs" (~/.zcode/cli/config.json)
```

Finally, restart the client(s) you want to use — Claude Code, ZCode, or both — and ask for **"list my tabs"**. One extension and one bridge serve every client at the same time; each tool call opens its own socket connection and the response is routed back to whichever client asked.

Restart Claude Code and/or ZCode and ask either one to **"list my tabs"**.

> Keep the cloned folder where it is: the browser runs the bridge from that path. If you move it, run `npm run setup` again.

### Setup options

| Command | What it does |
|---|---|
| `npm run setup -- --browser=brave` | Register for one browser only (`chrome`, `chromium`, `brave`, `edge`) |
| `npm run setup -- --no-claude` | Skip adding the MCP server to Claude Code |
| `npm run setup -- --no-zcode` | Skip adding the MCP server to ZCode |
| `npm run doctor` | Check each link: setup, bridge, extension |
| `npm run unregister` | Remove the bridge registration and the Claude Code MCP entry (then remove the extension yourself) |

## What your assistant can do (Claude Code or ZCode)

| Tool | Description |
|---|---|
| `list_tabs` | All tabs with title, URL, window, group, last accessed. Filter by window, group or text. |
| `list_windows`, `list_groups` | Windows with tab counts; groups with title, color and tabs |
| `open_tabs` | Open URLs, optionally straight into a group |
| `close_tabs` | Close tabs (marked destructive) |
| `focus_tab` | Switch to a tab |
| `group_tabs` | Create a group or add to one, with title, color and collapsed state |
| `update_group` | Rename, recolor, collapse or expand a group |
| `ungroup_tabs` | Take tabs out of their group (they stay open) |
| `close_group` | Close a group and its tabs (marked destructive) |
| `move_tabs`, `move_group` | Reorder, or move between windows (e.g. merge windows) |

Closed tabs stay in the browser's **History → Recently closed** (Ctrl/Cmd+H). Both Claude Code and ZCode ask for permission before using a tool unless you've allowed it, so you can keep the two closing tools behind a prompt.

## How it works

```
Claude Code ──stdio (MCP)──> mcp/server.js ──Unix socket──> host/native-host.js ──native messaging──> extension ──> chrome.tabs / chrome.tabGroups
```

| Part | Role |
|---|---|
| `extension/` | Manifest V3 extension. Permissions: `tabs`, `tabGroups`, `nativeMessaging` only, so it **cannot read page contents, cookies or history**. Its id is fixed by the `key` in the manifest (`kffmbcnfolmcmehgoelikmjgbcbnppjb`), so it is the same for everyone. |
| `host/native-host.js` | The browser starts it when the extension loads. Only the extension id above is allowed to start it. It relays requests between the extension and a Unix socket. |
| `mcp/server.js` | stdio MCP server that Claude Code / ZCode runs; sends each tool call over the socket. |

**Security notes**

- The socket lives in `$XDG_RUNTIME_DIR` (or a private `0700` folder in your temp dir) and is created with mode `0600`, so only your user account can use it. Any program running as your user could still use it to control your tabs, the same as it could control your browser in other ways.
- No network listener is opened, and nothing is sent anywhere except between these local processes.
- Tab titles and URLs that the assistant reads become part of that conversation (Claude, ZCode, or whichever MCP client you use).

## Troubleshooting

| Symptom | Fix |
|---|---|
| `Chrome bridge not running` | The browser is closed, the extension is disabled, or setup wasn't run. Run `npm run doctor`. |
| Extension shows *"Specified native messaging host not found"* (chrome://extensions → Claude Tab Bridge → **service worker** → Console) | Run `npm run setup` again, then reload the extension. |
| Tools don't show up in Claude Code | Restart Claude Code; check `claude mcp list` shows `chrome-tabs`. |
| Tools don't show up in ZCode | Restart ZCode; check **Settings → MCP** shows `chrome-tabs` connected. The ZCode config schema is strict — the entry in `~/.zcode/cli/config.json` must use string `command` + `args[]` (exactly what setup writes); extra keys silently drop the server. |
| Several browsers or profiles open at once | The most recent one to start the bridge is the one Claude controls. Disable the extension in the others. |

## Development

No build step. Edit a file, then:

- **Extension**: click the reload icon on its card in `chrome://extensions`.
- **MCP server**: restart Claude Code.
- **Native host**: reload the extension (the browser restarts the host).

## Blog posts

1. [80 tabs, zero trust: why we built our own AI tab manager](blog/01-why-we-built-it.md)
2. [Organizing 80 Chrome tabs by talking to your terminal](blog/02-how-easy-it-is.md)
3. [What does an AI tab manager really cost?](blog/03-free-vs-other-tab-managers.md)

## License

[MIT](LICENSE)
