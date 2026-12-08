---
title: "Organizing 80 Chrome tabs by talking to your terminal"
date: 2026-12-08
tags: [claude-code, mcp, chrome, productivity, tutorial]
series: chrome-tab-mcp
---

# Organizing 80 Chrome tabs by talking to your terminal

In the [last post](01-why-we-built-it.md) I explained why we built **chrome-tab-mcp** instead of installing yet another AI tab manager. This one is about using it: how long setup takes, what a cleanup looks like, and what else you can ask for.

## Setup: three commands and one click

You need Linux or macOS, Node.js 18+, Claude Code, and Chrome (Chromium, Brave and Edge work too).

```sh
git clone https://github.com/rastogiachyut/chrome-tab-mcp.git
cd chrome-tab-mcp
npm install
npm run setup
```

`npm run setup` finds your browsers, registers the bridge with them, and adds the MCP server to Claude Code. The one thing a script can't do for you is load the extension:

1. Open `chrome://extensions` and turn on **Developer mode**.
2. Click **Load unpacked** and pick the repo's `extension/` folder.

To confirm it's all connected:

```sh
$ npm run doctor
✓ Native host wrapper present
✓ Extension connected: 2 window(s), 80 tab(s)
```

Restart Claude Code. That's it. There's no account to create, no API key to paste into a browser extension, no settings page.

## A real cleanup

This is roughly how my first session went.

**Me:** *List my tabs and suggest groups. Some are just searches for movies I want to watch later, so keep a list of those somewhere.*

Claude read all 80 tabs and came back with:

- **A movie list.** It spotted five Google searches that were movie titles, pulled out the names and years, and saved them to a watch-later file. It flagged the ambiguous one: *"The Running Man": the 2025 remake or the 1987 original?*
- **Nine suggested groups**: Career & Jobs, Learning, Dev & Projects, Watch later, Books & Anime, Hobbies, Shopping, Personal docs, Social.
- **Eleven tabs to close**: the movie searches (now saved), two duplicate copies of the same page, a few one-off searches and a stray settings page.
- **One catch**: Chrome groups can't span windows, so it asked whether to merge my two windows first.

**Me:** *Close the 11, merge into one window, make the groups.*

A few seconds later I had one window, 69 tabs, nine color-coded groups, and nothing loose. Anything closed was still in **History → Recently closed** if I'd changed my mind.

What made it work wasn't the extension. The extension is deliberately dumb: it moves tabs where it's told. What made it work is that the thing deciding **can read**. It knows a Goodreads series page and an anime episode belong together, that a search for a phone number was a one-off lookup, and that three tabs of pressure washers are a shopping decision in progress.

## Things you can ask for

Anything you could explain to a person sitting next to you:

- *"Close every tab I haven't looked at in a month, but show me the list first."*
- *"Collapse every group except Dev & Projects."*
- *"Put all the GitHub pull requests in their own group, next to the Railway dashboard."*
- *"Find duplicate tabs and close the extras."*
- *"Open the docs for Next.js, Tailwind and Prisma in a group called 'New project'."*
- *"Move the Shopping group to a new window."*

Under the hood those become a handful of tool calls (`list_tabs`, `group_tabs`, `close_tabs`, `move_group` and so on), and Claude Code asks your permission the first time it uses each one. If you want a confirmation before anything gets closed, leave the two closing tools off your allow list and it will always ask.

## Why "minimal" matters

Most tab managers want to be a product: their own sidebar, their own workspace concept, their own sync, their own account. This is the opposite. It adds **no interface at all**. Your tabs stay normal Chrome tabs in normal Chrome groups, and the interface is the assistant you were already talking to.

If you stop using it tomorrow, there's nothing to export and nothing to migrate. Your groups are just there.

Next: [what it costs compared to the alternatives](03-free-vs-other-tab-managers.md).
