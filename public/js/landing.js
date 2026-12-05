import { $, idCard, icon, LOGO, themeToggle } from './core.js';

$('#brand').insertAdjacentHTML('afterbegin', LOGO);
$('.top nav').insertAdjacentHTML('afterbegin', themeToggle(false).replace('theme-toggle', 'theme-toggle icon-btn'));
window.classbookTheme?.sync();
$('#ic-camera').innerHTML = icon('camera');
$('#ic-key').innerHTML = icon('key');
$('#ic-people').innerHTML = icon('people');

// Decorative QR-like pattern for the example card (not a real login).
function fakeQr(n = 21) {
  let seed = 7;
  const r = () => ((seed = (seed * 9301 + 49297) % 233280) / 233280);
  const finder = (x, y) => `<rect x="${x}" y="${y}" width="7" height="7" fill="#17201B"/><rect x="${x + 1}" y="${y + 1}" width="5" height="5" fill="#fff"/><rect x="${x + 2}" y="${y + 2}" width="3" height="3" fill="#17201B"/>`;
  const inFinder = (x, y) => (x < 8 && y < 8) || (x > n - 9 && y < 8) || (x < 8 && y > n - 9);
  let cells = '';
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (!inFinder(x, y) && r() > 0.5) cells += `<rect x="${x}" y="${y}" width="1" height="1"/>`;
  return `<svg viewBox="0 0 ${n} ${n}" shape-rendering="crispEdges"><g fill="#17201B">${cells}</g>${finder(0, 0)}${finder(n - 7, 0)}${finder(0, n - 7)}</svg>`;
}

$('#demo-card').outerHTML = idCard({
  name: 'Sara Benali', code: 'S-1001', className: '10-A', avatar: 'preset:saffron', passcode: 'KQ7RM-2XTPD', qrSvg: fakeQr(),
});
