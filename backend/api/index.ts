import {ValidationPipe} from '@nestjs/common';
import {NestFactory} from '@nestjs/core';
import {ExpressAdapter} from '@nestjs/platform-express';
import {createHmac} from 'crypto';
import express, {Express, Request, Response} from 'express';
import {existsSync, readFileSync} from 'fs';
import {join} from 'path';
import {AppModule} from '../src/app.module';

let cachedServer: Express | null = null;
let cachedAdminHtml: string | null = null;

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

function getPathname(req: Request) {
  const host = req.headers.host || 'localhost';
  return new URL(req.url || '/', `https://${host}`).pathname;
}

function readAdminHtml() {
  if (cachedAdminHtml) {
    return cachedAdminHtml;
  }

  const candidates = [
    join(process.cwd(), 'src/admin/admin-dashboard.html'),
    join(process.cwd(), 'backend/src/admin/admin-dashboard.html'),
    join(__dirname, '../src/admin/admin-dashboard.html'),
    join(__dirname, '../../src/admin/admin-dashboard.html'),
  ];
  const filePath = candidates.find(candidate => existsSync(candidate));
  cachedAdminHtml = filePath
    ? readFileSync(filePath, 'utf8')
    : '<!doctype html><html lang="vi"><body><h1>Zalo Nhanh Admin</h1><p>Dashboard file not found.</p></body></html>';
  return cachedAdminHtml;
}

async function readJsonBody<T extends Record<string, unknown>>(req: Request) {
  if (req.body && typeof req.body === 'object') {
    return req.body as T;
  }

  const chunks: Buffer[] = [];
  for await (const chunk of req) {
    chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
  }
  const raw = Buffer.concat(chunks).toString('utf8').trim();
  if (!raw) {
    return {} as T;
  }
  return JSON.parse(raw) as T;
}

function adminSecret() {
  return process.env.ADMIN_SECRET || process.env.JWT_SECRET || 'canh-me-admin-secret';
}

function signAdminToken(username: string) {
  const payload = Buffer.from(
    JSON.stringify({username, iat: Date.now()}),
  ).toString('base64url');
  const signature = createHmac('sha256', adminSecret())
    .update(payload)
    .digest('base64url');
  return `${payload}.${signature}`;
}

async function handleAdminLogin(req: Request, res: Response) {
  const input = await readJsonBody<{username?: string; password?: string}>(req);
  const username = process.env.ADMIN_USERNAME || 'admin123';
  const password = process.env.ADMIN_PASSWORD || 'admin123';

  if (input.username !== username || input.password !== password) {
    return res
      .status(401)
      .json({statusCode: 401, message: 'Sai tài khoản admin hoặc mật khẩu.'});
  }

  return res.status(201).json({
    accessToken: signAdminToken(username),
    username,
  });
}

export default async function handler(req: Request, res: Response) {
  const pathname = getPathname(req);

  if (pathname === '/health' || pathname === '/api/health') {
    return res.status(200).json({
      ok: true,
      service: 'zcanh-backend',
      env: envStatus(),
    });
  }

  if ((pathname === '/admin' || pathname === '/admin/') && req.method === 'GET') {
    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    res.setHeader('Cache-Control', 'public, max-age=60, s-maxage=300');
    return res.status(200).send(readAdminHtml());
  }

  if (pathname === '/admin/api/login' && req.method === 'POST') {
    try {
      return await handleAdminLogin(req, res);
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      return res.status(400).json({ok: false, error: message});
    }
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
