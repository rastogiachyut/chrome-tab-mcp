---
title: "What does an AI tab manager really cost? Comparing the options"
date: 2026-12-08
tags: [claude-code, mcp, chrome, privacy, open-source]
series: chrome-tab-mcp
---

# What does an AI tab manager really cost? Comparing the options

"Free" is a slippery word for tab managers. Some are free and send your tab list to someone else. Some are free until you need the useful feature. Some are free software but need an AI subscription to do anything clever.

This post compares **chrome-tab-mcp** with the alternatives on two kinds of cost: **money**, and **what you give up**, meaning who gets to see the URL of every tab you have open.

Prices and features below are what the products said publicly as of December 2026. Check the current listings before you decide.

## The comparison

| Option | Money | Groups tabs | Closes tabs | Who sees your tab list | Can you read the code? |
|---|---|---|---|---|---|
| **chrome-tab-mcp** | Free (MIT). The AI is the Claude Code plan you already use. | ✅ | ✅ | You, and your Claude conversation | ✅ All of it, a few hundred lines |
| Chrome's built-in Tab Organizer | Free | ✅ | ❌ | Google | ❌ |
| Gemini in Chrome | Free, availability varies by country, language and platform | Varies | Varies | Google | ❌ |
| Typical "AI tab manager" extensions | Free tier, then a Pro plan, or bring your own API key | ✅ | Some | The developer and/or the AI provider they send it to | Rarely, and "open source" claims aren't always backed by a public repo |
| OneTab-style savers (no AI) | Free | ❌ (saves lists) | ✅ (all at once) | Stays local | ❌ |
| Workspace apps (Workona, Toby, etc.) | Free tier plus paid plans | ✅ (workspaces) | ✅ | Their cloud, for syncing | ❌ |

## Money: honestly

chrome-tab-mcp itself costs nothing: no subscription, no Pro tier, no account. The intelligence comes from **Claude Code**, which you need a Claude plan or API access to run. If you already use Claude Code for work, as I do, the extra cost is roughly zero: a tab cleanup is one short conversation. If you don't, it's not a reason to start paying. Chrome's built-in Tab Organizer is the better free option for you.

Claude Code can also run against other Anthropic-compatible providers, so a flat-rate coding plan you already have elsewhere can work too.

## Privacy: the real cost

A tab manager sees **every URL you have open**. On a normal afternoon mine includes my email, a government document, a job application, an invoice and a government appointment receipt. That's the actual price of most "free" AI tab managers: that list leaves your machine and goes to someone you've never heard of.

With chrome-tab-mcp:

- The extension's only permissions are `tabs`, `tabGroups` and `nativeMessaging`. It **cannot** read page contents, cookies or history.
- There is **no server**. The extension talks to a process on your own computer through Chrome's native messaging, and that process talks to Claude Code over a Unix socket only your user account can open.
- No network port is opened, there's no analytics, and nothing gets "sent for error monitoring".
- The tab titles and URLs Claude reads do become part of your Claude conversation, the same as anything else you show it. That's one provider you already chose and already trust with your code. It isn't one more.

## The cost of switching away

The cost nobody lists is lock-in. Workspace apps keep your tabs in *their* format, in *their* cloud. If they shut down or start charging, you're migrating.

chrome-tab-mcp has no format. It creates ordinary Chrome tab groups and then gets out of the way. Uninstall it (`npm run unregister`) and everything it organized stays exactly where it is.

## So which should you use?

- **You just want tidy groups and don't use Claude Code:** Chrome's built-in **Organize similar tabs**. It's free and good enough.
- **You want to close 300 tabs right now and sort it out later:** a OneTab-style saver.
- **You want an AI that actually reads your tabs, groups them *and* closes the junk, and you'd rather not hand your browsing to a stranger:** that's why we built [chrome-tab-mcp](https://github.com/rastogiachyut/chrome-tab-mcp).

It's not the most polished option on this list. It is the one you can read end to end, that costs nothing extra, and that leaves no trace when you stop using it.
