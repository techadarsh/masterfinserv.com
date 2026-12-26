import * as migration_20261226_095635_init from './20261226_095635_init';
import * as migration_20261226_101705_users_active from './20261226_101705_users_active';
import * as migration_20261226_113133_redirects from './20261226_113133_redirects';
import * as migration_20261226_114735_lead_withdrawal from './20261226_114735_lead_withdrawal';
import * as migration_20261226_150417_secure_documents from './20261226_150417_secure_documents';
import * as migration_20261226_150834_brand_rates from './20261226_150834_brand_rates';
import * as migration_20261226_173000_hero_note from './20261226_173000_hero_note';

export const migrations = [
  {
    up: migration_20261226_095635_init.up,
    down: migration_20261226_095635_init.down,
    name: '20261226_095635_init',
  },
  {
    up: migration_20261226_101705_users_active.up,
    down: migration_20261226_101705_users_active.down,
    name: '20261226_101705_users_active',
  },
  {
    up: migration_20261226_113133_redirects.up,
    down: migration_20261226_113133_redirects.down,
    name: '20261226_113133_redirects',
  },
  {
    up: migration_20261226_114735_lead_withdrawal.up,
    down: migration_20261226_114735_lead_withdrawal.down,
    name: '20261226_114735_lead_withdrawal',
  },
  {
    up: migration_20261226_150417_secure_documents.up,
    down: migration_20261226_150417_secure_documents.down,
    name: '20261226_150417_secure_documents',
  },
  {
    up: migration_20261226_150834_brand_rates.up,
    down: migration_20261226_150834_brand_rates.down,
    name: '20261226_150834_brand_rates',
  },
  {
    up: migration_20261226_173000_hero_note.up,
    down: migration_20261226_173000_hero_note.down,
    name: '20261226_173000_hero_note',
  },
];
