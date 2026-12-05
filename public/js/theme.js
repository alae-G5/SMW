// Light / dark mode. Loaded as a normal (blocking) script in <head> so the
// right colours are applied before the page paints — no white flash.
(function () {
  var KEY = 'classbook-theme';
  var root = document.documentElement;
  var media = window.matchMedia('(prefers-color-scheme: dark)');

  function saved() { try { return localStorage.getItem(KEY); } catch (e) { return null; } }
  function save(v) { try { localStorage.setItem(KEY, v); } catch (e) { /* private mode */ } }
  function current() { return root.getAttribute('data-theme') || (media.matches ? 'dark' : 'light'); }

  var s = saved();
  if (s === 'dark' || s === 'light') root.setAttribute('data-theme', s);

  // Update every toggle button's icon, label and pressed state.
  function sync() {
    var dark = current() === 'dark';
    var buttons = document.querySelectorAll('[data-theme-toggle]');
    for (var i = 0; i < buttons.length; i++) {
      var b = buttons[i];
      b.setAttribute('aria-pressed', String(dark));
      b.setAttribute('data-mode', dark ? 'dark' : 'light');
      b.setAttribute('aria-label', dark ? 'Switch to light mode' : 'Switch to dark mode');
      b.title = dark ? 'Switch to light mode' : 'Switch to dark mode';
      var label = b.querySelector('[data-theme-label]');
      if (label) label.textContent = dark ? 'Light mode' : 'Dark mode';
    }
  }

  document.addEventListener('click', function (e) {
    var b = e.target.closest && e.target.closest('[data-theme-toggle]');
    if (!b) return;
    var next = current() === 'dark' ? 'light' : 'dark';
    // Short colour cross-fade so the switch feels deliberate, not a flicker.
    root.classList.add('theme-fade');
    root.setAttribute('data-theme', next);
    save(next);
    sync();
    setTimeout(function () { root.classList.remove('theme-fade'); }, 350);
  });

  media.addEventListener('change', sync);
  document.addEventListener('DOMContentLoaded', sync);
  window.classbookTheme = { sync: sync };
})();
