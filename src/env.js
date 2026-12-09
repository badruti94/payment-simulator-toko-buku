import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const envFile = path.join(root, '.env');

if (fs.existsSync(envFile)) {
  for (const line of fs.readFileSync(envFile, 'utf8').split('\n')) {
    const match = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*?)\s*$/);
    if (match && !line.trimStart().startsWith('#')) {
      if (process.env[match[1]] === undefined) process.env[match[1]] = match[2];
    }
  }
}

const port = Number(process.env.PORT || 4000);

export const config = {
  port,
  baseUrl: (process.env.BASE_URL || `http://localhost:${port}`).replace(/\/+$/, ''),
  apiKey: process.env.API_KEY || 'simulator-key',
  project: process.env.PROJECT || 'toko-buku',
  webhookUrl:
    process.env.WEBHOOK_URL || 'http://localhost:3000/orders/webhook/payment',
  expiredMinutes: Number(process.env.EXPIRED_MINUTES || 15),
};
