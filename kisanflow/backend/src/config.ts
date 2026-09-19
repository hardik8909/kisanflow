import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

/**
 * Tiny zero-dependency .env loader. Reads backend/.env if present and copies
 * any keys that aren't already set in the real environment. Keeps the app
 * dependency-free (no dotenv) while still supporting local overrides.
 */
function loadEnvFile(): void {
  const envPath = path.resolve(__dirname, '..', '.env');
  if (!fs.existsSync(envPath)) return;
  const text = fs.readFileSync(envPath, 'utf8');
  for (const rawLine of text.split('\n')) {
    const line = rawLine.trim();
    if (!line || line.startsWith('#')) continue;
    const eq = line.indexOf('=');
    if (eq === -1) continue;
    const key = line.slice(0, eq).trim();
    let value = line.slice(eq + 1).trim();
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }
    if (process.env[key] === undefined) process.env[key] = value;
  }
}

loadEnvFile();

function bool(value: string | undefined, fallback: boolean): boolean {
  if (value === undefined) return fallback;
  return ['1', 'true', 'on', 'yes'].includes(value.trim().toLowerCase());
}

function int(value: string | undefined, fallback: number): number {
  const n = Number(value);
  return Number.isFinite(n) && n > 0 ? n : fallback;
}

/**
 * Central runtime configuration. Every value has a safe default so the app
 * boots and runs a full demo with zero external configuration.
 */
export const config = {
  port: int(process.env.PORT, 4000),
  corsOrigins: (process.env.CORS_ORIGIN || 'http://localhost:5173')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean),
  databaseFile: path.resolve(
    __dirname,
    '..',
    process.env.DATABASE_FILE || './data/kisanflow.db',
  ),
  demoModeDefault: bool(process.env.DEMO_MODE, true),
  simulationIntervalMs: int(process.env.SIMULATION_INTERVAL_MS, 25000),
  externalAdapters: {
    weather: Boolean(process.env.WEATHER_API_KEY),
    mandiPrices: Boolean(process.env.MANDI_PRICE_API_KEY),
    geocoding: Boolean(process.env.GEOCODING_API_KEY),
  },
};
