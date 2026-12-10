---
name: lang-typescript
description: Use when writing, reviewing or testing TypeScript or JavaScript, on Node (APIs, scripts) or in the browser (React/Vite apps). House TS style on top of eng-standards: strict typing, zod at the edges, Fastify, React, npm hygiene, eslint/prettier, vitest and security tooling. Marketing pages use website-build instead.
---

# TypeScript house style
Templates: `new-app` → `node-service`, `web-app`, `fullstack`. Contract: `eng-standards`. Security: `secure-code`.

- **Toolchain:** Node Active LTS (`engines.node`, `.nvmrc`), npm with committed `package-lock.json`, `npm ci` in CI and Docker. ESM only (`"type": "module"`).
- **Types:** `strict: true`, `noUncheckedIndexedAccess`, `exactOptionalPropertyTypes`; no `any` (use `unknown` + narrowing); types inferred from zod schemas (`z.infer`) so validation and types can't drift; discriminated unions for states.
- **Layout** (the `node-service` template): `src/main.ts` (wiring), feature folders (`src/notes/` with `domain.ts`, `service.ts`, `repository.ts` interface, fakes in `testing/`; no Fastify or pg imports), `src/http/` (app, routes, zod schemas, problem handler), `src/postgres/` (repositories, pool), `src/config.ts`. React (`web-app`): `src/api/` (typed client), `src/components/`, and feature folders once a screen has its own state and components. Tests sit beside the code as `*.test.ts(x)`.
- **Naming:** `camelCase` variables and functions, `PascalCase` types, classes and React components, `UPPER_SNAKE_CASE` for true constants; files `kebab-case.ts` (components `PascalCase.tsx`); booleans `isX`/`hasX`; no `I` prefix on interfaces; event handlers `onX` props and `handleX` functions.
- **Docs:** TSDoc (`/** ... @param @returns @throws */`) on every exported function, type and component prop that isn't obvious; comments explain why. Functions under ~40 lines, ≤ 3 positional parameters (an options object beyond that).
- **Style:** eslint 9 flat config (typescript-eslint `strictTypeChecked`, `eslint-plugin-security`; + `react-hooks`, `jsx-a11y` for web) + prettier; `tsc --noEmit` in `make lint`. Named exports, small modules, no barrel files that cause cycles.
- **Node APIs:** Fastify with schema-validated routes, zod at the edge, layered `http` → `service` → `repository` (interface); `pg` Pool with `$1` placeholders; pino JSON logs with request IDs; `AbortSignal.timeout()` on every fetch.
- **Errors:** typed domain errors (`class NotFoundError extends DomainError`) mapped to problem+json in one error handler; never throw strings; never swallow promise rejections (`no-floating-promises`).
- **React:** function components, hooks, server state via a small typed API client (or TanStack Query when it earns its place), forms with accessible labels and inline errors, no `dangerouslySetInnerHTML`, CSS custom-property tokens, `VITE_` env only for non-secret config.
- **Performance:** measure first (`node --cpu-prof`, Chrome DevTools, React Profiler); stream large payloads (Node streams, `pg` cursors); `Promise.all` for independent I/O instead of sequential awaits; memoise in React only after the profiler shows a cost.
- **Tests:** vitest (+ @testing-library/react for UI), fakes over mocks, testcontainers for Postgres, `--coverage` with an 80% gate; Playwright for one smoke flow.
- **Security:** `npm audit --omit=dev` clean; no `eval`/`new Function`; helmet-style headers + CSP; validate all external input with zod; lockfile and `npm ci` only; review `postinstall` scripts of new dependencies.
