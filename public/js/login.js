import { $, api, icon, LOGO, themeToggle } from './core.js';

$('#brand').insertAdjacentHTML('afterbegin', LOGO);
$('.top nav').insertAdjacentHTML('afterbegin', themeToggle(false).replace('theme-toggle', 'theme-toggle icon-btn'));
window.classbookTheme?.sync();
$('#t-pass').innerHTML = `${icon('key')}Passcode`;
$('#t-scan').innerHTML = `${icon('camera')}Scan card`;

const params = new URLSearchParams(location.search);
if (params.get('card') === 'invalid') showError('#pass-error', 'That card was replaced by a newer one or isn\'t valid. Use your passcode or ask for a new card.');

function showError(sel, msg) { const el = $(sel); el.textContent = msg; el.hidden = !msg; }

/* ---------- Passcode ---------- */
$('#pass-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  const btn = e.target.querySelector('button');
  btn.disabled = true;
  showError('#pass-error', '');
  try {
    const r = await api('/api/login/passcode', { method: 'POST', body: { passcode: e.target.passcode.value } });
    location.href = r.redirect;
  } catch (err) {
    showError('#pass-error', err.message);
    btn.disabled = false;
  }
});

/* ---------- QR scan ---------- */
let scanner = null;
let busy = false;

async function signInWithQr(text) {
  if (busy) return;
  busy = true;
  try {
    const r = await api('/api/login/qr', { method: 'POST', body: { text } });
    await stopCamera();
    location.href = r.redirect;
  } catch (err) {
    showError('#scan-error', err.message);
    setTimeout(() => { busy = false; }, 1500);
  }
}

async function startCamera() {
  showError('#scan-error', '');
  if (!window.Html5Qrcode) return showError('#scan-error', 'The scanner didn\'t load. Refresh the page or use your passcode.');
  scanner ||= new Html5Qrcode('reader', { verbose: false });
  try {
    await scanner.start({ facingMode: 'environment' }, { fps: 10, qrbox: { width: 220, height: 220 } }, signInWithQr, () => {});
  } catch {
    showError('#scan-error', 'Camera not available. Allow camera access, or use "Use a photo instead". Phones need the site to be on https or localhost to use the camera.');
  }
}
async function stopCamera() {
  if (scanner?.isScanning) await scanner.stop().catch(() => {});
}

$('#scan-file').addEventListener('change', async (e) => {
  const file = e.target.files[0];
  if (!file || !window.Html5Qrcode) return;
  await stopCamera();
  scanner ||= new Html5Qrcode('reader', { verbose: false });
  try {
    const text = await scanner.scanFile(file, false);
    signInWithQr(text);
  } catch {
    showError('#scan-error', 'No QR code found in that photo. Take a closer, sharper photo of the card.');
  }
});

/* ---------- Tabs ---------- */
function select(tab) {
  const scan = tab === 'scan';
  $('#t-scan').setAttribute('aria-selected', scan);
  $('#t-pass').setAttribute('aria-selected', !scan);
  $('#tab-scan').hidden = !scan;
  $('#tab-pass').hidden = scan;
  if (scan) startCamera(); else stopCamera();
}
$('#t-pass').addEventListener('click', () => select('pass'));
$('#t-scan').addEventListener('click', () => select('scan'));
