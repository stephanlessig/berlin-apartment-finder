// Shows notifications. It stores nothing and does not touch the pages.
addEventListener('install', () => skipWaiting());
addEventListener('push', e => {
  let m = {}; try { m = e.data.json(); } catch { /* shown without details */ }
  e.waitUntil(Promise.all([
    registration.showNotification(m.title || 'Berlin Apartment Finder', { body: m.body || '', icon: 'icon-180.png', tag: m.tag, data: String(m.url || '#'), actions: m.apply ? [{ action: 'apply', title: String(m.apply) }] : [] }),
    navigator.setAppBadge?.().catch(() => {}),
  ]));
});
addEventListener('notificationclick', e => {
  e.notification.close();
  const hash = /^#[\w-]*$/.test(e.notification.data) ? e.notification.data.replace(/^#flat-/, e.action === 'apply' ? '#apply-' : '#flat-') : '#';
  e.waitUntil((async () => {
    const open = (await clients.matchAll({ type: 'window', includeUncontrolled: true }))[0];
    if (open) { try { await open.focus(); open.postMessage({ go: hash }); return; } catch { /* open a new one instead */ } }
    await clients.openWindow(registration.scope + hash);
  })());
});
