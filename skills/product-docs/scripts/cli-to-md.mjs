#!/usr/bin/env node
// Writes a CLI reference page (Markdown for the docs engine) from the program's own help output. No dependencies.
//
//   node cli-to-md.mjs --name notes --commands list,get,create,update,delete -- ./bin/notes > docs-src/content/cli.md
//
// Runs "<program> --help" and "<program> <command> --help" for each command and puts each output in a code block,
// so the page always matches the shipped binary. Write the prose (install, auth, examples) in a separate page.
import { spawnSync } from "node:child_process";
import { pathToFileURL } from "node:url";

/** Runs the program with arguments and returns its help text (stdout, or stderr if stdout is empty). */
export function helpText(cmd, args) {
  const r = spawnSync(cmd[0], [...cmd.slice(1), ...args], { encoding: "utf8", timeout: 10000, env: { ...process.env, NO_COLOR: "1" } });
  if (r.error) throw new Error(`could not run ${cmd.join(" ")}: ${r.error.message}`);
  const text = (r.stdout || r.stderr || "").replace(/\x1b\[[0-9;]*m/g, "").trimEnd();
  if (!text) throw new Error(`${[...cmd, ...args].join(" ")} printed nothing`);
  return text;
}

export function toMarkdown(name, overview, commands) {
  const fence = (t) => ["```text", t.replace(/```/g, "ˋˋˋ"), "```"].join("\n");
  const out = [
    "---",
    "title: CLI reference",
    `description: Every ${name} command and flag, taken from the program's own help.`,
    "---",
    "",
    ":::note Generated",
    `This page is generated from \`${name} --help\`. Change the help text in the code, then rebuild the docs.`,
    ":::",
    "",
    "## Overview",
    "",
    fence(overview),
    "",
  ];
  for (const [cmd, text] of commands) out.push(`## ${name} ${cmd}`, "", fence(text), "");
  return out.join("\n").trimEnd() + "\n";
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const argv = process.argv.slice(2);
  const dd = argv.indexOf("--");
  const opts = dd >= 0 ? argv.slice(0, dd) : [];
  const cmd = dd >= 0 ? argv.slice(dd + 1) : [];
  const opt = (n) => { const i = opts.indexOf(n); return i >= 0 ? opts[i + 1] : undefined; };
  if (!cmd.length) { console.error("usage: cli-to-md.mjs [--name N] [--commands a,b,c] -- <program> [args...]"); process.exit(2); }
  const name = opt("--name") ?? cmd.at(-1).split("/").at(-1);
  const subs = (opt("--commands") ?? "").split(",").filter(Boolean);
  try {
    process.stdout.write(toMarkdown(name, helpText(cmd, ["--help"]), subs.map((s) => [s, helpText(cmd, [s, "--help"])])));
  } catch (e) {
    console.error(`cli-to-md: ${e.message}`);
    process.exit(1);
  }
}
