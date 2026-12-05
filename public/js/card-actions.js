// The card with Show passcode / Print / Download / Reset. Used by students and teachers.
import { $, api, esc, idCard, downloadQr, icon, toast } from './core.js';

export function mountCard(root, card, { resetUrl, who = 'you' }) {
  let showing = false;
  const draw = () => {
    root.innerHTML = `
      <div class="dash" style="align-items:start">
        <div class="span-7" style="display:grid;gap:18px;justify-items:start">
          ${idCard(card, { showPass: showing })}
          <div class="row no-print">
            <button class="btn ghost small" data-act="toggle">${showing ? 'Hide passcode' : 'Show passcode'}</button>
            <button class="btn ghost small" data-act="print">${icon('print')}Print</button>
            <button class="btn ghost small" data-act="download">${icon('download')}Download QR</button>
          </div>
        </div>
        <section class="panel span-5 no-print">
          <h2>Using the card</h2>
          <ul style="margin:12px 0 0;padding-left:18px;display:grid;gap:8px;color:var(--ink-2)">
            <li>Scan the QR code on the sign-in page, or open it with a phone camera.</li>
            <li>No card with ${who === 'you' ? 'you' : 'them'}? Type the passcode on any device.</li>
            <li>Parents use the same passcode to follow grades.</li>
            <li>Treat it like a house key: anyone holding it can see the grades.</li>
          </ul>
          <hr style="border:0;border-top:1px solid var(--rule);margin:20px 0">
          <h3>Card lost or shared by mistake?</h3>
          <p class="muted" style="margin:6px 0 14px">Reset it to get a new QR code and passcode. The old ones stop working right away${who === 'you' ? ', and other devices are signed out' : ''}.</p>
          <button class="btn danger small" data-act="reset">Reset card</button>
        </section>
      </div>
      <dialog id="confirm-reset">
        <h2>Reset this card?</h2>
        <p class="muted">The current QR code and passcode will stop working. ${who === 'you' ? 'Your parents will need the new passcode.' : 'Give the student their new card.'}</p>
        <form method="dialog" class="row" style="justify-content:flex-end;margin-top:20px">
          <button class="btn ghost" value="cancel">Keep current card</button>
          <button class="btn danger" value="reset">Reset card</button>
        </form>
      </dialog>`;
    $('[data-act=toggle]', root).onclick = () => { showing = !showing; draw(); };
    $('[data-act=print]', root).onclick = () => { showing = true; draw(); window.print(); };
    $('[data-act=download]', root).onclick = () => downloadQr(card);
    const dlg = $('#confirm-reset', root);
    $('[data-act=reset]', root).onclick = () => dlg.showModal();
    dlg.addEventListener('close', async () => {
      if (dlg.returnValue !== 'reset') return;
      try {
        card = await api(resetUrl, { method: 'POST', body: {} });
        showing = true;
        draw();
        toast('Card reset. The old QR code and passcode no longer work.');
      } catch (err) { toast(err.message); }
    });
  };
  draw();
}

export const cardTitle = (name) => `<header class="page-head no-print"><div><h1>${esc(name)}</h1></div></header>`;
