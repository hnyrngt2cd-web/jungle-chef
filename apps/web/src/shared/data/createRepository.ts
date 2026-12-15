import { env } from '@/shared/config/env';
import { createDemoRepository } from './demo/demoRepository';
import type { DemoControls, GameRepository } from './repository';

export interface RepositoryBundle {
  repo: GameRepository;
  demo?: DemoControls;
}

/** Выбор источника данных. Единственное место, которое узнает о демо-режиме. */
export function createRepository(): RepositoryBundle {
  if (env.dataSource === 'demo') {
    const r = createDemoRepository();
    return { repo: r, demo: r };
  }
  throw new Error(`Источник данных "${env.dataSource}" ещё не реализован`);
}
