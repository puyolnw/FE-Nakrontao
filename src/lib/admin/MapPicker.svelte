<script lang="ts">
	// Click or drag to set coordinates, so editors never have to type latitude and longitude.
	import 'leaflet/dist/leaflet.css';
	import GeoFinder from './GeoFinder.svelte';
	import type { Map as LMap, CircleMarker } from 'leaflet';

	let { lat = $bindable(), lon = $bindable() }: { lat: unknown; lon: unknown } = $props();

	let el: HTMLDivElement;
	let L = $state.raw<typeof import('leaflet') | null>(null);
	let map: LMap | null = null;
	let pin: CircleMarker | null = null;
	const has = $derived(typeof lat === 'number' && typeof lon === 'number' && Math.abs(lat) <= 90 && Math.abs(lon) <= 180);

	$effect(() => {
		let gone = false;
		import('leaflet').then((mod) => {
			if (gone) return;
			// One finger scrolls the page on a phone; two fingers or the +/- buttons move the map.
			map = mod.map(el, { dragging: !mod.Browser.mobile }).setView([15.509, 103.3793], 14);
			mod.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, attribution: '&copy; OpenStreetMap' }).addTo(map);
			map.on('click', (e) => {
				lat = Number(e.latlng.lat.toFixed(6));
				lon = Number(e.latlng.lng.toFixed(6));
			});
			L = mod;
		});
		return () => {
			gone = true;
			map?.remove();
			map = null;
		};
	});

	$effect(() => {
		if (!L || !map) return;
		pin?.remove();
		pin = null;
		if (!has) return;
		const at: [number, number] = [lat as number, lon as number];
		pin = L.circleMarker(at, { radius: 10, color: '#fff', weight: 3, fillColor: '#9b1c1c', fillOpacity: 1 }).addTo(map);
		if (!map.getBounds().contains(at)) map.setView(at, 16);
	});
</script>

<div class="wrap">
	<GeoFinder
		{lat}
		{lon}
		onpick={(la, lo) => {
			lat = la;
			lon = lo;
			map?.setView([la, lo], 17);
		}}
	/>
	<span class="hint">{has ? 'กดบนแผนที่เพื่อย้ายหมุด' : 'ยังไม่ได้ปักหมุด กดบนแผนที่ตรงจุดที่ตั้ง'}<span class="touch"> · ใช้สองนิ้วเลื่อนแผนที่</span></span>
	<div class="map" bind:this={el} role="application" aria-label="แผนที่สำหรับปักหมุด"></div>
</div>

<style>
	.wrap {
		display: grid;
		gap: var(--space-1);
	}
	.hint {
		font-size: var(--text-small);
		font-weight: 600;
	}
	.touch {
		display: none;
	}
	@media (pointer: coarse) {
		.touch {
			display: inline;
		}
		.map :global(.leaflet-bar a) {
			width: 44px;
			height: 44px;
			line-height: 44px;
		}
	}
	.map {
		height: 320px;
		border: 1px solid #d1d5db;
		border-radius: 10px;
		z-index: 0;
	}
</style>
