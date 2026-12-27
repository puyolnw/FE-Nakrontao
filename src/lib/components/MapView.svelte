<script lang="ts">
	import 'leaflet/dist/leaflet.css';
	import type { Map as LMap, LayerGroup, Marker } from 'leaflet';

	import type { Pin } from '#lib/types.ts';
	import { i18n, t } from '#lib/i18n.svelte.ts';
	import { directionsUrl, haversineKm, trackEvent } from '#lib/util.ts';

	let {
		pins,
		line = false,
		height = '380px',
		focusIndex = null,
		onSelect
	}: {
		pins: Pin[];
		line?: boolean;
		height?: string;
		focusIndex?: number | null;
		onSelect?: (index: number, pin: Pin) => void;
	} = $props();

	let el: HTMLDivElement;
	let map: LMap | null = null;
	let layer: LayerGroup | null = null;
	let L: typeof import('leaflet') | null = null;
	let markers: Marker[] = [];
	let darkTiles = $state(false);
	let expanded = $state(false);

	const labels = $derived(
		i18n.lang === 'zh'
			? { fit: '查看全部', dark: '深色', light: '浅色', expand: '全屏', close: '退出全屏', drive: '驾车导航', walk: '步行导航', detail: '查看详情', near: '附近地点', tip: '点击图钉查看导航' }
			: i18n.lang === 'en'
				? { fit: 'Fit all', dark: 'Dark', light: 'Light', expand: 'Fullscreen', close: 'Exit fullscreen', drive: 'Drive', walk: 'Walk', detail: 'Details', near: 'Also here', tip: 'Tap a pin for directions' }
				: { fit: 'ดูทุกจุด', dark: 'โหมดมืด', light: 'โหมดสว่าง', expand: 'เต็มจอ', close: 'ปิดเต็มจอ', drive: 'นำทางขับรถ', walk: 'เดินเท้า', detail: 'ดูรายละเอียด', near: 'จุดที่อยู่ติดกัน', tip: 'กดที่หมุดเพื่อดูรายละเอียดและนำทาง' }
	);

	function toggleExpand() {
		expanded = !expanded;
		setTimeout(() => map?.invalidateSize(), 60);
	}

	function onKeydown(e: KeyboardEvent) {
		if (e.key === 'Escape' && expanded) toggleExpand();
	}

	const colors = () => {
		const s = getComputedStyle(document.documentElement);
		return { accent: s.getPropertyValue('--accent').trim() || '#b45309' };
	};

	function fitAll() {
		if (!map || !L) return;
		const pts: [number, number][] = pins.map((p) => [p.lat, p.lon]);
		if (pts.length === 1) map.setView(pts[0], 16, { animate: true });
		else if (pts.length > 1) map.fitBounds(L.latLngBounds(pts), { padding: [40, 40], maxZoom: 16, animate: true });
		else map.setView([15.509, 103.3793], 14);
	}

	function buildPopup(p: Pin): HTMLElement {
		const box = document.createElement('div');
		box.className = 'map-pop';

		const title = document.createElement('div');
		title.className = 'map-pop-title';
		title.textContent = p.n ? `${p.n}. ${p.label}` : p.label;
		box.appendChild(title);

		const acts = document.createElement('div');
		acts.className = 'map-pop-acts';

		if (p.kind !== 'me') {
			const drive = document.createElement('a');
			drive.className = 'map-pop-btn primary';
			drive.href = directionsUrl(p.lat, p.lon, 'driving');
			drive.target = '_blank';
			drive.rel = 'noopener noreferrer';
			drive.textContent = labels.drive;
			drive.addEventListener('click', () => trackEvent('map_click', p.label, i18n.lang));
			acts.appendChild(drive);

			const walk = document.createElement('a');
			walk.className = 'map-pop-btn';
			walk.href = directionsUrl(p.lat, p.lon, 'walking');
			walk.target = '_blank';
			walk.rel = 'noopener noreferrer';
			walk.textContent = labels.walk;
			walk.addEventListener('click', () => trackEvent('map_click', p.label, i18n.lang));
			acts.appendChild(walk);
		}

		if (p.href) {
			const detail = document.createElement('a');
			detail.className = 'map-pop-btn';
			detail.href = p.href;
			detail.textContent = labels.detail;
			acts.appendChild(detail);
		}

		box.appendChild(acts);

		// Pins that cover each other at this zoom are listed, so every one stays reachable.
		const at = map?.latLngToContainerPoint([p.lat, p.lon]);
		const covers = (x: Pin) => haversineKm(p.lat, p.lon, x.lat, x.lon) < 0.03 || (!!at && !!map && at.distanceTo(map.latLngToContainerPoint([x.lat, x.lon])) < 34);
		const near = pins.flatMap((x, i) => (x !== p && x.kind !== 'me' && p.kind !== 'me' && covers(x) ? [i] : []));
		if (near.length) {
			const list = document.createElement('div');
			list.className = 'map-pop-near';
			const head = document.createElement('span');
			head.textContent = labels.near;
			list.appendChild(head);
			for (const i of near) {
				const b = document.createElement('button');
				b.type = 'button';
				b.textContent = pins[i].n ? `${pins[i].n}. ${pins[i].label}` : pins[i].label;
				b.addEventListener('click', () => {
					markers[i]?.openPopup();
					onSelect?.(i, pins[i]);
				});
				list.appendChild(b);
			}
			box.appendChild(list);
		}
		return box;
	}

	$effect(() => {
		let disposed = false;
		// A map in a hidden tab has no size, so it can only be fitted to its pins once the tab opens.
		let hidden = !el.offsetWidth;
		const ro = new ResizeObserver(() => {
			map?.invalidateSize();
			if (map && hidden && el.offsetWidth) {
				hidden = false;
				if (focusIndex === null || focusIndex === undefined) fitAll();
				else map.setView(markers[focusIndex].getLatLng(), Math.max(map.getZoom(), 16), { animate: false });
			}
		});
		ro.observe(el);
		import('leaflet').then((mod) => {
			if (disposed) return;
			L = mod;
			map = L.map(el, { scrollWheelZoom: true, attributionControl: true, zoomAnimation: true, fadeAnimation: true });
			L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
				maxZoom: 19,
				attribution: '&copy; OpenStreetMap'
			}).addTo(map);
			map.attributionControl.setPrefix(false);
			layer = L.layerGroup().addTo(map);
			draw();
		});
		return () => {
			disposed = true;
			ro.disconnect();
			map?.remove();
			map = null;
			markers = [];
		};
	});

	$effect(() => {
		pins;
		line;
		draw();
	});

	$effect(() => {
		if (focusIndex === null || focusIndex === undefined || !map) return;
		const m = markers[focusIndex];
		if (m) {
			const ll = m.getLatLng();
			map.setView(ll, Math.max(map.getZoom(), 16), { animate: false }); // an animation would undo the popup's own shift into view
			m.openPopup();
		}
	});

	function draw() {
		if (!map || !L || !layer) return;
		layer.clearLayers();
		markers = [];
		const c = colors();
		const pts: [number, number][] = [];
		pins.forEach((p, idx) => {
			pts.push([p.lat, p.lon]);
			const isMe = p.kind === 'me';
			const numHtml = !isMe && p.n ? `<span class="pin-num">${p.n}</span>` : '';
			const icon = L!.divIcon({
				className: `pin pin-${p.kind ?? 'other'}${p.n ? ' pin-numbered' : ''}`,
				html: isMe ? '<span class="pin-dot"></span>' : `<span class="pin-dot">${numHtml}</span>`,
				iconSize: isMe ? [18, 18] : [34, 42],
				iconAnchor: isMe ? [9, 9] : [17, 40],
				popupAnchor: [0, -34]
			});
			const m = L!.marker([p.lat, p.lon], { icon, keyboard: true, title: p.label, zIndexOffset: p.top ? 1000 : 0 });
			const tip = document.createElement('span');
			tip.textContent = p.n ? `${p.n}. ${p.label}` : p.label;
			m.bindTooltip(tip, { direction: 'top', offset: [0, -36], className: 'pin-tip' });
			m.bindPopup(() => buildPopup(p), { maxWidth: 260, className: 'snt-popup', autoPanPaddingTopLeft: [10, 56] /* below the buttons */ });
			m.on('click', () => onSelect?.(idx, p));
			layer!.addLayer(m);
			markers.push(m);
		});
		if (line && pts.length > 1) {
			layer.addLayer(L.polyline(pts, { color: c.accent, weight: 4, opacity: 0.85, dashArray: '8 8' }));
		}
		fitAll();
	}
