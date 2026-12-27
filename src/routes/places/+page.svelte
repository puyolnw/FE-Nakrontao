<script lang="ts">
	import PlaceCard from '#lib/components/PlaceCard.svelte';
	import Search from '@lucide/svelte/icons/search';
	import LocateFixed from '@lucide/svelte/icons/locate-fixed';
	import { photos } from '#lib/photos.ts';
	import PageHead from '#lib/components/PageHead.svelte';
	import Thumb from '#lib/components/Thumb.svelte';
	import { i18n, t, tx, tr } from '#lib/i18n.svelte.ts';
	import { resource } from '#lib/resource.svelte.ts';
	import { geo, geoNote, locate } from '#lib/geo.svelte.ts';
	import { haversineKm, liveSearch } from '#lib/util.ts';
	import { openNow } from '#lib/hours.ts';
	import { qs } from '#lib/api.ts';
	import Status from '#lib/components/Status.svelte';
	import MapView from '#lib/components/MapView.svelte';
	import type { Pin, Place } from '#lib/types.ts';

	const cats = ['sacred', 'history', 'culture', 'community', 'food', 'stay'] as const;
	let category = $state('');
	let q = $state('');
	let applied = $state('');
	$effect(() => liveSearch(q, (v) => (applied = v)));
	const list = resource<Place[]>(() => `/api/v1/places${qs({ category, q: applied })}`);

	const w = $derived(
		{
			th: { open: 'เปิดอยู่ตอนนี้', far: 'ระยะทาง', any: 'ทุกระยะ', shrine: 'จากศาลหลัก', you: 'จากตำแหน่งของคุณ', none: 'ไม่พบสถานที่ตามตัวกรองนี้', clear: 'ล้างตัวกรอง', km: 'กม.' },
			zh: { open: '正在开放', far: '距离', any: '不限距离', shrine: '（距主祠）', you: '（距您的位置）', none: '没有符合筛选条件的地点', clear: '清除筛选', km: '公里' },
			en: { open: 'Open now', far: 'Distance', any: 'Any distance', shrine: 'from the main shrine', you: 'from you', none: 'No place matches these filters', clear: 'Clear filters', km: 'km' }
		}[i18n.lang]
	);
	// Filters that would leave nothing stay visible but cannot be pressed.
	const every = resource<Place[]>(() => '/api/v1/places');
	const none = (test: (p: Place) => boolean) => !!every.data && !every.data.some(test);
	let onlyOpen = $state(false);
	let within = $state(0);
	// Without a location, distance is measured from the main shrine, where every visit starts.
	const MAIN = { lat: 15.509307, lon: 103.382864 };
	const from = $derived(geo.lat !== null && geo.lon !== null ? { lat: geo.lat, lon: geo.lon } : MAIN);
	const clear = () => {
		q = applied = category = '';
		onlyOpen = false;
		within = 0;
	};

	const rows = $derived.by(() => {
		const data = (list.data ?? []).filter((p) => (!onlyOpen || openNow(p.open_hours?.th)) && (!within || haversineKm(from.lat, from.lon, p.lat, p.lon) <= within)).map((p) => ({
			p,
			km: geo.lat !== null && geo.lon !== null ? haversineKm(geo.lat, geo.lon, p.lat, p.lon) : null
		}));
		return geo.lat !== null ? data.sort((a, b) => a.km! - b.km!) : data;
	});
	const pins = $derived<Pin[]>([
		...rows.map(({ p }) => ({ lat: p.lat, lon: p.lon, label: tr(p.name), href: `/places/${p.id}`, kind: p.category === 'sacred' ? ('sacred' as const) : ('other' as const), top: haversineKm(MAIN.lat, MAIN.lon, p.lat, p.lon) < 0.03 })),
		...(geo.lat !== null ? [{ lat: geo.lat, lon: geo.lon!, label: t('place.myLocation'), kind: 'me' as const }] : [])
	]);
