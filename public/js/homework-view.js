// Student homework list with tick boxes (home page panel + full Homework page).
import { $$, api, esc, fmtDate, toast } from './core.js';

export const dueLabel = (n) => (n < 0 ? `${-n} day${n === -1 ? '' : 's'} late` : n === 0 ? 'Due today' : n === 1 ? 'Due tomorrow' : `Due in ${n} days`);
const dueTone = (h) => (h.done ? 'green' : h.inDays < 0 ? 'red' : h.inDays <= 1 ? 'amber' : '');

export function homeworkList(items, { details = false } = {}) {
  if (!items.length) return '<p class="empty">No homework right now. Enjoy it. 🎉</p>';
  return `<ul class="list">${items.map((h) => `<li style="align-items:flex-start;${h.done ? 'opacity:.6' : ''}">
    <button class="hw-check ${h.done ? 'on' : ''}" data-hw="${h.id}" data-done="${h.done ? 1 : 0}" role="checkbox" aria-checked="${h.done}" aria-label="Mark “${esc(h.title)}” as ${h.done ? 'not done' : 'done'}">${h.done ? '✓' : ''}</button>
    <div class="grow">
      <p style="font-weight:600;${h.done ? 'text-decoration:line-through' : ''}">${esc(h.title)}</p>
      <p class="faint">${esc(h.subject)} · ${esc(h.by)} · ${fmtDate(h.dueDate, { weekday: 'short', day: 'numeric', month: 'short' })}</p>
      ${details && h.details ? `<p class="muted" style="font-size:.92rem;margin-top:4px;white-space:pre-line">${esc(h.details)}</p>` : ''}
    </div>
    <span class="tag ${dueTone(h)}">${h.done ? 'Done' : dueLabel(h.inDays)}</span>
  </li>`).join('')}</ul>`;
}

/** Wire the tick boxes inside `root`; `onChange` reloads the list. */
export function bindHomework(root, onChange) {
  $$('[data-hw]', root).forEach((b) => b.addEventListener('click', async () => {
    const done = b.dataset.done !== '1';
    b.disabled = true;
    try {
      await api(`/api/me/homework/${b.dataset.hw}`, { method: 'POST', body: { done } });
      if (done) toast('Nice! Homework ticked off.');
      onChange();
    } catch (err) { toast(err.message); b.disabled = false; }
  }));
}
