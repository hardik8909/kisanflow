/* Minimal timestamped logger. Keeps server output readable during a demo. */
const ts = () => new Date().toISOString().split('T')[1]?.replace('Z', '') ?? '';

export const log = {
  info: (...a: unknown[]) => console.log(`[${ts()}]`, ...a),
  warn: (...a: unknown[]) => console.warn(`[${ts()}] WARN`, ...a),
  error: (...a: unknown[]) => console.error(`[${ts()}] ERROR`, ...a),
  sim: (...a: unknown[]) => console.log(`[${ts()}] SIM`, ...a),
};
