import { db } from './connection.ts';

/**
 * Creates all tables and indexes if they do not exist. Idempotent — safe to
 * call on every boot. Schema mirrors the row types in ../types.ts.
 *
 * Entity relationships:
 *   Farmer 1─* Booking 1─1 QueueEntry
 *   Booking 1─* StageEvent        (the procurement timeline)
 *   Centre 1─* Slot, Centre 1─* Booking/QueueEntry
 *   Farmer 1─* Notification
 *   Centre 1─* AnalyticsHourly    (seeded operational history for charts)
 */
export function initSchema(): void {
  db.exec(`
    CREATE TABLE IF NOT EXISTS meta (
      key   TEXT PRIMARY KEY,
      value TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS farmers (
      id             TEXT PRIMARY KEY,
      name           TEXT NOT NULL,
      mobile         TEXT NOT NULL,
      state          TEXT NOT NULL,
      district       TEXT NOT NULL,
      village        TEXT NOT NULL,
      crop           TEXT NOT NULL,
      quantity       REAL NOT NULL,
      preferred_date TEXT NOT NULL,
      lat            REAL NOT NULL,
      lng            REAL NOT NULL,
      created_at     TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS centres (
      id                 TEXT PRIMARY KEY,
      name               TEXT NOT NULL,
      code               TEXT NOT NULL,
      district           TEXT NOT NULL,
      state              TEXT NOT NULL,
      lat                REAL NOT NULL,
      lng                REAL NOT NULL,
      active_counters    INTEGER NOT NULL,
      total_counters     INTEGER NOT NULL,
      avg_processing_min REAL NOT NULL,
      daily_capacity     INTEGER NOT NULL,
      is_open            INTEGER NOT NULL DEFAULT 1,
      opening_time       TEXT NOT NULL,
      closing_time       TEXT NOT NULL,
      created_at         TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS slots (
      id           TEXT PRIMARY KEY,
      centre_id    TEXT NOT NULL REFERENCES centres(id) ON DELETE CASCADE,
      date         TEXT NOT NULL,
      start_time   TEXT NOT NULL,
      end_time     TEXT NOT NULL,
      capacity     INTEGER NOT NULL,
      booked_count INTEGER NOT NULL DEFAULT 0,
      UNIQUE (centre_id, date, start_time)
    );

    CREATE TABLE IF NOT EXISTS bookings (
      id         TEXT PRIMARY KEY,
      farmer_id  TEXT NOT NULL REFERENCES farmers(id) ON DELETE CASCADE,
      centre_id  TEXT NOT NULL REFERENCES centres(id) ON DELETE CASCADE,
      slot_id    TEXT NOT NULL REFERENCES slots(id) ON DELETE CASCADE,
      token      TEXT NOT NULL UNIQUE,
      crop       TEXT NOT NULL,
      quantity   REAL NOT NULL,
      date       TEXT NOT NULL,
      start_time TEXT NOT NULL,
      end_time   TEXT NOT NULL,
      status     TEXT NOT NULL DEFAULT 'booked',
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS queue_entries (
      id            TEXT PRIMARY KEY,
      booking_id    TEXT NOT NULL REFERENCES bookings(id) ON DELETE CASCADE,
      farmer_id     TEXT NOT NULL REFERENCES farmers(id) ON DELETE CASCADE,
      centre_id     TEXT NOT NULL REFERENCES centres(id) ON DELETE CASCADE,
      token         TEXT NOT NULL,
      status        TEXT NOT NULL DEFAULT 'booked',
      service_order INTEGER NOT NULL,
      counter       INTEGER,
      slot_start    TEXT NOT NULL,
      enqueued_at   TEXT NOT NULL,
      checked_in_at TEXT,
      started_at    TEXT,
      completed_at  TEXT
    );

    CREATE TABLE IF NOT EXISTS stage_events (
      id         TEXT PRIMARY KEY,
      booking_id TEXT NOT NULL REFERENCES bookings(id) ON DELETE CASCADE,
      stage      TEXT NOT NULL,
      status     TEXT NOT NULL,
      note       TEXT,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS notifications (
      id         TEXT PRIMARY KEY,
      farmer_id  TEXT NOT NULL REFERENCES farmers(id) ON DELETE CASCADE,
      type       TEXT NOT NULL,
      title      TEXT NOT NULL,
      message    TEXT NOT NULL,
      read       INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS analytics_hourly (
      id           TEXT PRIMARY KEY,
      centre_id    TEXT NOT NULL REFERENCES centres(id) ON DELETE CASCADE,
      hour         INTEGER NOT NULL,
      arrivals     INTEGER NOT NULL,
      completed    INTEGER NOT NULL,
      avg_wait_min REAL NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_queue_centre_order ON queue_entries(centre_id, service_order);
    CREATE INDEX IF NOT EXISTS idx_queue_centre_status ON queue_entries(centre_id, status);
    CREATE INDEX IF NOT EXISTS idx_bookings_farmer ON bookings(farmer_id);
    CREATE INDEX IF NOT EXISTS idx_stage_booking ON stage_events(booking_id);
    CREATE INDEX IF NOT EXISTS idx_notif_farmer ON notifications(farmer_id);
    CREATE INDEX IF NOT EXISTS idx_slots_centre_date ON slots(centre_id, date);
    CREATE INDEX IF NOT EXISTS idx_analytics_centre ON analytics_hourly(centre_id);
  `);
}

/** Drop everything — used by the demo reset flow before re-seeding. */
export function dropAll(): void {
  db.exec(`
    DROP TABLE IF EXISTS analytics_hourly;
    DROP TABLE IF EXISTS notifications;
    DROP TABLE IF EXISTS stage_events;
    DROP TABLE IF EXISTS queue_entries;
    DROP TABLE IF EXISTS bookings;
    DROP TABLE IF EXISTS slots;
    DROP TABLE IF EXISTS centres;
    DROP TABLE IF EXISTS farmers;
    DROP TABLE IF EXISTS meta;
  `);
}
