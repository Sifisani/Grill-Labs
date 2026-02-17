// PWA Disabled - Cache Clearing Mode
self.addEventListener('install', (e) => {
  self.skipWaiting();
});

self.addEventListener('activate', (e) => {
  // Claim clients immediately to take control
  self.clients.claim();
});

self.addEventListener('fetch', (e) => {
  // Pass through all requests to network (disable cache)
  return;
});