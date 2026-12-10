#!/usr/bin/env node
// Writes an MCP reference page (Markdown for the docs engine) by asking a running MCP server what it offers.
// Starts the server over stdio, runs the MCP handshake, then lists tools, resources, resource templates and prompts.
// No dependencies.
//
//   node mcp-to-md.mjs --name "Notes MCP server" -- node dist/main.js > docs-src/content/mcp-tools.md
//   NOTES_API_URL=http://localhost:8080 node mcp-to-md.mjs -- npx -y my-mcp-server
//
// The server's own descriptions and schemas are the source: improve them in the code, then regenerate.
import { spawn } from "node:child_process";
import { pathToFileURL } from "node:url";

const PROTOCOL = "2025-06-18";
const cell = (s) => String(s ?? "").replace(/\|/g, "\\|").replace(/\s*\n\s*/g, " ").trim();
/** Heading ids as the docs engine (and GitHub) make them: lower case, underscores kept, spaces to hyphens. */
export const anchor = (s) => String(s).toLowerCase().replace(/[^a-z0-9_\s-]/g, "").trim().replace(/\s+/g, "-");

/** Talks JSON-RPC 2.0 over a child process's stdin/stdout (one JSON message per line). */
export function connect(cmd, args, { timeoutMs = 15000 } = {}) {
  const child = spawn(cmd, args, { stdio: ["pipe", "pipe", "inherit"], env: process.env });
  const waiting = new Map();
  let buf = "";
  let nextId = 1;
  child.stdout.setEncoding("utf8");
  child.stdout.on("data", (chunk) => {
    buf += chunk;
    let nl;
    while ((nl = buf.indexOf("\n")) >= 0) {
      const line = buf.slice(0, nl).trim();
      buf = buf.slice(nl + 1);
      if (!line) continue;
      let msg;
      try { msg = JSON.parse(line); } catch { continue; }
      const w = waiting.get(msg.id);
      if (!w) continue;
      waiting.delete(msg.id);
      clearTimeout(w.timer);
      if (msg.error) w.reject(new Error(`${msg.error.message} (${msg.error.code})`));
      else w.resolve(msg.result);
    }
  });
  const exited = new Promise((_, reject) => child.on("exit", (code) => reject(new Error(`the server exited (code ${code}) before answering`))));
  exited.catch(() => {});
  return {
    request(method, params = {}) {
      const id = nextId++;
      const p = new Promise((resolve, reject) => {
        const timer = setTimeout(() => { waiting.delete(id); reject(new Error(`${method} timed out after ${timeoutMs} ms`)); }, timeoutMs);
        waiting.set(id, { resolve, reject, timer });
      });
      child.stdin.write(`${JSON.stringify({ jsonrpc: "2.0", id, method, params })}\n`);
      return Promise.race([p, exited]);
    },
    notify(method, params = {}) { child.stdin.write(`${JSON.stringify({ jsonrpc: "2.0", method, params })}\n`); },
    close() { child.stdin.end(); child.kill(); },
  };
}

async function listAll(rpc, method, key) {
  const items = [];
  let cursor;
  do {
    const r = await rpc.request(method, cursor ? { cursor } : {});
    items.push(...(r[key] ?? []));
    cursor = r.nextCursor;
  } while (cursor);
  return items;
}

/** Asks the server for everything it offers. */
export async function inspect(rpc) {
  const init = await rpc.request("initialize", { protocolVersion: PROTOCOL, capabilities: {}, clientInfo: { name: "mcp-to-md", version: "1.0.0" } });
  rpc.notify("notifications/initialized");
  const caps = init.capabilities ?? {};
  return {
    server: init.serverInfo ?? {},
    instructions: init.instructions,
    protocolVersion: init.protocolVersion,
    tools: caps.tools ? await listAll(rpc, "tools/list", "tools") : [],
    // Concrete resources are often live data (and need the backend), so a failure here only skips them.
    resources: caps.resources ? await listAll(rpc, "resources/list", "resources").catch((e) => { console.error(`mcp-to-md: skipped resources/list (${e.message})`); return []; }) : [],
    templates: caps.resources ? await listAll(rpc, "resources/templates/list", "resourceTemplates") : [],
    prompts: caps.prompts ? await listAll(rpc, "prompts/list", "prompts") : [],
  };
}

function schemaType(s) {
  if (!s) return "";
  if (s.enum) return s.enum.map((v) => `\`${JSON.stringify(v)}\``).join(" \\| ");
  const t = Array.isArray(s.type) ? s.type.join(" or ") : s.type ?? (s.anyOf || s.oneOf ? "one of" : "any");
  if (t === "array") return `${schemaType(s.items)}[]`;
  const bits = [];
  if (s.format) bits.push(s.format);
  if (s.minimum !== undefined || s.maximum !== undefined) bits.push(`${s.minimum ?? ""}–${s.maximum ?? ""}`);
  if (s.minLength !== undefined || s.maxLength !== undefined) bits.push(`${s.minLength ?? 0}–${s.maxLength ?? "∞"} chars`);
  return `${t}${bits.length ? ` (${bits.join(", ")})` : ""}`;
}

