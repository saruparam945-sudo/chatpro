/* Handle notification taps before Firebase Messaging installs its own click handler. */
self.addEventListener('notificationclick', event => {
  event.notification.close();
  event.waitUntil((async () => {
    const target = new URL('/chatpro/', self.location.origin).href;
    const windows = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    for (const client of windows) {
      if (client.url.startsWith(self.location.origin + '/chatpro/')) {
        await client.focus();
        if ('navigate' in client) await client.navigate(target);
        return;
      }
    }
    await self.clients.openWindow(target);
  })());
});

/* Firebase Cloud Messaging background receiver for ChatPro Web Push. */
importScripts('https://www.gstatic.com/firebasejs/10.12.2/firebase-app-compat.js');
importScripts('https://www.gstatic.com/firebasejs/10.12.2/firebase-messaging-compat.js');

firebase.initializeApp({
  apiKey: 'AIzaSyB6ZQGTrXS6Eqp4Za2y993Vnja5FNU_HRA',
  authDomain: 'chatpro-ad693.firebaseapp.com',
  projectId: 'chatpro-ad693',
  storageBucket: 'chatpro-ad693.firebasestorage.app',
  messagingSenderId: '615128115099',
  appId: '1:615128115099:web:a32d012cc8018eb77ba33e',
  measurementId: 'G-V31RJGQMYK'
});

const chatproMessaging = firebase.messaging();
chatproMessaging.onBackgroundMessage(payload => {
  /* Notification payloads are displayed automatically by FCM in the background. */
  if (payload && payload.notification) return;
  const data = payload && payload.data ? payload.data : {};
  const title = data.title || (data.type === 'video_call' ? 'Incoming video call' :
    data.type === 'audio_call' ? 'Incoming audio call' :
    data.type === 'message' ? 'ChatPro • नया मैसेज' : 'ChatPro');
  const options = {
    body: data.body || 'ChatPro पर आपके लिए नया नोटिफिकेशन है।',
    icon: '/chatpro/icon-512-1.png',
    badge: '/chatpro/logo-new.png',
    tag: data.tag || ('chatpro-' + (data.type || 'notice') + '-' + (data.senderUid || Date.now())),
    renotify: true,
    data: { url: '/chatpro/' }
  };
  return self.registration.showNotification(title, options);
});

/* ChatPro service worker — v2026.12.01.1
   Network-first for HTML navigation; offline fallback uses the last successful shell.
   Other requests pass through to the network and are not cached here.
*/
const CACHE_PREFIX = 'chatpro-shell-';
const CACHE_NAME = CACHE_PREFIX + 'v2026.12.01.2';
const APP_SHELL = '/chatpro/index.html';

self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE_NAME);
    try {
      const response = await fetch(APP_SHELL, { cache: 'reload' });
      if (response && response.ok) await cache.put(APP_SHELL, response);
    } catch (_) {}
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter(key => key.startsWith(CACHE_PREFIX) && key !== CACHE_NAME).map(key => caches.delete(key)));
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', event => {
  const request = event.request;
  const url = new URL(request.url);
  if (request.method !== 'GET' || url.origin !== self.location.origin) return;

  // Always try the network first for the app document; use cached HTML only offline.
  if (request.mode === 'navigate' || url.pathname === APP_SHELL || url.pathname === '/chatpro/') {
    event.respondWith((async () => {
      const cache = await caches.open(CACHE_NAME);
      try {
        const fresh = await fetch(request, { cache: 'no-store' });
        if (fresh && fresh.ok) await cache.put(APP_SHELL, fresh.clone());
        return fresh;
      } catch (error) {
        const fallback = await cache.match(APP_SHELL);
        if (fallback) return fallback;
        throw error;
      }
    })());
  }
});
