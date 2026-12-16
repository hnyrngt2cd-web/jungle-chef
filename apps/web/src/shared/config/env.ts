/** Единая точка чтения конфигурации клиента. Только публичные VITE_* значения. */
const raw = import.meta.env;

export const env = {
  appName: raw.VITE_APP_NAME ?? 'Jungle Chef: Christmas Rescue',
  apiBaseUrl: raw.VITE_API_BASE_URL ?? '/api',
  assetsBaseUrl: raw.VITE_ASSETS_BASE_URL ?? '/assets',
  /** Показ демо-панели и отладочных данных. По умолчанию включён только в dev. */
  debug: raw.VITE_DEBUG ? raw.VITE_DEBUG === 'true' : raw.DEV,
  /** Источник данных: 'demo' (память страницы) или 'supabase' (реальный сервер). */
  dataSource: raw.VITE_DATA_SOURCE ?? 'demo',
  /** Проект Supabase: публичный URL и anon key (RLS включён, прав у ключа нет). */
  supabaseUrl: raw.VITE_SUPABASE_URL ?? '',
  supabaseAnonKey: raw.VITE_SUPABASE_ANON_KEY ?? '',
  mode: raw.MODE,
  version: __APP_VERSION__,
} as const;

/** Готов ли серверный режим: без URL и ключа клиент не сможет подключиться. */
export const hasSupabase = Boolean(env.supabaseUrl && env.supabaseAnonKey);
