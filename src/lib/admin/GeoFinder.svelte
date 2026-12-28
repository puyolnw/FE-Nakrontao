<script lang="ts">
	// One box for a Google Maps link, a "lat, lon" pair or a place name; a pasted link is read at once.
	import { api, ApiError } from '#lib/api.ts';

	type Item = { name: string; detail: string; lat: number; lon: number; source: 'link' | 'coords' | 'site' | 'osm'; approx: boolean };
	let { onpick, lat, lon }: { onpick: (lat: number, lon: number) => void; lat?: unknown; lon?: unknown } = $props();

	const uid = $props.id();
	let q = $state('');
	let busy = $state(false);
	let err = $state('');
	let done = $state('');
	let approx = $state(false);
	let searched = $state('');
	let items = $state.raw<Item[]>([]);
	let turn = 0;
	let picked = $state.raw<[number, number] | null>(null);
	const same = $derived(picked !== null && picked[0] === lat && picked[1] === lon); // the pin has not been moved since
	// Moved by hand: the old search no longer belongs here.
	$effect(() => {
		if (picked && !same) {
			picked = null;
			q = searched = '';
			items = [];
		}
	});
	const abroad = $derived(typeof lat === 'number' && typeof lon === 'number' && (lat < 5.5 || lat > 20.6 || lon < 97.2 || lon > 105.8));
	const short = (s: string) => (s.length > 60 ? `${s.slice(0, 60)}…` : s);

	const isLink = (s: string) => /:\/\/|maps\.app\.goo\.gl|goo\.gl\/maps|google\.(com|co\.th)/i.test(s);

	function pick(it: Item) {
		const lat = Number(it.lat.toFixed(6));
		const lon = Number(it.lon.toFixed(6));
		onpick(lat, lon);
		picked = [lat, lon];
		items = [];
		approx = it.approx;
		done = `${it.name ? `${it.name} · ` : ''}${lat}, ${lon}`;
	}

	async function find() {
		const text = q.trim();
		if (!text) return;
		const mine = ++turn;
		busy = true;
		err = done = searched = '';
		items = [];
		try {
			const res = await api.post<{ items: Item[] }>('/api/v1/admin/geo', { q: text });
			if (mine !== turn) return;
			if (res.items.length === 1 && (res.items[0].source === 'link' || res.items[0].source === 'coords')) pick(res.items[0]);
			else {
				items = res.items;
				searched = isLink(text) ? '' : text;
				if (!items.length) err = isLink(text) ? 'ลิงก์นี้ไม่มีพิกัด เปิดใน Google Maps กดที่สถานที่ แล้วกด “แชร์” เพื่อคัดลอกลิงก์ใหม่' : `ไม่พบ “${short(text)}” กดค้นใน Google Maps แล้วคัดลอกลิงก์มาวางในช่องนี้`;
			}
		} catch (e) {
			if (mine !== turn) return;
			err = e instanceof ApiError ? e.message : 'ค้นหาไม่สำเร็จ ลองใหม่อีกครั้ง';
			searched = isLink(text) || (e instanceof ApiError && e.status === 400) ? '' : text;
		} finally {
			if (mine === turn) busy = false;
		}
	}

	function pasted(e: ClipboardEvent) {
		const text = e.clipboardData?.getData('text') ?? '';
		if (!isLink(text)) return;
		e.preventDefault();
		q = text.trim();
		find();
	}
</script>

<div class="geo">
	<label for="{uid}-q">วางลิงก์ Google Maps หรือค้นหาชื่อสถานที่</label>
	<div class="row">
		<input
			id="{uid}-q"
			type="text"
			autocomplete="off"
			placeholder="เช่น https://maps.app.goo.gl/… หรือ พยัคฆภูมิพิสัย"
			bind:value={q}
			onpaste={pasted}
			onkeydown={(e) => {
				if (e.key !== 'Enter' || e.isComposing) return;
				e.preventDefault(); // Enter would save the whole form
				find();
			}}
		/>
		<button type="button" class="btn quiet small" disabled={busy || !q.trim()} onclick={find}>{busy ? 'กำลังค้นหา…' : 'ค้นหา'}</button>
	</div>
	<div role="status">
		{#if done && same}
			<span class="ok small">ใส่พิกัดแล้ว: {done}</span>
			{#if approx}<span class="note">ลิงก์นี้บอกแค่กลางแผนที่ ตรวจว่าหมุดตรงจุดก่อนบันทึก</span>{/if}
		{/if}
		{#if abroad}<span class="note">จุดนี้อยู่นอกประเทศไทย ตรวจพิกัดอีกครั้งก่อนบันทึก</span>{/if}
		{#if err}<span class="error small">{err}</span>{/if}
	</div>
	{#if items.length}
		<ul>
			{#each items as it, i (i)}
				<li>
					<button type="button" onclick={() => pick(it)}><strong>{it.name}</strong><small>{it.detail}</small></button>
				</li>
			{/each}
		</ul>
		{#if items.some((x) => x.source === 'osm')}<small class="credit">ผลค้นหาจาก © OpenStreetMap</small>{/if}
	{/if}
	{#if searched}
		<a class="gmaps" href="https://www.google.com/maps/search/?api=1&query={encodeURIComponent(searched)}" target="_blank" rel="noopener noreferrer">
			{items.length ? 'ไม่เจอที่ต้องการ? ' : ''}ค้น “{short(searched)}” ใน Google Maps ↗
		</a>
	{/if}
</div>

<style>
	.geo {
		display: grid;
		gap: 6px;
		min-width: 0;
	}
	label {
		font-size: var(--text-small);
		font-weight: 600;
	}
	.row {
		display: flex;
		gap: 8px;
	}
	.row input {
		flex: 1;
		min-width: 0;
	}
	.row button {
		flex: none;
	}
	ul {
		list-style: none;
		margin: 0;
		padding: 0;
		border: 1px solid #d1d5db;
		border-radius: 10px;
		overflow: hidden;
		background: #fff;
	}
	li + li {
		border-top: 1px solid #e5e7eb;
	}
	li button {
		display: grid;
		gap: 2px;
		width: 100%;
		min-height: 44px;
		padding: 8px 12px;
		border: 0;
		background: none;
		color: #111827;
		font: inherit;
		text-align: left;
		cursor: pointer;
	}
	li button:hover,
	li button:focus-visible {
		background: #fef2f2;
	}
	small,
	.note {
		color: #4b5563;
		font-size: var(--text-small);
	}
	.note {
		display: block;
		color: #92400e;
	}
	.gmaps {
		justify-self: start;
		padding: 6px 0;
		color: #9b1c1c;
		font-size: var(--text-small);
		font-weight: 600;
		overflow-wrap: anywhere;
	}
</style>
