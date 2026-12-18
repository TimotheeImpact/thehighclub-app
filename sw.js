// Service worker : l'appli s'ouvre même sans réseau (les données restent en ligne).
const VERSION = "thc-beta-2";
const FICHIERS = ["./", "index.html", "style.css", "config.js", "data.js", "parcours.js", "app.js", "assets/logo.png", "assets/icon-192.png", "parcours/index.json", "parcours/promotion-immobiliere.json", "assets/embleme.png", "confidentialite.html"];
self.addEventListener("install", (e) => { e.waitUntil(caches.open(VERSION).then((c) => c.addAll(FICHIERS)).then(() => self.skipWaiting())); });
self.addEventListener("activate", (e) => { e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== VERSION).map((k) => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener("fetch", (e) => {
  const u = new URL(e.request.url);
  if (e.request.method !== "GET" || u.origin !== location.origin) return; // Supabase et polices : réseau direct
  // Réseau d'abord (contenu toujours à jour), copie locale si hors ligne
  e.respondWith(fetch(e.request).then((r) => { const c = r.clone(); caches.open(VERSION).then((x) => x.put(e.request, c)); return r; }).catch(() => caches.match(e.request)));
});
