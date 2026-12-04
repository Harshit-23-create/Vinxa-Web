import 'dotenv/config';
import { z } from 'zod';

const blankToUndefined = (value: unknown) =>
  typeof value === 'string' && value.trim() === '' ? undefined : value;

const optional = <T extends z.ZodType>(schema: T) => z.preprocess(blankToUndefined, schema.optional());
const withDefault = <T extends z.ZodType>(schema: T) => z.preprocess(blankToUndefined, schema);

const originList = z
  .string()
  .transform((value) => value.split(',').map((item) => item.trim().replace(/\/+$/, '')).filter(Boolean))
  .pipe(z.array(z.url({ protocol: /^https?$/ })).min(1));

const booleanFlag = z.preprocess((value) => {
  if (typeof value === 'boolean') return value;
  if (typeof value === 'string') {
    const normalized = value.trim().toLowerCase();
    if (normalized === 'true' || normalized === '1') return true;
    if (normalized === 'false' || normalized === '0' || normalized === '') return false;
  }
  return value;
}, z.boolean());

const schema = z.object({
  NODE_ENV: withDefault(z.enum(['development', 'test', 'production']).default('development')),
  PORT: withDefault(z.coerce.number().int().min(1).max(65535).default(5000)),
  MONGODB_URI: z.string().regex(/^mongodb(\+srv)?:\/\//, 'must start with mongodb:// or mongodb+srv://'),
  JWT_SECRET: z.string().min(32, 'must be at least 32 characters'),
  JWT_TTL_SECONDS: withDefault(z.coerce.number().int().min(300).max(604800).default(900)),
  JWT_REFRESH_SECRET: optional(z.string().min(32, 'must be at least 32 characters')),
  REFRESH_TOKEN_TTL_SECONDS: withDefault(z.coerce.number().int().min(3600).max(7776000).default(2592000)),
  PASSWORD_RESET_TTL_SECONDS: withDefault(z.coerce.number().int().min(300).max(86400).default(1800)),
  DEEPGRAM_API_KEY: z.string().trim().min(1, 'is required'),
  DEEPGRAM_MODEL: withDefault(z.string().default('nova-3')),
  DEEPGRAM_LANGUAGE: withDefault(z.string().default('en')),
  GEMINI_API_KEY: optional(z.string()),
  GEMINI_MODEL: withDefault(z.string().default('gemini-2.5-flash')),
  CLIENT_ORIGIN: withDefault(originList.prefault('http://localhost:5173')),
  PUBLIC_BASE_URL: withDefault(z.url({ protocol: /^https?$/ }).default('http://localhost:5000')),
  FRONTEND_RESET_URL: optional(z.url({ protocol: /^https?$/ })),
  SMTP_HOST: optional(z.string().trim().min(1)),
  SMTP_PORT: withDefault(z.coerce.number().int().min(1).max(65535).default(587)),
  SMTP_SECURE: withDefault(booleanFlag.default(false)),
  SMTP_USER: optional(z.string().trim().min(1)),
  SMTP_PASS: optional(z.string()),
  SMTP_FROM: withDefault(z.string().trim().min(1).default('Vinxa <noreply@vinxa.example.com>')),
  MAX_RECORDING_DURATION_MS: withDefault(z.coerce.number().int().min(60_000).max(43_200_000).default(14_400_000)),
});

const result = schema.safeParse(process.env);

if (!result.success) {
  const issues = result.error.issues.map((issue) => `  ${issue.path.join('.')}: ${issue.message}`);
  console.error(`Invalid environment configuration:\n${issues.join('\n')}`);
  process.exit(1);
}

if (result.data.NODE_ENV === 'production') {
  const missing = (['CLIENT_ORIGIN', 'PUBLIC_BASE_URL'] as const).filter((key) => !process.env[key]?.trim());
  if (missing.length) {
    console.error(`Missing required production variables: ${missing.join(', ')}`);
    process.exit(1);
  }
}

export const env = Object.freeze(result.data);
