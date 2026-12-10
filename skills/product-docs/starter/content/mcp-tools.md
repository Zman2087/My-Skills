---
title: MCP tools reference
description: Every tool, resource and prompt the MCP server offers, generated from the server.
---

Generate this page from the running server; don't edit it by hand:

```bash
node <my-skills>/skills/product-docs/scripts/mcp-to-md.mjs --name "{{PRODUCT}} MCP server" -- node dist/main.js > docs-src/content/mcp-tools.md
```
