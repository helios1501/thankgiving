import 'reflect-metadata';
import { Logger } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { json } from 'express';
import { AppModule } from './app.module';
import { loadEnvFile } from './config/env';

async function bootstrap(): Promise<void> {
  loadEnvFile();

  const app = await NestFactory.create(AppModule);
  const logger = new Logger('Bootstrap');

  app.use(json({ limit: '64kb' }));

  const allowedOrigins = (
    process.env.WEB_ORIGIN || 'http://127.0.0.1:8080,http://localhost:8080'
  )
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean);

  app.enableCors({
    origin: allowedOrigins,
    methods: ['GET', 'POST', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization'],
  });

  const port = Number(process.env.PORT || 3000);
  await app.listen(port, '0.0.0.0');
  logger.log(`Merry & Gather NestJS API listening on port ${port}`);
}

bootstrap().catch((err) => {
  console.error('[FATAL] Failed to start NestJS API:', err);
  process.exit(1);
});
