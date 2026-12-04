type Level = 'info' | 'warn' | 'error';

const REDACTED_KEYS = new Set([
  'password',
  'passwordhash',
  'newpassword',
  'currentpassword',
  'token',
  'accesstoken',
  'refreshtoken',
  'resettoken',
  'tokenhash',
  'authorization',
  'apikey',
  'secret',
  'jwt_secret',
  'jwt_refresh_secret',
  'deepgram_api_key',
  'gemini_api_key',
  'smtppass',
  'smtp_pass',
  'transcript',
  'transcripttext',
]);

function sanitize(value: unknown, seen = new WeakSet<object>()): unknown {
  if (value === null || value === undefined) return value;
  if (value instanceof Error) {
    return {
      name: value.name,
      message: value.message,
      stack: process.env.NODE_ENV === 'production' ? undefined : value.stack,
    };
  }
  if (typeof value !== 'object') return value;
  if (seen.has(value)) return '[Circular]';
  seen.add(value);
  if (Array.isArray(value)) return value.map((item) => sanitize(item, seen));
  const out: Record<string, unknown> = {};
  for (const [key, entry] of Object.entries(value as Record<string, unknown>)) {
    if (REDACTED_KEYS.has(key.toLowerCase())) {
      out[key] = '[REDACTED]';
    } else {
      out[key] = sanitize(entry, seen);
    }
  }
  return out;
}

function write(level: Level, message: string, meta: Record<string, unknown> = {}) {
  const safeMeta = sanitize(meta) as Record<string, unknown>;
  const entry = JSON.stringify({ time: new Date().toISOString(), level, message, ...safeMeta });
  (level === 'error' ? process.stderr : process.stdout).write(`${entry}\n`);
}

export const logger = {
  info: (message: string, meta?: Record<string, unknown>) => write('info', message, meta),
  warn: (message: string, meta?: Record<string, unknown>) => write('warn', message, meta),
  error: (message: string, meta?: Record<string, unknown>) => write('error', message, meta),
};
