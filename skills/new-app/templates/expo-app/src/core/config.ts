/** App configuration, read once at startup. Only public values: everything here ships inside the app bundle. */
export interface AppConfig {
  /** Base URL of the notes API, without a trailing slash. */
  apiUrl: string;
}

interface PublicEnv {
  EXPO_PUBLIC_API_URL?: string | undefined;
}

/**
 * Reads and validates the public env. Fails fast with a clear message, like the services do.
 * `process.env.EXPO_PUBLIC_*` must be read with a literal property name: Expo inlines it at build time.
 * @throws Error when the URL is missing, not http(s), or plain http in a release build.
 */
export function loadConfig(
  env: PublicEnv = { EXPO_PUBLIC_API_URL: process.env.EXPO_PUBLIC_API_URL as string | undefined },
  isDev: boolean = __DEV__,
): AppConfig {
  const raw = env.EXPO_PUBLIC_API_URL?.trim();
  if (!raw) throw new Error('EXPO_PUBLIC_API_URL is not set. Copy .env.example to .env.');
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    throw new Error(`EXPO_PUBLIC_API_URL is not a valid URL: ${raw}`);
  }
  if (url.protocol !== 'https:' && url.protocol !== 'http:') {
    throw new Error('EXPO_PUBLIC_API_URL must use http or https.');
  }
  if (url.protocol === 'http:' && !isDev) {
    throw new Error('EXPO_PUBLIC_API_URL must use https in release builds.');
  }
  return { apiUrl: raw.replace(/\/+$/, '') };
}
