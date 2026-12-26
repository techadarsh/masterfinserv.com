import * as migration_20261226_095635_init from './20261226_095635_init';

export const migrations = [
  {
    up: migration_20261226_095635_init.up,
    down: migration_20261226_095635_init.down,
    name: '20261226_095635_init'
  },
];
