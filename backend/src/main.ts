if (process.env.NODE_ENV !== 'production') {
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    require('dotenv').config();
  } catch {
    // dotenv is a devDependency; skip if not installed
  }
}

import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';

function validateProductionEnv(): void {
  if (process.env.NODE_ENV !== 'production') {
    return;
  }

  const requiredVars = [
    'DATABASE_URL',
    'REDIS_URL',
    'ENCRYPTION_KEY',
    'APP_BASE_URL',
    'FRONTEND_URL',
  ];

  const missing = requiredVars.filter((key) => !process.env[key]);
  if (missing.length > 0) {
    throw new Error(
      `Missing required production environment variables: ${missing.join(', ')}`,
    );
  }

  if (process.env.GOOGLE_CLIENT_ID && !process.env.GOOGLE_CALLBACK_URL) {
    console.warn(
      'GOOGLE_CLIENT_ID is set without GOOGLE_CALLBACK_URL; falling back to localhost callback URL.',
    );
  }
}

function getAllowedCorsOrigins(): string[] {
  const origins = new Set<string>(['https://flowforage.saksha.me']);

  if (process.env.FRONTEND_URL) {
    origins.add(process.env.FRONTEND_URL);
  }

  if (process.env.CORS_ORIGINS) {
    for (const origin of process.env.CORS_ORIGINS.split(',')) {
      const trimmed = origin.trim();
      if (trimmed) {
        origins.add(trimmed);
      }
    }
  }

  if (process.env.NODE_ENV !== 'production') {
    origins.add('http://localhost:3001');
    origins.add('http://localhost:3000');
    origins.add('http://127.0.0.1:3001');
    origins.add('http://127.0.0.1:3000');
  }

  return Array.from(origins);
}

async function bootstrap() {
  validateProductionEnv();

  const app = await NestFactory.create(AppModule);
  const allowedOrigins = getAllowedCorsOrigins();

  app.enableCors({
    origin: (origin, callback) => {
      // Allow non-browser requests without an Origin header (webhooks, healthchecks, curl)
      if (!origin || allowedOrigins.includes(origin)) {
        callback(null, true);
        return;
      }
      callback(new Error(`Origin ${origin} not allowed by CORS`), false);
    },
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization', 'x-user-id'],
  });

  const port = process.env.PORT ?? 3000;
  await app.listen(port, '0.0.0.0');
  console.log(`FlowForage Backend running on http://0.0.0.0:${port}`);
}
bootstrap();