</script>

<svelte:window onkeydown={onKeydown} />

<div class="map-wrap" class:dark-tiles={darkTiles} class:expanded style:height={expanded ? '100vh' : height}>
	<div class="map" bind:this={el} role="region" aria-label={t('a11y.map')}></div>
	<div class="map-tools">
		{#if pins.length > 1}
			<button type="button" class="tool-btn" onclick={fitAll}>{labels.fit}</button>
		{/if}
		<button type="button" class="tool-btn" onclick={() => (darkTiles = !darkTiles)}>
			{darkTiles ? labels.light : labels.dark}
		</button>
		<button type="button" class="tool-btn primary" onclick={toggleExpand}>
			{expanded ? labels.close : labels.expand}
		</button>
	</div>
	<div class="map-hint" aria-hidden="true">{labels.tip}</div>
</div>

<style>
	.map-wrap {
		position: relative;
		width: 100%;
		border-radius: var(--radius-l, 14px);
		overflow: hidden;
		border: 1px solid var(--line-strong, rgba(255, 255, 255, 0.2));
		background: #e9e4dc;
	}
	.map {
		width: 100%;
		height: 100%;
		border: 0;
		z-index: 0;
	}
	.map-tools {
		position: absolute;
		top: 10px;
		right: 10px;
		z-index: 400;
		display: flex;
		gap: 6px;
	}
	.tool-btn {
		appearance: none;
		border: 1px solid rgba(28, 25, 23, 0.2);
		background: rgba(255, 255, 255, 0.94);
		color: #1c1917;
		font: 600 12px/1.2 var(--font-body);
		padding: 7px 11px;
		border-radius: 999px;
		cursor: pointer;
		box-shadow: 0 3px 10px rgba(0, 0, 0, 0.16);
	}
	.tool-btn:hover {
		background: #7f1d1d;
		color: #fff;
		border-color: #7f1d1d;
	}
	.tool-btn.primary {
		background: #7f1d1d;
		color: #fff;
		border-color: #7f1d1d;
	}
	.tool-btn.primary:hover {
		background: #991b1b;
	}
	.map-wrap.expanded {
		position: fixed;
		inset: 0;
		width: 100vw;
		height: 100vh !important;
		z-index: 9998;
		border-radius: 0;
		border: 0;
	}
	/* On a narrow map the open popup reaches under the tools; they come back when it closes. */
	@media (max-width: 759px) {
		.map-wrap:has(:global(.leaflet-popup)) .map-tools {
			visibility: hidden;
		}
	}
	.map-hint {
		position: absolute;
		left: 10px;
		bottom: 10px;
		z-index: 400;
		background: rgba(28, 25, 23, 0.82);
		color: #fef3c7;
		font: 500 11.5px/1.2 var(--font-body);
		padding: 5px 10px;
		border-radius: 999px;
		pointer-events: none;
	}
	.map-wrap.dark-tiles :global(.leaflet-tile-pane) {
		filter: invert(1) hue-rotate(180deg) brightness(0.84) contrast(0.95) sepia(0.2) saturate(0.85);
	}
	:global(.pin) {
		background: none;
		border: 0;
	}
	:global(.pin .pin-dot) {
		position: relative;
		display: grid;
		place-items: center;
		width: 34px;
		height: 34px;
		border-radius: 50% 50% 50% 0;
		transform: rotate(-45deg);
		background: linear-gradient(135deg, #b91c1c, #7f1d1d);
		box-shadow: 0 4px 12px rgba(0, 0, 0, 0.35), 0 0 0 2px #fff;
	}
	:global(.pin .pin-num) {
		transform: rotate(45deg);
		color: #fff;
		font: 700 14px/1 var(--font-body);
	}
	:global(.pin:not(.pin-numbered) .pin-dot::after) {
		content: '';
		position: absolute;
		inset: 10px;
		border-radius: 50%;
		background: #fde68a;
	}
	:global(.pin-me .pin-dot) {
		width: 18px;
		height: 18px;
		border-radius: 50%;
		transform: none;
		background: #16a34a;
		box-shadow: 0 0 0 4px rgba(22, 163, 74, 0.3), 0 0 0 2px #fff;
	}
	:global(.pin-me .pin-dot::after) {
		display: none;
	}
	:global(.leaflet-control-zoom a) {
		background: rgba(255, 255, 255, 0.96) !important;
		color: #1c1917 !important;
		border-color: rgba(28, 25, 23, 0.14) !important;
	}
	:global(.leaflet-control-zoom) {
		border: 1px solid rgba(28, 25, 23, 0.18) !important;
		border-radius: 12px !important;
		overflow: hidden;
		box-shadow: 0 3px 10px rgba(0, 0, 0, 0.14) !important;
	}
	:global(.leaflet-tooltip.pin-tip) {
		background: rgba(28, 25, 23, 0.94);
		color: #fef3c7;
		border: 1px solid rgba(245, 158, 11, 0.5);
		border-radius: 8px;
		font: 600 12.5px var(--font-body);
		padding: 4px 8px;
		box-shadow: 0 4px 12px rgba(0, 0, 0, 0.3);
	}
	:global(.snt-popup .leaflet-popup-content-wrapper) {
		border-radius: 12px;
		padding: 2px;
		box-shadow: 0 10px 28px rgba(0, 0, 0, 0.24);
	}
	:global(.map-pop) {
		display: grid;
		gap: 8px;
		min-width: 185px;
		font-family: var(--font-body);
	}
	:global(.map-pop-title) {
		font-weight: 700;
		font-size: 14px;
		line-height: 1.35;
		color: #1c1917;
	}
	:global(.map-pop-acts) {
		display: flex;
		flex-wrap: wrap;
		gap: 6px;
	}
	:global(.map-pop-near) {
		display: grid;
		gap: 2px;
		max-height: 132px;
		overflow-y: auto;
		border-top: 1px solid #e7e5e4;
		padding-top: 6px;
		font-size: 12px;
		color: #57534e;
	}
	:global(.map-pop-near button) {
		appearance: none;
		border: 0;
		background: none;
		padding: 5px 0;
		text-align: left;
		font: 600 13px/1.3 var(--font-body);
		color: #7f1d1d;
		cursor: pointer;
	}
	:global(.map-pop-near button:hover) {
		text-decoration: underline;
	}
	:global(.map-pop-btn) {
		display: inline-flex;
		align-items: center;
		justify-content: center;
		text-decoration: none !important;
		font: 600 12px/1.2 var(--font-body);
		padding: 6px 10px;
		border-radius: 8px;
		background: #f5f5f4;
		color: #1c1917 !important;
		border: 1px solid #d6d3d1;
	}
	:global(.map-pop-btn.primary) {
		background: #7f1d1d;
		color: #fff !important;
		border-color: #7f1d1d;
	}
	:global(.map-pop-btn:hover) {
		opacity: 0.9;
	}
	:global(.leaflet-bottom.leaflet-right .leaflet-control-attribution) {
		margin: 0 8px 8px 0 !important;
		border-radius: 6px;
		padding: 1px 6px;
		background: rgba(255, 255, 255, 0.85) !important;
		color: #44403c !important;
	}
</style>
