// One-click start: runs the website AND the free public link, then opens it.
// Used by "Start SMW.bat". Close the window to stop everything.
import { spawn, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(import.meta.dirname, '..');
process.chdir(ROOT);
const PORT = 3000;
const say = (s = '') => console.log(s);

say('\n  Starting SMW (Classbook)...\n');

// First time on this PC: install packages and create secrets + demo data.
if (!fs.existsSync(path.join(ROOT, 'node_modules'))) {
  say('  Installing packages (first time only)...');
  spawnSync('npm.cmd', ['install', '--no-fund', '--no-audit'], { stdio: 'inherit', shell: true });
}
if (!fs.existsSync(path.join(ROOT, '.env'))) {
  spawnSync(process.execPath, ['scripts/setup.js'], { stdio: 'inherit' });
}

// 1. The website
const server = spawn(process.execPath, ['scripts/start.js'], { stdio: ['ignore', 'pipe', 'pipe'] });
server.stderr.on('data', (d) => {
  const t = d.toString();
  if (t.includes('EADDRINUSE')) say('\n  The site is already running in another window. Close that window first, then try again.\n');
  else process.stderr.write(t);
});

// 2. The free public link (Cloudflare quick tunnel)
const candidates = [
  'C:\\Program Files (x86)\\cloudflared\\cloudflared.exe',
  'C:\\Program Files\\cloudflared\\cloudflared.exe',
];
const cloudflared = candidates.find((p) => fs.existsSync(p)) || 'cloudflared';
const tunnel = spawn(cloudflared, ['tunnel', '--url', `http://localhost:${PORT}`], { stdio: ['ignore', 'pipe', 'pipe'] });
tunnel.on('error', () => {
  say('  The free-link tool is missing. Install it with:  winget install Cloudflare.cloudflared');
  say(`  The site still works on this PC: http://localhost:${PORT}\n`);
});

let shown = false;
const onTunnelOutput = (d) => {
  const m = d.toString().match(/https:\/\/[a-z0-9-]+\.trycloudflare\.com/);
  if (!m || shown) return;
  shown = true;
  const link = m[0];
  fs.writeFileSync(path.join(ROOT, 'LINK.txt'), `${link}\n`);
  say('  Getting your public link ready (this can take up to a minute)...');
  waitUntilReachable(link).then((ok) => {
    if (!ok) say('  (The link is taking longer than usual. If it does not open yet, wait a minute and refresh.)\n');
    say('  =============================================================');
    say('   YOUR WEBSITE IS ONLINE. Send this link to anyone:');
    say('');
    say(`   ${link}`);
    say('');
    say('   (It is also saved in LINK.txt in the project folder.)');
    say('   Keep this window open. Closing it turns the website off.');
    say('  =============================================================');
    say('');
    say('   Demo passcodes:  data\\demo-logins.md');
    say('   Teacher code:    TEACHER_CODE in the .env file');
    say('');
    spawn('cmd', ['/c', 'start', '', link], { detached: true, stdio: 'ignore' }).unref();
  });
};

// New links need a moment before the internet can find them. Try every 3 s, up to ~2 min.
async function waitUntilReachable(link) {
  for (let i = 0; i < 40; i++) {
    try {
      const r = await fetch(link, { signal: AbortSignal.timeout(5000) });
      if (r.ok) return true;
    } catch { /* not reachable yet */ }
    await new Promise((res) => setTimeout(res, 3000));
  }
  return false;
}
tunnel.stdout.on('data', onTunnelOutput);
tunnel.stderr.on('data', onTunnelOutput);

// Closing the window (or Ctrl+C) stops both.
const stop = () => {
  try { server.kill(); } catch { /* already stopped */ }
  try { tunnel.kill(); } catch { /* already stopped */ }
  process.exit(0);
};
['SIGINT', 'SIGTERM', 'SIGHUP', 'SIGBREAK'].forEach((s) => process.on(s, stop));
server.on('exit', stop);
