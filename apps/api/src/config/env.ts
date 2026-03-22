import { z } from 'zod';

const schema = z.object({
  NODE_ENV:       z.enum(['development', 'production', 'test']).default('development'),
  PORT:           z.coerce.number().default(4000),
  DATABASE_URL:   z.string().min(1, 'DATABASE_URL is required'),
  JWT_SECRET:     z.string().min(32, 'JWT_SECRET must be at least 32 chars'),
  JWT_REFRESH_SECRET: z.string().min(32, 'JWT_REFRESH_SECRET must be at least 32 chars'),
  JWT_EXPIRES_IN:     z.string().default('15m'),
  JWT_REFRESH_EXPIRES_IN: z.string().default('7d'),
  CORS_ORIGINS:   z.string().default('http://localhost:3000'),
  BCRYPT_ROUNDS:  z.coerce.number().default(12),
  UPLOAD_DIR:     z.string().default('/tmp/neuraldash-uploads'),
  MAX_FILE_SIZE:  z.coerce.number().default(50 * 1024 * 1024), // 50 MB
});

const parsed = schema.safeParse(process.env);

if (!parsed.success) {
  console.error('❌  Environment validation failed:');
  parsed.error.errors.forEach((e) => console.error(`   • ${e.path.join('.')}: ${e.message}`));
  process.exit(1);
}

export const env = parsed.data;