function argsTable(schema) {
  const props = Object.entries(schema?.properties ?? {});
  if (!props.length) return "No arguments.";
  const req = new Set(schema.required ?? []);
  return ["| Argument | Type | Required | Description |", "|---|---|---|---|",
    ...props.map(([k, v]) => `| \`${k}\` | ${cell(schemaType(v))}${v.default !== undefined ? `, default \`${JSON.stringify(v.default)}\`` : ""} | ${req.has(k) ? "yes" : "no"} | ${cell(v.description)} |`)].join("\n");
}

/** What a tool may do, from its annotations (hints, not guarantees). */
export function behaviour(a = {}) {
  if (a.readOnlyHint) return "read-only";
  const out = [a.destructiveHint === false ? "writes (not destructive)" : "**destructive**"];
  if (a.idempotentHint) out.push("idempotent");
  return out.join(", ");
}

/** Renders the reference page. */
export function toMarkdown(info, { name } = {}) {
  const title = name ?? info.server.title ?? info.server.name ?? "MCP server";
  const out = [
    "---",
    "title: MCP tools reference",
    `description: Every tool, resource and prompt the ${title} gives an AI assistant, with arguments and what each may change.`,
    "---",
    "",
    ":::note Generated",
    `This page is generated by asking the server itself (\`${info.server.name ?? "server"}\` ${info.server.version ?? ""}, MCP ${info.protocolVersion}). Change the descriptions in the server's code, then rebuild the docs.`,
    ":::",
    "",
    "Your assistant picks these tools itself when you ask in plain words. You can also name one.",
    "",
  ];
  if (info.instructions) out.push(info.instructions.trim(), "");
  if (info.tools.length) {
    out.push("## Tools", "", "| Tool | What it does | May change data? |", "|---|---|---|");
    for (const t of info.tools) out.push(`| [\`${t.name}\`](#${anchor(t.name)}) | ${cell(t.title ?? (t.description ?? "").split(/\.(\s|$)/)[0])} | ${behaviour(t.annotations)} |`);
    out.push("");
    for (const t of info.tools) {
      out.push(`### ${t.name}`, "");
      if (t.description) out.push(t.description.trim(), "");
      out.push(argsTable(t.inputSchema), "");
      if (t.outputSchema?.properties) out.push(`Returns structured content with: ${Object.keys(t.outputSchema.properties).map((k) => `\`${k}\``).join(", ")}.`, "");
      const a = t.annotations ?? {};
      out.push(`Behaviour: ${behaviour(a)}${a.openWorldHint === false ? ", works only inside this service" : a.openWorldHint ? ", reaches outside services" : ""}.`, "");
    }
  }
  if (info.resources.length || info.templates.length) {
    out.push("## Resources", "", "| URI | Name | Description |", "|---|---|---|");
    for (const r of info.resources) out.push(`| \`${r.uri}\` | ${cell(r.title ?? r.name)} | ${cell(r.description)} |`);
    for (const r of info.templates) out.push(`| \`${r.uriTemplate}\` | ${cell(r.title ?? r.name)} | ${cell(r.description)} |`);
    out.push("");
  }
  if (info.prompts.length) {
    out.push("## Prompts", "", "| Prompt | Arguments | Description |", "|---|---|---|");
    for (const p of info.prompts) out.push(`| \`${p.name}\` | ${(p.arguments ?? []).map((a) => `\`${a.name}\`${a.required ? "" : " *optional*"}`).join(", ") || "none"} | ${cell(p.description)} |`);
    out.push("");
  }
  return out.join("\n").replace(/\n{3,}/g, "\n\n").trimEnd() + "\n";
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const argv = process.argv.slice(2);
  const dd = argv.indexOf("--");
  const opts = dd >= 0 ? argv.slice(0, dd) : [];
  const cmd = dd >= 0 ? argv.slice(dd + 1) : [];
  const ni = opts.indexOf("--name");
  const name = ni >= 0 ? opts[ni + 1] : undefined;
  if (!cmd.length) { console.error('usage: mcp-to-md.mjs [--name "Display name"] -- <command> [args...]'); process.exit(2); }
  const rpc = connect(cmd[0], cmd.slice(1));
  try {
    process.stdout.write(toMarkdown(await inspect(rpc), { name }));
    rpc.close();
  } catch (e) {
    rpc.close();
    console.error(`mcp-to-md: ${e.message}`);
    process.exit(1);
  }
}