</script>

<PageHead n={3} section={t('nav.places')} title={t('nav.places')} lead={t('lead.places')} art="moat" photo={photos.places} />
<div class="wrap page">

	<form class="filters lux" onsubmit={(e) => (e.preventDefault(), (applied = q.trim()))}>
		<div class="top">
			<label class="searchbox">
				<Search size={20} />
				<span class="visually-hidden">{t('common.search')}</span>
				<input type="search" bind:value={q} maxlength="100" placeholder={t('common.search')} onchange={() => (applied = q.trim())} />
			</label>
			<button class="icon-btn" class:on={geo.lat !== null} type="button" onclick={locate} disabled={geo.busy} aria-label={t('place.locate')} title={t('place.locate')}><LocateFixed size={22} /></button>
		</div>
		{#if geoNote()}<p class="count" role="status">{geoNote()}</p>{/if}
		<div class="chip-row" role="group" aria-label={t('common.all')}>
			<button type="button" class="chip" aria-pressed={category === ''} onclick={() => (category = '')}>{t('common.all')}</button>
			{#each cats as c (c)}
				<button type="button" class="chip" aria-pressed={category === c} disabled={none((p) => p.category === c)} onclick={() => (category = c)}>{tx(`cat.${c}`)}</button>
			{/each}
		</div>
		<div class="chip-row more">
			<button type="button" class="chip" aria-pressed={onlyOpen} disabled={!onlyOpen && none((p) => !!openNow(p.open_hours?.th))} onclick={() => (onlyOpen = !onlyOpen)}>{w.open}</button>
			<label>
				<span class="visually-hidden">{w.far}</span>
				<select bind:value={within}>
					<option value={0}>{w.any}</option>
					{#each [0.5, 1, 2, 5] as km (km)}<option value={km} disabled={none((p) => haversineKm(from.lat, from.lon, p.lat, p.lon) <= km)}>≤ {km} {w.km} {geo.lat !== null ? w.you : w.shrine}</option>{/each}
				</select>
			</label>
			{#if q || applied || category || onlyOpen || within}<button type="button" class="chip" onclick={clear}>{w.clear}</button>{/if}
		</div>
		{#if list.data}<p class="count muted">{rows.length} {i18n.lang === 'en' && rows.length === 1 ? 'Place' : t('nav.places')}{#if geo.lat !== null} · {t('place.nearby')}{/if}</p>{/if}
	</form>

	<div class="mapbox"><MapView {pins} height="clamp(220px, 38vh, 420px)" /></div>
	<Status loading={list.loading} error={list.error} code={list.code} retry={list.reload} />
	{#if list.data && !rows.length}
		<div class="none lux" role="status">
			<p>{w.none}</p>
			<button type="button" class="btn quiet" onclick={clear}>{w.clear}</button>
		</div>
	{/if}
	<div class="grid">
		{#each rows as { p, km } (p.id)}<PlaceCard {p} {km} />{/each}
	</div>
</div>

<style>
	.more {
		flex-wrap: wrap;
		mask-image: none;
		align-items: center;
	}
	.more select {
		width: auto;
		min-height: 44px;
	}
	.none {
		display: grid;
		justify-items: center;
		gap: var(--space-3);
		padding: var(--space-6);
		text-align: center;
	}
	.filters {
		display: grid;
		gap: var(--space-3);
		padding: var(--space-4);
		margin: var(--space-5) 0;
	}
	.top {
		display: flex;
		gap: var(--space-2);
	}
	.top .searchbox {
		flex: 1;
	}
	.count {
		margin: 0;
		font-size: var(--text-small);
	}
	.mapbox {
		border-radius: var(--radius-l);
		overflow: hidden;
		margin-bottom: var(--space-6);
		box-shadow: var(--shadow-1);
	}
	@media (min-width: 700px) and (max-width: 1099px) {
		.mapbox :global(.map) {
			height: 340px !important;
		}
	}
</style>
