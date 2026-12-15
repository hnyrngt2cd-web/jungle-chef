/** Единая точка чтения конфигурации клиента. Только публичные VITE_* значения. */
const raw = import.meta.env;

export const env = {
  appName: raw.VITE_APP_NAME ?? 'Jungle Chef: Christmas Rescue',
  apiBaseUrl: raw.VITE_API_BASE_URL ?? '/api',
  assetsBaseUrl: raw.VITE_ASSETS_BASE_URL ?? '/assets',
  /** Показ демо-панели и отладочных данных. По умолчанию включён только в dev. */
  debug: raw.VITE_DEBUG ? raw.VITE_DEBUG === 'true' : raw.DEV,
  /** Источник данных: сейчас только 'demo' (локальные демо-данные) */
  dataSource: raw.VITE_DATA_SOURCE ?? 'demo',
  mode: raw.MODE,
  version: __APP_VERSION__,
} as const;
