#!/usr/bin/env node
// Checks every skills/*/SKILL.md has the frontmatter all harnesses need (name matching the folder, a description),
// and that no file looks like it holds a secret. Exit 1 on any problem.
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
const root = new URL("..", import.meta.url).pathname, dir = join(root, "skills");
let bad = 0; const fail = (m) => { console.log("FAIL", m); bad++; };
for (const name of readdirSync(dir)) {
  if (!statSync(join(dir, name)).isDirectory()) continue;
  let s; try { s = readFileSync(join(dir, name, "SKILL.md"), "utf8"); } catch { fail(`${name}: no SKILL.md`); continue; }
  const fm = s.match(/^---\n([\s\S]*?)\n---/); if (!fm) { fail(`${name}: no frontmatter`); continue; }
  const n = fm[1].match(/^name:\s*["']?([^"'\n]+)/m)?.[1]?.trim();
  if (n !== name) fail(`${name}: name is "${n}", must match folder`);
  if (!/^description:/m.test(fm[1])) fail(`${name}: no description`);
  else console.log("ok  ", name);
}
const walk = (d) => readdirSync(d).flatMap((f) => { const p = join(d, f); return statSync(p).isDirectory() ? (f === ".git" || f === "node_modules" ? [] : walk(p)) : [p]; });
const SECRET = /(AIza[0-9A-Za-z_-]{30,}|sk-[A-Za-z0-9]{20,}|gh[po]_[A-Za-z0-9]{30,}|-----BEGIN [A-Z ]*PRIVATE KEY-----|xox[bp]-[A-Za-z0-9-]{20,})/;
for (const f of walk(root)) { if (statSync(f).size > 2e6) continue; if (SECRET.test(readFileSync(f, "utf8"))) fail(`possible secret in ${f.replace(root, "")}`); }
process.exit(bad ? 1 : 0);
