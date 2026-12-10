# 03 · product-docs: a docs site for a small product

`product-docs` run on the products the `new-app` templates make: a notes API (`go-service`), its MCP server
(`mcp-server`) and its command line (`cli`). Every reference page is generated from the real thing, so it can't drift.

```bash
bash skills/product-docs/scripts/new-docs.sh "Notes" .            # starter pages + docs.config.json
node skills/product-docs/scripts/openapi-to-md.mjs api/openapi.yaml > docs-src/content/api-reference.md
node skills/product-docs/scripts/mcp-to-md.mjs -- node dist/main.js > docs-src/content/mcp-tools.md
node skills/product-docs/scripts/cli-to-md.mjs --name notes-cli --commands list,get,create,update,delete -- ./bin/notes-cli > docs-src/content/cli.md
node skills/product-docs/engine/build.mjs --src docs-src --out docs   # or: make docs
```

The output in [`docs/`](docs/) is plain HTML with no build step to host. Each page also has a Markdown copy, and
[`llms.txt`](docs/llms.txt) and `llms-full.txt` are there for AI assistants. Search works offline. `--check` fails CI
when the docs are out of date.

| Home | Connect your AI assistant |
|---|---|
| ![Docs home with cards](media/docs-home.jpg) | ![Tabs for Claude Code, Claude Desktop, Cursor and VS Code](media/docs-mcp.jpg) |
| **API reference (from OpenAPI)** | **MCP tools reference (from the running server)** |
| ![Generated API reference](media/docs-api.jpg) | ![Generated MCP tools table with read-only and destructive flags](media/docs-tools.jpg) |

Serve it with `npx serve examples/03-product-docs` and open `/docs/`.
