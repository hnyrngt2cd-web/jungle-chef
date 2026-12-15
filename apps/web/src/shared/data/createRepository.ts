import { env, hasSupabase } from '@/shared/config/env';
import { createDemoRepository } from './demo/demoRepository';
import { createSupabaseRepository, type SupabaseRepository } from './supabase/supabaseRepository';
import type { DemoControls, GameRepository } from './repository';

export interface RepositoryBundle {
  repo: GameRepository;
  demo?: DemoControls;
  /** Серверный режим: код доступа, вход и выход. В демо отсутствует. */
  server?: SupabaseRepository;
}

/** Выбор источника данных. Единственное место, которое узнаёт о демо-режиме. */
export function createRepository(): RepositoryBundle {
  if (env.dataSource === 'supabase' || (env.dataSource === 'auto' && hasSupabase)) {
    if (!hasSupabase) {
      throw new Error(
        'Сервер не настроен: заполните VITE_SUPABASE_URL и VITE_SUPABASE_ANON_KEY в .env',
      );
    }
    const repo = createSupabaseRepository();
    return { repo, server: repo };
  }
  if (env.dataSource === 'demo') {
    const r = createDemoRepository();
    return { repo: r, demo: r };
  }
  throw new Error(`Источник данных "${env.dataSource}" не поддерживается`);
}
