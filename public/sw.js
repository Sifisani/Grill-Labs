const CACHE_NAME = 'grill-labs-v2-stable';

// Critical external assets we rely on (Tailwind, Fonts, Icons)
const EXTERNAL_ASSETS = [
  'https://cdn.tailwindcss.com',
  'https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.4.0/css/all.min.css',
  'https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@300;400;500;600;700;800&family=Lobster&display=swap'
];

self.addEventListener('install', (event) => {
  // Force this new service worker to become active immediately
  self.skipWaiting();
  
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => {
      // Pre-cache external dependencies so the app looks right offline
      return cache.addAll(EXTERNAL_ASSETS);
    })
  );
});

self.addEventListener('activate', (event) => {
  // Claim clients immediately so the user doesn't have to reload for the SW to take effect
  event.waitUntil(self.clients.claim());
  
  // Clean up old caches to prevent storage bloat
  event.waitUntil(
    caches.keys().then((cacheNames) => {
      return Promise.all(
        cacheNames.map((cacheName) => {
          if (cacheName !== CACHE_NAME) {
            return caches.delete(cacheName);
          }
        })
      );
    })
  );
});

self.addEventListener('fetch', (event) => {
  const url = new URL(event.request.url);

  // 1. IGNORE: Firestore/Google APIs (Let the JS SDK handle its own offline logic)
  if (url.hostname.includes('googleapis.com') || 
      url.hostname.includes('firebase') || 
      url.hostname.includes('firestore')) {
    return;
  }

  // 2. HTML NAVIGATION: Network First (Safety Strategy)
  // We always try to get the fresh page from the server. If offline, fallback to cache.
  // This prevents the "White Screen" caused by old cached HTML files pointing to deleted JS chunks.
  if (event.request.mode === 'navigate') {
    event.respondWith(
      fetch(event.request)
        .catch(() => {
          return caches.match(event.request);
        })
    );
    return;
  }

  // 3. ASSETS (Images, JS, CSS): Stale-While-Revalidate
  // Serve cached version immediately (fast), but update cache in background.
  event.respondWith(
    caches.match(event.request).then((cachedResponse) => {
      const fetchPromise = fetch(event.request).then((networkResponse) => {
        // Cache valid responses
        if (networkResponse && networkResponse.status === 200 && networkResponse.type === 'basic') {
          const responseToCache = networkResponse.clone();
          caches.open(CACHE_NAME).then((cache) => {
            cache.put(event.request, responseToCache);
          });
        }
        return networkResponse;
      }).catch(() => {
        // Network failed, nothing to do (we already returned cache if available)
      });

      return cachedResponse || fetchPromise;
    })
  );
});