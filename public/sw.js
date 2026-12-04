// Mini EMR service worker.
// Rule: health data is NEVER cached. Pages and API calls always go to the network;
// only content-hashed build assets and icons are cached. Offline navigations get /offline.
const VERSION = "v4.4.0"
const STATIC = `static-${VERSION}`
const PRECACHE = ["/offline", "/icons/icon-192.png", "/icons/icon-512.png"]

self.addEventListener("install", (event) => {
  event.waitUntil(caches.open(STATIC).then((c) => c.addAll(PRECACHE)).then(() => self.skipWaiting()))
})

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== STATIC).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  )
})

self.addEventListener("fetch", (event) => {
  const req = event.request
  if (req.method !== "GET") return
  const url = new URL(req.url)
  if (url.origin !== self.location.origin) return

  if (req.mode === "navigate") {
    event.respondWith(fetch(req).catch(() => caches.match("/offline")))
    return
  }

  // Immutable, content-hashed assets: cache-first.
  if (url.pathname.startsWith("/_next/static/") || url.pathname.startsWith("/icons/")) {
    event.respondWith(
      caches.match(req).then((hit) => hit || fetch(req).then((res) => {
        if (res.ok) {
          const copy = res.clone()
          caches.open(STATIC).then((c) => c.put(req, copy))
        }
        return res
      })),
    )
  }
  // Everything else (API, RSC payloads, pages) falls through to the network untouched.
})

// Push: payloads are generic (no PHI); tapping opens the linked page in an existing window if possible.
self.addEventListener("push", (event) => {
  let data = { title: "Mini EMR", body: "You have an update.", url: "/" }
  try { data = { ...data, ...event.data.json() } } catch {}
  event.waitUntil(
    self.registration.showNotification(data.title, {
      body: data.body,
      icon: "/icons/icon-192.png",
      badge: "/icons/icon-192.png",
      tag: data.tag,
      data: { url: data.url },
    }),
  )
})

self.addEventListener("notificationclick", (event) => {
  event.notification.close()
  const url = new URL(event.notification.data?.url || "/", self.location.origin).href
  event.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((wins) => {
      const win = wins.find((w) => w.url.startsWith(self.location.origin))
      return win ? win.navigate(url).then((w) => w && w.focus()) : self.clients.openWindow(url)
    }),
  )
})
