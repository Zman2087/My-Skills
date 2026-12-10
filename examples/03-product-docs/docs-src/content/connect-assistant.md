---
title: Connect your AI assistant
description: Use Notes from Claude Code, Claude Desktop, Cursor or VS Code through the Notes MCP server.
---

The Notes MCP server lets your assistant list, read, create, update and delete notes. It runs on your computer,
talks only to your Notes API, and can do only what the API token you give it allows. Its tools are listed in the
[MCP tools reference](mcp-tools.md).

## Add the server

Build it once (`npm ci && npm run build` in the MCP server's folder), then add it to your assistant. Replace
`/path/to/notes-mcp` with that folder.

:::tabs
@tab Claude Code
```bash
claude mcp add --transport stdio --env NOTES_API_URL=http://localhost:8080 notes -- node /path/to/notes-mcp/dist/main.js
```
@tab Claude Desktop
Open **Settings › Developer › Edit Config**, add this, then restart Claude Desktop:
```json
{ "mcpServers": { "notes": { "command": "node", "args": ["/path/to/notes-mcp/dist/main.js"], "env": { "NOTES_API_URL": "http://localhost:8080" } } } }
```
@tab Cursor
Add the same `mcpServers` entry to `~/.cursor/mcp.json`, then turn **notes** on under **Settings › MCP**.
@tab VS Code
Add it to `.vscode/mcp.json` under `"servers"`, with the same `command`, `args` and `env`.
:::

## Check it works

Ask: "What are my latest notes?" Your assistant should call `list_notes` and answer from your notes.

:::warning Deleting and overwriting
`update_note` and `delete_note` are marked **destructive**, so good clients ask you before running them. If you
set `NOTES_API_TOKEN`, use a token that allows only what you want the assistant to do.
:::
