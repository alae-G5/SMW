import { $, api, mountShell } from './core.js';
import { mountCard } from './card-actions.js';

await mountShell('card');
const card = await api('/api/me/card');
$('#app').innerHTML = `
  <header class="page-head no-print"><div><h1>My card</h1><p class="muted">Your key to Classbook on any device.</p></div></header>
  <div id="card-root"></div>`;
mountCard($('#card-root'), card, { resetUrl: '/api/me/card/reset' });
