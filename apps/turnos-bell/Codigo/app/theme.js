'use strict';
const Theme = (() => {
  const key = 'turnos-bell.tema';
  const media = matchMedia('(prefers-color-scheme: dark)');
  const modes = ['sistema', 'claro', 'oscuro'];
  let choice = 'sistema';
  try {
    const saved = localStorage.getItem(key);
    if (modes.includes(saved)) choice = saved;
  } catch { /* El tema sigue funcionando durante esta sesión. */ }

  function apply() {
    const dark = choice === 'oscuro' || (choice === 'sistema' && media.matches);
    document.documentElement.dataset.tema = dark ? 'oscuro' : 'claro';
    document.documentElement.style.colorScheme = dark ? 'dark' : 'light';
  }
  function select(mode) {
    if (!modes.includes(mode)) return;
    choice = mode;
    try { localStorage.setItem(key, mode); } catch { /* Preferencia de sesión. */ }
    apply();
  }
  media.addEventListener('change', apply);
  window.addEventListener('storage', event => {
    if (event.key === key || event.key === null) {
      choice = modes.includes(event.newValue) ? event.newValue : 'sistema';
      apply();
    }
  });
  apply();
  return { select, value: () => choice };
})();
