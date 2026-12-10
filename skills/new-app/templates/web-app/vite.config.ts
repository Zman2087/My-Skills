import { readFileSync } from 'node:fs';
import react from '@vitejs/plugin-react';
import { defineConfig, loadEnv } from 'vite';

/** The production security headers (CSP included), parsed from the nginx config so there is one source. */
function securityHeaders(): Record<string, string> {
  // eslint-disable-next-line security/detect-non-literal-fs-filename -- fixed path next to this file
  const conf = readFileSync(new URL('./nginx/security-headers.conf', import.meta.url), 'utf8');
  const headers: Record<string, string> = {};
  for (const [, name, value] of conf.matchAll(/^add_header\s+([\w-]+)\s+"([^"]*)"\s+always;$/gm)) {
    // eslint-disable-next-line security/detect-object-injection -- header names from our own nginx file
    if (name && value !== undefined) headers[name] = value;
  }
  return headers;
}

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');
  return {
    plugins: [react()],
    build: { sourcemap: false, target: 'es2023' },
    // `make run`: the dev server proxies /v1 to the API, so the browser only talks to one origin.
    server: {
      port: 5173,
      strictPort: true,
      proxy: { '/v1': { target: env.API_PROXY_TARGET ?? 'http://localhost:8080' } },
    },
    // `vite preview` serves dist/ with the production headers, to catch CSP problems before deploying.
    preview: {
      port: 4173,
      headers: securityHeaders(),
      proxy: { '/v1': { target: env.API_PROXY_TARGET ?? 'http://localhost:8080' } },
    },
    test: {
      environment: 'jsdom',
      setupFiles: ['./src/test/setup.ts'],
      include: ['src/**/*.test.{ts,tsx}'],
      restoreMocks: true,
      coverage: {
        provider: 'v8',
        reporter: ['text', 'lcov', 'json-summary'],
        include: ['src/**/*.{ts,tsx}'],
        exclude: ['src/**/*.test.{ts,tsx}', 'src/test/**', 'src/main.tsx', 'src/vite-env.d.ts'],
        thresholds: { lines: 80, functions: 80, branches: 80, statements: 80 },
      },
    },
  };
});
