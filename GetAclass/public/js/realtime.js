(() => {
  const panel = document.querySelector('[data-availability-live]');
  if (!panel || !('WebSocket' in window)) return;

  const status = panel.querySelector('[data-availability-status]');
  let reconnectDelay = 1000;
  let refreshPending = false;
  let refreshing = false;

  async function refresh() {
    refreshPending = true;
    if (refreshing) return;
    refreshing = true;

    while (refreshPending) {
      refreshPending = false;
      try {
        const response = await fetch(location.href, { cache: 'no-store' });
        if (!response.ok) throw new Error('Availability request failed');
        const page = new DOMParser().parseFromString(await response.text(), 'text/html');
        const update = page.querySelector('[data-availability-live]');
        if (!update) throw new Error('Availability results missing');

        const summary = panel.querySelector('[data-availability-summary]');
        const nextSummary = update.querySelector('[data-availability-summary]').textContent;
        if (summary.textContent !== nextSummary) summary.textContent = nextSummary;

        const list = panel.querySelector('[data-availability-list]');
        const nextList = update.querySelector('[data-availability-list]');
        if (list.innerHTML !== nextList.innerHTML) {
          const focusedLink = list.contains(document.activeElement) ? document.activeElement : null;
          list.replaceChildren(...nextList.childNodes);
          if (focusedLink) {
            const stillAvailable = [...list.querySelectorAll('a')].find(link => link.href === focusedLink.href);
            (stillAvailable || document.querySelector('#availability-slot') || panel.querySelector('h2'))?.focus();
          }
        }
        status.textContent = '';
      } catch {
        status.textContent = 'Actualisation impossible. Relancez la recherche pour vérifier les disponibilités.';
      }
    }
    refreshing = false;
  }

  function connect() {
    const protocol = location.protocol === 'https:' ? 'wss:' : 'ws:';
    const connection = new WebSocket(protocol + '//' + location.host + '/ws/availability');
    connection.addEventListener('open', () => {
      reconnectDelay = 1000;
      refresh();
    });
    connection.addEventListener('message', ({ data }) => {
      try {
        if (JSON.parse(data).type === 'availability.changed') refresh();
      } catch { /* Ignore invalid messages. */ }
    });
    connection.addEventListener('close', () => {
      status.textContent = 'Actualisation automatique interrompue. Reconnexion en cours.';
      window.setTimeout(connect, reconnectDelay);
      reconnectDelay = Math.min(reconnectDelay * 2, 15000);
    });
  }

  connect();
})();
