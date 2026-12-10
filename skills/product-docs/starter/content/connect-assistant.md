---
title: Connect your AI assistant
description: Use {{PRODUCT}} from Claude Code, Claude Desktop, Cursor, VS Code or any MCP client.
---

{{PRODUCT}} has an [MCP](https://modelcontextprotocol.io) server, so your AI assistant can [do the main tasks] for
you. It uses your own account and only the permissions of the token you give it. The tools are listed in the
[MCP tools reference](mcp-tools.md).

## Add the server

:::tabs
@tab Claude Code
```bash
claude mcp add --transport stdio --env [APP]_API_URL=https://[host] --env [APP]_TOKEN=[token] [app] -- npx -y [package]
```
Add `--scope user` to have it in every project.
@tab Claude Desktop
Open **Settings › Developer › Edit Config**, add this to `claude_desktop_config.json`, and restart:
```json
{ "mcpServers": { "[app]": { "command": "npx", "args": ["-y", "[package]"], "env": { "[APP]_API_URL": "https://[host]", "[APP]_TOKEN": "[token]" } } } }
```
@tab Cursor
Add the same `mcpServers` entry to `~/.cursor/mcp.json`, then turn it on under **Settings › MCP**.
@tab VS Code
Add it to `.vscode/mcp.json` under `"servers"` (same `command`, `args` and `env`).
:::

## Check it works

Ask your assistant: "[a plain-words request that uses a read-only tool]". It should call `[tool]` and answer from
your data.

:::warning Keep the token narrow
Give the assistant a token that can do only what you want it to do. Tools that delete are marked **destructive** in
the reference, and good clients ask before running them.
:::
