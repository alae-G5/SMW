// Loads secrets from .env. Secrets only ever live on the server:
// nothing in this file is sent to the browser.
import fs from 'node:fs';
import path from 'node:path';

export const ROOT = path.resolve(import.meta.dirname, '..');
const envFile = path.join(ROOT, '.env');

if (fs.existsSync(envFile)) process.loadEnvFile(envFile);

const required = ['TEACHER_CODE', 'SCHOOL_CODE', 'SECRET_PEPPER'];
const missing = required.filter((k) => !process.env[k] || process.env[k].startsWith('change-me'));
if (missing.length) {
  console.error(`\n  Missing secrets in .env: ${missing.join(', ')}\n  Run "npm run setup" to create them.\n`);
  process.exit(1);
}

export const config = {
  port: Number(process.env.PORT) || 3000,
  // Render sets RENDER_EXTERNAL_URL to the site's https address automatically.
  publicUrl: (process.env.PUBLIC_URL || process.env.RENDER_EXTERNAL_URL || 'http://localhost:3000').replace(/\/$/, ''),
  teacherCode: process.env.TEACHER_CODE,
  schoolCode: process.env.SCHOOL_CODE,
  pepper: process.env.SECRET_PEPPER,
  production: process.env.NODE_ENV === 'production',
  // Students checking in after this time (24h, local) are marked late.
  schoolStart: /^\d{2}:\d{2}$/.test(process.env.SCHOOL_START || '') ? process.env.SCHOOL_START : '08:15',
};
