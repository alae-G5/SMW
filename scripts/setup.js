// npm run setup
// 1. Creates .env with strong random secrets (only if it doesn't exist yet).
// 2. Fills the database with demo students.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';

const ROOT = path.resolve(import.meta.dirname, '..');
const envFile = path.join(ROOT, '.env');

if (fs.existsSync(envFile)) {
  console.log('  .env already exists — keeping your secrets.');
} else {
  const words = ['CEDAR', 'MAPLE', 'RIVER', 'HARBOR', 'WILLOW', 'FERN', 'SLATE', 'PINE'];
  const school = `${words[crypto.randomInt(words.length)]}-${crypto.randomInt(1000, 9999)}`;
  const env = [
    '# Created by npm run setup. Never commit this file (it is in .gitignore).',
    'PORT=3000',
    'PUBLIC_URL=http://localhost:3000',
    `TEACHER_CODE=${crypto.randomBytes(18).toString('base64url')}`,
    `SCHOOL_CODE=${school}`,
    `SECRET_PEPPER=${crypto.randomBytes(48).toString('base64url')}`,
    '',
  ].join('\n');
  fs.writeFileSync(envFile, env);
  console.log('  Created .env with new random secrets.');
}

await import('./seed.js');
