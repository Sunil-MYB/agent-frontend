self.addEventListener('install', event => {
  event.waitUntil(self.skipWaiting());
});

self.addEventListener('activate', event => {
  event.waitUntil(self.clients.claim());
});

self.addEventListener('fetch', event => {
  if (event.request.method !== 'GET') return;
  event.respondWith(fetch(event.request));
});

self.addEventListener('push', event => {
  let payload = {};
  try {
    payload = event.data ? event.data.json() : {};
  } catch {
    payload = { title: 'Incoming MetaMate Call', body: event.data ? event.data.text() : '' };
  }

  const title = payload.title || 'Incoming MetaMate Call';
  const invitationId = payload.invitation_id || '';
  const url = payload.url || (invitationId ? `/support/dashboard?incoming=${encodeURIComponent(invitationId)}` : '/support/dashboard');

  event.waitUntil(
    self.registration.showNotification(title, {
      body: payload.body || 'MetaMate AI is requesting support assistance.',
      icon: '/icon-192.png',
      badge: '/icon-192.png',
      tag: payload.tag || (invitationId ? `metamate-call-${invitationId}` : 'metamate-call'),
      renotify: true,
      requireInteraction: true,
      vibrate: [250, 150, 250, 150, 400],
      data: { url, invitation_id: invitationId, room_name: payload.room_name || '' },
      actions: [{ action: 'open', title: 'View incoming call' }],
    }),
  );
});

self.addEventListener('notificationclick', event => {
  event.notification.close();
  const data = event.notification.data || {};
  const targetUrl = data.url || '/support/dashboard';

  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(async clientList => {
      for (const client of clientList) {
        if ('focus' in client) {
          await client.focus();
          client.postMessage({
            type: 'INCOMING_CALL_OPEN',
            invitation_id: data.invitation_id || '',
            url: targetUrl,
          });
          return;
        }
      }
      if (self.clients.openWindow) {
        return self.clients.openWindow(targetUrl);
      }
    }),
  );
});
