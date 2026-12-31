// This file is required for Expo/React Native SQLite migrations - https://orm.drizzle.team/quick-sqlite/expo

import journal from './meta/_journal.json';
import m0000 from './0000_smart_toro.sql';
import m0001 from './0001_wallets_and_ledger.sql';
import m0002 from './0002_ledger_append_only.sql';
import m0003 from './0003_transfers.sql';
import m0004 from './0004_budget_periods.sql';
import m0005 from './0005_flaky_bloodstorm.sql';
import m0006 from './0006_outbound_transactions.sql';
import m0007 from './0007_solid_namorita.sql';
import m0008 from './0008_flaky_vampiro.sql';
import m0009 from './0009_magenta_namora.sql';
import m0010 from './0010_cloudy_medusa.sql';
import m0011 from './0011_abnormal_prowler.sql';

  export default {
    journal,
    migrations: {
      m0000,
m0001,
m0002,
m0003,
m0004,
m0005,
m0006,
m0007,
m0008,
m0009,
m0010,
m0011
    }
  }
  