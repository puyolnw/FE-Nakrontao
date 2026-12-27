// Minimal offline support. App shell and hashed assets are cached; API responses are never cached
// (content must stay fresh, and admin data must not persist on shared devices).
const CACHE = 'snt-v2';
const SHELL = ['/', '/manifest.webmanifest', '/icon.svg'];

// Last resort when nothing is cached yet.
const offline = () =>
	new Response(
		'<!doctype html><html lang="th"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>เชื่อมต่อไม่ได้</title>' +
			'<body style="margin:0;min-height:100vh;display:grid;place-content:center;gap:12px;padding:24px;text-align:center;background:#660a12;color:#f3e3c0;font:17px/1.7 sans-serif">' +
			'<h1 style="margin:0;color:#e9be62">เชื่อมต่อไม่ได้</h1><p style="margin:0">ตรวจสัญญาณอินเทอร์เน็ตแล้วลองใหม่<br>请检查网络后重试 · Check your connection and try again</p>' +
			'<a href="" style="color:#e9be62">ลองใหม่ · 重试 · Retry</a></body></html>',
		{ status: 503, headers: { 'Content-Type': 'text/html; charset=utf-8' } }
	);

self.addEventListener('install', (e) => {
	e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
	e.waitUntil(
		caches
			.keys()
			.then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
			.then(() => self.clients.claim())
	);
});

self.addEventListener('fetch', (e) => {
	const req = e.request;
	const url = new URL(req.url);
	if (req.method !== 'GET' || url.origin !== location.origin) return;
	if (url.pathname.startsWith('/api/') || url.pathname.startsWith('/admin')) return;

	// Hashed build output never changes: cache first.
	if (url.pathname.startsWith('/_app/immutable/')) {
		e.respondWith(
			caches.match(req).then(
				(hit) =>
					hit ||
					fetch(req).then((res) => {
						const copy = res.clone();
						if (res.ok) caches.open(CACHE).then((c) => c.put(req, copy));
						return res;
					})
			)
		);
		return;
	}

	if (url.pathname !== '/' && SHELL.includes(url.pathname)) {
		e.respondWith(fetch(req).catch(async () => (await caches.match(req)) ?? Response.error()));
		return;
	}

	// Pages: network first, fall back to the cached shell when offline.
	if (req.mode === 'navigate') {
		e.respondWith(
			fetch(req)
				.then((res) => {
					// Every page is the same shell: keep the newest one, so it matches the cached scripts.
					if (res.ok) {
						const copy = res.clone();
						e.waitUntil(caches.open(CACHE).then((c) => c.put('/', copy)));
					}
					return res;
				})
				.catch(async () => (await caches.match('/')) ?? offline())
		);
	}
});
