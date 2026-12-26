import * as migration_20261226_095635_init from './20261226_095635_init';
import * as migration_20261226_101705_users_active from './20261226_101705_users_active';

export const migrations = [
  {
    up: migration_20261226_095635_init.up,
    down: migration_20261226_095635_init.down,
    name: '20261226_095635_init',
  },
  {
    up: migration_20261226_101705_users_active.up,
    down: migration_20261226_101705_users_active.down,
    name: '20261226_101705_users_active'
  },
];
