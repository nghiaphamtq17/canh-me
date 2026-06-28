import {ValidationPipe} from '@nestjs/common';
import {NestFactory} from '@nestjs/core';
import {ExpressAdapter} from '@nestjs/platform-express';
import express, {Express, Request, Response} from 'express';
import {AppModule} from '../src/app.module';

let cachedServer: Express | null = null;

function envStatus() {
  return {
    nodeEnv: process.env.NODE_ENV || '',
    hasMongoUri: Boolean(process.env.MONGODB_URI),
    hasJwtSecret: Boolean(process.env.JWT_SECRET),
    hasAdminUsername: Boolean(process.env.ADMIN_USERNAME),
    hasAdminPassword: Boolean(process.env.ADMIN_PASSWORD),
    hasAdminSecret: Boolean(process.env.ADMIN_SECRET),
  };
}

async function createServer() {
  if (!process.env.MONGODB_URI) {
    throw new Error('Missing required env MONGODB_URI');
  }
  if (!process.env.JWT_SECRET) {
    throw new Error('Missing required env JWT_SECRET');
  }

  const expressServer = express();
  const app = await NestFactory.create(
    AppModule,
    new ExpressAdapter(expressServer),
    {logger: ['error', 'warn', 'log']},
  );

  app.enableCors();
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      transform: true,
      forbidNonWhitelisted: true,
    }),
  );

  await app.init();
  return expressServer;
}

export default async function handler(req: Request, res: Response) {
  if (req.url === '/health' || req.url === '/api/health') {
    return res.status(200).json({
      ok: true,
      service: 'zcanh-backend',
      env: envStatus(),
    });
  }

  try {
    cachedServer ??= await createServer();
    return cachedServer(req, res);
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    const stack = error instanceof Error ? error.stack : undefined;
    console.error('Vercel function bootstrap failed:', {message, stack});
    return res.status(500).json({
      ok: false,
      error: message,
      env: envStatus(),
    });
  }
}
