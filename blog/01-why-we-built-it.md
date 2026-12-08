---
title: "80 tabs, zero trust: why we built our own AI tab manager"
date: 2026-12-08
tags: [claude-code, mcp, chrome, productivity, privacy]
series: chrome-tab-mcp
---

# 80 tabs, zero trust: why we built our own AI tab manager

It started like it always does. Two Chrome windows, 80 tabs. Job listings next to a half-finished machine learning course. Five Google searches for movie titles I meant to "save for later". Three tabs of the same pressure washer. A YouTube video about relativity I had been "about to watch" for two weeks.

I didn't want another bookmarks folder. I wanted to say *"sort this out"* and have something that understood what the tabs were about: group them by topic, close the dead ones, keep the ones I'd miss.

That sounded like a solved problem in 2026. It wasn't.

## Attempt 1: ask the AI that was already in my browser

I already had Claude connected to Chrome through its browser extension, so I asked it to organize my tabs.

It couldn't. That extension, sensibly, only sees and controls tabs **it opened itself**, inside its own tab group. My 80 existing tabs were invisible to it. That's the right default for an agent that clicks around websites for you. It just isn't a tab manager.

## Attempt 2: Chrome's built-in AI

Chrome has two built-in options:

- **Tab Organizer** ("Organize similar tabs") suggests groups. It's decent, but it **only groups, it never closes**, and half the point was getting rid of things.
- **Gemini in Chrome** is the full assistant. It's still rolling out by region and platform, and on Linux it wasn't something I could count on.

## Attempt 3: an "AI tab manager" extension

The Chrome Web Store has plenty. Most look alike: a new listing, few ratings, and "connect your OpenAI key". So I read the fine print on the most promising one before installing it.

- The listing said **"open source"**, but neither the listing nor the privacy policy linked to any code. I couldn't find it anywhere.
- The privacy policy said tab titles and URLs sent to your AI provider were the *only* data leaving your machine. A few lines later it said error reports may go to a third-party monitoring service.
- It supported a fixed list of five AI providers, with no custom endpoint. The AI plan I already pay for wasn't on the list.

None of that proves anything malicious. But a tab manager sees **every URL you have open**: your bank, your medical searches, your work tools, your government paperwork. If code like that won't show you its code, the right move is to not install it.

## The realization: the pieces already exist

What I wanted was simple:

1. Something with permission to read and rearrange my tabs, and **nothing else**.
2. A smart model to decide what goes where.
3. No new company in the middle.

Chrome extensions get (1) with just two permissions, `tabs` and `tabGroups`. I already had (2): Claude Code, sitting in my terminal all day. All that was missing was a few hundred lines of glue between them.

So we wrote the glue.

## What we built

**chrome-tab-mcp** is three small parts:

```
Claude Code ──MCP──> local server ──Unix socket──> native host ──native messaging──> extension ──> your tabs
```

- A **Chrome extension** with only the `tabs`, `tabGroups` and `nativeMessaging` permissions. It cannot read page contents, cookies or history.
- A **native messaging host**, Chrome's official way for an extension to talk to a program on your computer. Only our extension's ID is allowed to start it.
- An **MCP server** that gives Claude Code twelve tools: list, open, close, focus, group, rename, recolor, collapse, ungroup, close group, move tabs, move groups.

No network port is opened. Nothing goes to any server we run, because there isn't one. The whole thing is short enough to read in one sitting, and that's the point: **you can check every line yourself.**

The first real run turned my two windows and 80 tabs into one window with nine named, color-coded groups, closed the 11 tabs I didn't need, and saved my five movie searches into a watch-later list before closing them. It took one conversation.

Next post: [what it's actually like to use](02-how-easy-it-is.md).
