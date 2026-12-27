<script lang="ts">
	import { onMount } from 'svelte';
	import { flip } from 'svelte/animate';
	import { fade } from 'svelte/transition';
	import { cubicOut } from 'svelte/easing';
	import ArrowDown from '@lucide/svelte/icons/arrow-down';
	import ArrowUp from '@lucide/svelte/icons/arrow-up';
	import Car from '@lucide/svelte/icons/car';
	import Check from '@lucide/svelte/icons/check';
	import Clock from '@lucide/svelte/icons/clock';
	import Footprints from '@lucide/svelte/icons/footprints';
	import LoaderCircle from '@lucide/svelte/icons/loader-circle';
	import LocateFixed from '@lucide/svelte/icons/locate-fixed';
	import MapPin from '@lucide/svelte/icons/map-pin';
	import Navigation from '@lucide/svelte/icons/navigation';
	import Plus from '@lucide/svelte/icons/plus';
	import Share2 from '@lucide/svelte/icons/share-2';
	import SlidersHorizontal from '@lucide/svelte/icons/sliders-horizontal';
	import Sparkles from '@lucide/svelte/icons/sparkles';
	import X from '@lucide/svelte/icons/x';
	import { page } from '$app/state';
	import { replaceState } from '$app/navigation';
	import { photos } from '#lib/photos.ts';
	import PageHead from '#lib/components/PageHead.svelte';
	import Thumb from '#lib/components/Thumb.svelte';
	import MapView from '#lib/components/MapView.svelte';
	import { i18n, reason, t, tx, tr } from '#lib/i18n.svelte.ts';
	import { api, ApiError } from '#lib/api.ts';
	import { resource } from '#lib/resource.svelte.ts';
	import { faultLine } from '#lib/fault.ts';
	import Status from '#lib/components/Status.svelte';
	import { geo, geoNote, locate } from '#lib/geo.svelte.ts';
	import { hoursFit, type Fit } from '#lib/hours.ts';
	import { directionsUrl, haversineKm, multiStopDirectionsUrl, numeral, share, trackEvent } from '#lib/util.ts';
	import type { Pin, Place, PlanResult, PlanStop, Route } from '#lib/types.ts';

	const interestsAll = ['sacred', 'history', 'culture', 'community', 'food', 'stay'] as const;
	const durations = [60, 120, 180, 240, 360, 480];

	const presets = [
		{
			id: 'quick',
			th: 'ไหว้ศาลสายด่วน',
			sub_th: 'ไม่เกิน 2 ชม. · เหมาะกับคนมีเวลาน้อย',
			zh: '快速参拜 · 2小时内',
			sub_zh: '精选核心景点',
			en: 'Quick Shrine',
			sub_en: 'Highlights in up to 2h',
			interests: ['sacred', 'history'],
			minutes: 120,
			mode: 'drive' as const
		},
		{
			id: 'balanced',
			th: 'ศรัทธา & ชุมชน',
			sub_th: 'ไม่เกิน 3 ชม. · ครบทั้งศาลและวิถีชาวบ้าน',
			zh: '信仰与社区 · 3小时内',
			sub_zh: '神祠与社区文化兼顾',
			en: 'Shrine & Village',
			sub_en: 'Recommended, up to 3h',
			interests: ['sacred', 'history', 'community'],
			minutes: 180,
			mode: 'drive' as const
		},
		{
			id: 'full',
			th: 'เที่ยวช้าๆ สบายๆ',
			sub_th: 'ไม่เกิน 6 ชม. · เดินชิล ถ่ายรูป ของฝากครบ',
			zh: '深度慢游 · 6小时内',
			sub_zh: '轻松漫游全村',
			en: 'Slow & Easy',
			sub_en: 'More stops, unhurried, up to 6h',
			interests: ['sacred', 'history', 'culture', 'community', 'food'],
			minutes: 360,
			mode: 'drive' as const
		}
	];

	// State persisted in URL for instant sharing
	const sp = page.url.searchParams;
	const initialInterests = sp.get('i')?.split(',').filter((x) => (interestsAll as readonly string[]).includes(x));
	let interests = $state<string[]>(initialInterests && initialInterests.length ? initialInterests : ['sacred', 'history', 'community']);
	let minutes = $state(Number(sp.get('m')) || 180);
	let mode = $state<'walk' | 'drive'>(sp.get('mode') === 'walk' ? 'walk' : 'drive');
	const START_TIMES = ['07:00', '08:00', '09:00', '10:00', '11:00', '13:00', '14:00', '15:00'];
	let startHour = $state(START_TIMES.find((h) => h === sp.get('t')) ?? '09:00');
	let activePreset = $state<string | null>(sp.get('i') ? null : 'balanced');
	let showCustomize = $state(false);
	let showAddPicker = $state(false);
	let mobileTab = $state<'list' | 'map'>('list');

	let stops = $state<PlanStop[]>([]);
	let loaded = $state(false);
	let busy = $state(false);
	let err = $state('');
	let errCode = $state(500);
	let note = $state('');
	let focusIdx = $state<number | null>(null);
	let justMovedId = $state<number | null>(null);
	let moveTimer: ReturnType<typeof setTimeout> | null = null;

	// Load all published places so users can add any stop manually
	const allPlacesRes = resource<Place[]>(() => '/api/v1/places');
	// Routes curated by staff; ?route=ID opens one directly.
	const routesRes = resource<Route[]>(() => '/api/v1/routes');
	const linkedRoute = Number(sp.get('route')) || null;
	const loadFault = $derived(err || allPlacesRes.error || (linkedRoute && routesRes.error) || null);
	// ?s=16,25,17 is a shared plan with exactly these stops in this order.
	const linkedStops = (sp.get('s') ?? '').split(',').map(Number).filter((n) => Number.isInteger(n) && n > 0).slice(0, 50);
	let activeRoute = $state<number | null>(linkedRoute);
	const curated = $derived((routesRes.data ?? []).find((r) => r.id === activeRoute));
	// Same rule as the planner (recommend.go): a place serves an interest by category or by tag.
	const TAGS: Record<string, string[]> = {
		sacred: ['shrine'],
		history: ['legend', 'heritage', 'archaeology'],
		culture: ['market', 'festival', 'songkran'],
		community: ['market'],
		food: ['market']
	};
	const unserved = (c: string) => !!allPlacesRes.data && !allPlacesRes.data.some((p) => p.category === c || (p.tags ?? []).some((x) => x === c || TAGS[c]?.includes(x)));
	let missing = $state<string[]>([]);
	let noTime = $state<string[]>([]);

	function startMinutes(): number {
		const [hh, mm] = startHour.split(':').map(Number);
		return (Number.isFinite(hh) ? hh : 9) * 60 + (Number.isFinite(mm) ? mm : 0);
	}

	function fmtClock(totalMin: number): string {
		const m = ((totalMin % 1440) + 1440) % 1440;
		return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
	}

	function fmtDuration(m: number): string {
		const h = Math.floor(m / 60);
		const rem = m % 60;
		if (i18n.lang === 'th') return h && rem ? `${h} ชม. ${rem} นาที` : h ? `${h} ชม.` : `${rem} นาที`;
		if (i18n.lang === 'zh') return h && rem ? `${h}小时${rem}分` : h ? `${h}小时` : `${rem}分钟`;
		return h && rem ? `${h}h ${rem}m` : h ? `${h}h` : `${rem}m`;
	}

	// Recompute arrival times, travel legs, and total duration whenever user reorders/adds/removes stops
	const schedule = $derived.by(() => {
		const base = startMinutes();
		// Same estimate as the server (recommend.go), so a plan never shows longer than it was built for.
		const speedKmh = mode === 'walk' ? 4.5 : 35;
		let cursor = base;
		let totalTravel = 0;
		let totalKm = 0;
		const items = stops.map((s, i) => {
			let legMin = 0;
			let legKm = 0;
			if (i > 0) {
				const prev = stops[i - 1].place;
				legKm = haversineKm(prev.lat, prev.lon, s.place.lat, s.place.lon);
				legKm *= 1.3;
				legMin = Math.ceil((legKm / speedKmh) * 60);
				cursor += legMin;
				totalTravel += legMin;
				totalKm += legKm;
			}
			const arrive = cursor;
			cursor += s.place.visit_minutes || 20;
			const fit: Fit = hoursFit(s.place.open_hours?.th, arrive, cursor);
			return { stop: s, arrive, depart: cursor, legMin, legKm, fit };
		});
		return {
			items,
			totalMinutes: Math.max(0, cursor - base),
			totalTravel,
			totalKm,
			endTime: fmtClock(cursor)
		};
	});

	const availableToAdd = $derived.by(() => {
		const used = new Set(stops.map((s) => s.place.id));
		return (allPlacesRes.data ?? []).filter((p) => !used.has(p.id));
	});

	const pins = $derived<Pin[]>(
		stops.map((s, i) => ({
			lat: s.place.lat,
			lon: s.place.lon,
			label: tr(s.place.name),
			n: i + 1,
			kind: 'stop' as const,
			href: `/places/${s.place.id}`
		}))
	);

	const fullMapsUrl = $derived(
		multiStopDirectionsUrl(
			stops.map((s) => ({ lat: s.place.lat, lon: s.place.lon })),
			mode === 'drive' ? 'driving' : 'walking'
		)
	);

	/** The stops exactly as shown: moved, added or removed ones survive a reload and arrive as shared. */
	const stopsPath = () => `/plan?s=${stops.map((s) => s.place.id).join(',')}&mode=${mode}&t=${startHour}`;

	function syncUrl(edited = false) {
		const next = edited && stops.length ? stopsPath() : activeRoute ? `/plan?route=${activeRoute}` : `/plan?i=${interests.join(',')}&m=${minutes}&mode=${mode}`;
		try {
			replaceState(next, page.state);
		} catch {
			history.replaceState(history.state, '', next);
		}
	}

	/** Runs once per press: a failure is shown with a button, never repeated by itself. */
	function tryAgain() {
		const missingData = allPlacesRes.error || (linkedRoute && routesRes.error);
		if (allPlacesRes.error) allPlacesRes.reload();
		if (routesRes.error) routesRes.reload();
		if ((linkedStops.length || linkedRoute) && missingData) err = ''; // the link is opened once its data arrives
		else build();
	}

	async function build(opts: { sync?: boolean; presetId?: string | null } = {}) {
		if (!interests.length) return;
		busy = true;
		err = '';
		activeRoute = null;
		if (opts.presetId !== undefined) activePreset = opts.presetId;
		try {
			const res = await api.post<PlanResult>('/api/v1/plan', {
				interests,
				minutes,
				mode,
				start_lat: geo.lat,
				start_lon: geo.lon
			});
			stops = res.stops ?? [];
			missing = res.missing ?? [];
			noTime = res.no_time ?? [];
			loaded = true;
			focusIdx = null;
			if (opts.sync) {
				syncUrl();
				trackEvent('route_open', `plan:${mode}:${minutes}`, i18n.lang);
			}
		} catch (e) {
			errCode = e instanceof ApiError ? e.status : 500;
			err = faultLine(errCode);
		} finally {
			busy = false;
		}
	}

	function stopsFrom(ids: number[]): PlanStop[] {
		const byId = new Map((allPlacesRes.data ?? []).map((p) => [p.id, p]));
		return [...new Set(ids)]
			.map((id) => byId.get(id))
			.filter((p): p is Place => !!p)
			.map((p) => ({
				place: {
					id: p.id,
					category: p.category,
					name: p.name,
					lat: p.lat,
					lon: p.lon,
					visit_minutes: p.visit_minutes,
					images: p.images,
					open_hours: p.open_hours
				},
				travel_minutes: 0,
				arrive_at_minute: 0,
				reasons: []
			}));
	}

	function openRoute(r: Route) {
		stops = stopsFrom(r.place_ids);
		loaded = true;
		activeRoute = r.id;
		activePreset = null;
		focusIdx = null;
		missing = noTime = [];
		err = '';
	}

	function pickRoute(r: Route) {
		openRoute(r);
		syncUrl();
		trackEvent('route_open', `route:${r.id}`, i18n.lang);
	}

	$effect(() => {
		if (!linkedStops.length || loaded || busy || err || !allPlacesRes.data) return;
		stops = stopsFrom(linkedStops);
		activePreset = null;
		if (stops.length) loaded = true;
		else build();
	});

	// Opened from a route link: show that route, or the default plan if it is no longer published.
	$effect(() => {
		if (!linkedRoute || linkedStops.length || loaded || busy || err || !routesRes.data || !allPlacesRes.data) return;
		const r = routesRes.data.find((x) => x.id === linkedRoute);
		if (r) openRoute(r);
		else build();
	});

	onMount(() => {
		if (!linkedRoute && !linkedStops.length) build({ sync: !!sp.get('i') });
	});

	function applyPreset(p: (typeof presets)[number]) {
		interests = [...p.interests];
		minutes = p.minutes;
		mode = p.mode;
		build({ sync: true, presetId: p.id });
	}

	function moveStop(i: number, dir: -1 | 1) {
		const j = i + dir;
		if (j < 0 || j >= stops.length) return;
		const movedId = stops[i].place.id;
		const next = [...stops];
		[next[i], next[j]] = [next[j], next[i]];
		stops = next;
		syncUrl(true);
		focusIdx = j;
		justMovedId = movedId;
		if (moveTimer) clearTimeout(moveTimer);
		moveTimer = setTimeout(() => (justMovedId = null), 650);
	}

	function removeStop(i: number) {
		stops = stops.filter((_, idx) => idx !== i);
		syncUrl(true);
		if (focusIdx === i) focusIdx = null;
		else if (focusIdx !== null && focusIdx > i) focusIdx -= 1;
	}

	function addStop(p: Place) {
		stops = [
			...stops,
			{
				place: {
					id: p.id,
					category: p.category,
					name: p.name,
					lat: p.lat,
					lon: p.lon,
					visit_minutes: p.visit_minutes,
					images: p.images,
					open_hours: p.open_hours
				},
				travel_minutes: 0,
				arrive_at_minute: 0,
				reasons: []
			}
		];
		syncUrl(true);
		focusIdx = stops.length - 1;
		showAddPicker = false;
	}

	function focusStop(i: number) {
		focusIdx = i;
		if (typeof window !== 'undefined' && window.innerWidth < 960) mobileTab = 'map';
	}

	function shortReasons(list: string[] | undefined): string {
		if (!list?.length) return '';
		const cleaned = [...new Set(list.map((r) => reason(r)).filter((x) => x && !/^[a-z_]+$/i.test(x.trim()) && !/sacred|history|culture|community|food|stay/i.test(x)))];
		return cleaned.slice(0, 2).join(' · ');
	}

	function onPinSelect(i: number) {
		focusIdx = i;
		const el = document.getElementById(`plan-stop-${i}`);
		el?.scrollIntoView({ behavior: 'smooth', block: 'center' });
	}

	async function onShare() {
		const url = stops.length ? location.origin + stopsPath() : location.href;
		note = (await share(url, t('plan.title'))) === 'copied' ? t('common.copied') : '';
		if (note) setTimeout(() => (note = ''), 2400);
	}

	const L = $derived(
		i18n.lang === 'zh'
			? {
					pickTitle: '一键选择推荐行程',
					routesTitle: '社区推荐路线',
					missing: '目前没有以下类别的已发布地点：',
					noTime: '时间不足，未能安排：',
					customBtn: '自定义偏好',
					applyBtn: '重新生成行程',
					startAt: '出发时间',
					stopsUnit: '处景点',
					travelLabel: '交通',
					openMaps: '在 Google 地图打开全程',
					addStop: '添加景点',
					noMore: '已包含所有已发布景点',
					viewDetail: '详情',
					viewDetailShort: '详情',
					navHere: '导航',
					focusPin: '地图',
					remove: '移除',
					up: '上移',
					down: '下移',
					hours: { closed: '到达时不在开放时间内，请调整顺序或出发时间：', sometimes: '仅在特定时间开放：', ask: '出发前请先确认开放时间' },
					tabList: '行程清单',
					tabMap: '查看地图',
					empty: '暂无景点，请点击“添加景点”或选择上方推荐行程'
				}
			: i18n.lang === 'en'
				? {
						pickTitle: 'Pick a quick trip plan',
						routesTitle: 'Routes recommended by the community',
						missing: 'No published places yet for: ',
						noTime: 'Not enough time to include: ',
						customBtn: 'Customize',
						applyBtn: 'Regenerate route',
						startAt: 'Start at',
						stopsUnit: 'stops',
						travelLabel: 'travel',
						openMaps: 'Open full route in Google Maps',
						addStop: 'Add stop',
						noMore: 'All published places are included',
						viewDetail: 'Details',
						viewDetailShort: 'Info',
						navHere: 'Go',
						focusPin: 'Map',
						remove: 'Remove',
						up: 'Move up',
						down: 'Move down',
						hours: { closed: 'Outside opening hours; change the order or start time: ', sometimes: 'Open only at certain times: ', ask: 'Check the opening hours before you go' },
						tabList: 'Itinerary',
						tabMap: 'Map',
						empty: 'No stops yet. Add a stop or choose a quick plan above.'
					}
				: {
						pickTitle: 'เลือกแผนเที่ยวสำเร็จรูปในคลิกเดียว',
						routesTitle: 'เส้นทางแนะนำจากชุมชน',
						missing: 'ยังไม่มีสถานที่ในหมวดนี้: ',
						noTime: 'เวลาไม่พอสำหรับ: ',
						customBtn: 'ปรับแต่งเอง',
						applyBtn: 'สร้างแผนใหม่',
						startAt: 'เวลาเริ่ม',
						stopsUnit: 'จุดแวะ',
						travelLabel: 'เดินทางรวม',
						openMaps: 'เปิดทั้งเส้นทางใน Google Maps',
						addStop: 'เพิ่มจุดแวะ',
						noMore: 'เพิ่มครบทุกสถานที่ที่มีในระบบแล้ว',
						viewDetail: 'รายละเอียด',
						viewDetailShort: 'อ่าน',
						navHere: 'นำทาง',
						focusPin: 'แผนที่',
						remove: 'ลบออก',
						up: 'เลื่อนขึ้น',
						down: 'เลื่อนลง',
						hours: { closed: 'ไปถึงนอกเวลาเปิด ปรับลำดับหรือเวลาเริ่มได้: ', sometimes: 'เปิดเฉพาะบางช่วง: ', ask: 'ตรวจสอบเวลาเปิดก่อนเดินทาง' },
						tabList: 'ลำดับแผนเที่ยว',
						tabMap: 'ดูแผนที่',
						empty: 'ยังไม่มีจุดแวะ กด “เพิ่มจุดแวะ” หรือเลือกแผนสำเร็จรูปด้านบนได้เลยครับ'
					}
	);
</script>

<PageHead n={4} section={t('nav.plan')} title={t('plan.title')} lead={t('lead.plan')} art="market" photo={photos.plan} />

<div class="wrap planner-page">
	<!-- Step 1: Quick-start presets + compact customize drawer toggle -->
	<section class="start-band lux">
		<div class="start-head">
			<div>
				<p class="eyebrow"><Sparkles size={13} /> {L.pickTitle}</p>
			</div>
			<button
				type="button"
				class="btn quiet small"
				aria-expanded={showCustomize}
				onclick={() => (showCustomize = !showCustomize)}
			>
				<SlidersHorizontal size={15} /> {L.customBtn}
			</button>
		</div>

		<div class="preset-grid">
			{#each presets as p (p.id)}
				<button
					type="button"
					class="preset-card"
					class:active={activePreset === p.id}
					disabled={busy}
					onclick={() => applyPreset(p)}
				>
					<span class="p-title">{i18n.lang === 'zh' ? p.zh : i18n.lang === 'en' ? p.en : p.th}</span>
					<span class="p-sub">{i18n.lang === 'zh' ? p.sub_zh : i18n.lang === 'en' ? p.sub_en : p.sub_th}</span>
				</button>
			{/each}
		</div>

		{#if routesRes.data?.length}
			<p class="eyebrow">{L.routesTitle}</p>
			<div class="preset-grid routes">
				{#each routesRes.data as r (r.id)}
					<button type="button" class="preset-card" class:active={activeRoute === r.id} disabled={busy || !allPlacesRes.data} onclick={() => pickRoute(r)}>
						<span class="p-title">{tr(r.name)}</span>
						<span class="p-sub">{allPlacesRes.data ? stopsFrom(r.place_ids).length : r.place_ids.length} {L.stopsUnit}{r.minutes ? ` · ${fmtDuration(r.minutes)}` : ''}</span>
					</button>
				{/each}
			</div>
		{/if}
		{#if curated && tr(curated.description)}<p class="route-desc">{tr(curated.description)}</p>{/if}
		{#if missing.length || noTime.length}
			<p class="route-desc" role="status">
				{#if missing.length}{L.missing}{missing.map((c) => tx(`cat.${c}`)).join(', ')}{/if}
				{#if noTime.length}{L.noTime}{noTime.map((c) => tx(`cat.${c}`)).join(', ')}{/if}
			</p>
		{/if}

		{#if showCustomize}
			<form
				class="custom-panel"
				onsubmit={(e) => {
					e.preventDefault();
					build({ sync: true, presetId: null });
					showCustomize = false;
				}}
			>
				<div class="c-row">
					<div class="c-block">
						<span class="c-label">{t('plan.interests')}</span>
						<div class="chip-wrap">
							{#each interestsAll as c (c)}
								{@const off = unserved(c)}
								{@const active = interests.includes(c) && !off}
								<label class="c-chip" class:active class:off>
									<input type="checkbox" value={c} disabled={off} bind:group={interests} />
									{#if active}<Check size={13} />{/if}
									<span>{tx(`cat.${c}`)}</span>
								</label>
							{/each}
						</div>
					</div>
				</div>

				<div class="c-row multi">
					<div class="c-block">
						<span class="c-label">{t('plan.time')}</span>
						<div class="chip-wrap">
							{#each durations as d (d)}
								<label class="c-chip" class:active={minutes === d}>
									<input type="radio" value={d} bind:group={minutes} />
									<span>{d / 60} {i18n.lang === 'en' && d === 60 ? 'hour' : t('plan.hours')}</span>
								</label>
							{/each}
						</div>
					</div>

					<div class="c-block">
						<span class="c-label">{t('plan.mode')}</span>
						<div class="chip-wrap">
							<label class="c-chip" class:active={mode === 'drive'}>
								<input type="radio" value="drive" bind:group={mode} />
								<Car size={14} /> <span>{t('plan.drive')}</span>
							</label>
							<label class="c-chip" class:active={mode === 'walk'}>
								<input type="radio" value="walk" bind:group={mode} />
								<Footprints size={14} /> <span>{t('plan.walk')}</span>
							</label>
							<button type="button" class="c-chip" class:active={geo.lat !== null} onclick={locate} disabled={geo.busy}>
								<LocateFixed size={14} /> <span>{geo.lat !== null ? 'GPS ✓' : t('place.locate')}</span>
							</button>
						</div>
					</div>

					<div class="c-block end-align">
						<button type="submit" class="btn accent" disabled={busy || !interests.some((c) => !unserved(c))}>
							{#if busy}<LoaderCircle size={16} class="spin" />{/if}
							<span>{L.applyBtn}</span>
						</button>
					</div>
				</div>
			</form>
		{/if}
		{#if geoNote()}<p class="route-desc" role="status">{geoNote()}</p>{/if}
		{#if err && stops.length}<p class="error small" role="alert">{err}</p>{/if}
	</section>

	<!-- Summary Action Bar -->
	<section class="summary-bar lux" aria-live="polite">
		<div class="sum-stats">
			<div class="sum-item">
				<span class="sum-lbl">{L.startAt}</span>
				<select class="time-sel" bind:value={startHour} onchange={() => syncUrl(true)} aria-label={L.startAt}>
					{#each START_TIMES as h (h)}
						<option value={h}>{h}</option>
					{/each}
				</select>
			</div>
			<div class="sum-item">
				<span class="sum-lbl">{t('plan.total')}</span>
				<strong><Clock size={14} /> {fmtDuration(schedule.totalMinutes)} <small>({startHour}–{schedule.endTime})</small></strong>
			</div>
			<div class="sum-item">
				<span class="sum-lbl">{L.stopsUnit}</span>
				<strong><MapPin size={14} /> {stops.length}</strong>
			</div>
			<div class="sum-item">
				<span class="sum-lbl">{L.travelLabel}</span>
				<strong>
					{#if mode === 'drive'}<Car size={14} />{:else}<Footprints size={14} />{/if}
					{schedule.totalTravel} {t('common.minutes')}
					{#if schedule.totalKm > 0}<small>({schedule.totalKm.toFixed(1)} {t('place.km')})</small>{/if}
				</strong>
			</div>
		</div>

		<div class="sum-acts">
			{#if stops.length > 0}
				<a
					class="btn accent"
					href={fullMapsUrl}
					target="_blank"
					rel="noopener noreferrer"
					onclick={() => trackEvent('map_click', `fullroute:${stops.length}`, i18n.lang)}
				>
					<Navigation size={16} /> {L.openMaps}
				</a>
			{/if}
			<button type="button" class="btn quiet" onclick={onShare}>
				<Share2 size={15} /> {t('common.share')}
			</button>
			{#if note}<span class="copied-pill">{note}</span>{/if}
		</div>
	</section>

	<!-- Mobile Switcher: Itinerary <-> Map -->
	<div class="mobile-tabs" role="tablist">
		<button type="button" role="tab" aria-selected={mobileTab === 'list'} class:on={mobileTab === 'list'} onclick={() => (mobileTab = 'list')}>
			{L.tabList} ({stops.length})
		</button>
		<button type="button" role="tab" aria-selected={mobileTab === 'map'} class:on={mobileTab === 'map'} onclick={() => (mobileTab = 'map')}>
			{L.tabMap}
		</button>
	</div>

	<!-- Step 2: Synchronized 2-Pane Workspace (Timeline Left | Sticky Map Right) -->
	<div class="workspace">
		<section class="list-pane" class:mobile-hidden={mobileTab === 'map'}>
			{#if busy && !stops.length}
				<div class="state-box lux">
					<LoaderCircle size={26} class="spin" />
					<p>{{ th: 'กำลังจัดเส้นทางท่องเที่ยว…', zh: '正在规划路线…', en: 'Planning your route…' }[i18n.lang]}</p>
				</div>
			{:else if !stops.length && loadFault}
				<Status loading={false} error={loadFault} code={err ? errCode : allPlacesRes.error ? allPlacesRes.code : routesRes.code} retry={tryAgain} />
			{:else if stops.length === 0}
				<div class="state-box lux"><p>{L.empty}</p></div>
			{:else}
				<ol class="itinerary">
					{#each schedule.items as item, i (item.stop.place.id)}
						{@const s = item.stop}
						<li
							id="plan-stop-{i}"
							class="it-row"
							animate:flip={{ duration: 280, easing: cubicOut }}
							in:fade={{ duration: 180 }}
							out:fade={{ duration: 150 }}
						>
							{#if i > 0}
								<div class="leg-chip" aria-hidden="true">
									{#if mode === 'drive'}<Car size={12} />{:else}<Footprints size={12} />{/if}
									<span>{item.legMin} {t('common.minutes')} · {item.legKm.toFixed(1)} {t('place.km')}</span>
								</div>
							{/if}

							<div class="stop-card lux" class:focused={focusIdx === i} class:moved={justMovedId === s.place.id}>
								<div class="stop-num">{numeral(i + 1, i18n.lang)}</div>

								<button type="button" class="stop-photo" onclick={() => focusStop(i)} aria-label="{L.focusPin}: {tr(s.place.name)}">
									<Thumb src={s.place.images?.[0]} kind={s.place.category} alt={tr(s.place.name)} ratio="4 / 3" />
								</button>

								<div class="stop-body">
									<div class="stop-meta">
										<span class="time-badge">{fmtClock(item.arrive)}–{fmtClock(item.depart)}</span>
										<span class="cat-badge">{tx(`cat.${s.place.category}`)}</span>
										<span class="dur-txt">{s.place.visit_minutes} {t('common.minutes')}</span>
									</div>

									<a class="stop-title" href="/places/{s.place.id}">{tr(s.place.name)}</a>

									{#if item.fit}
										<p class="stop-hours"><Clock size={13} /> {L.hours[item.fit]}{item.fit === 'ask' ? '' : tr(s.place.open_hours)}</p>
									{/if}
									{#if shortReasons(s.reasons)}
										<p class="stop-why">{shortReasons(s.reasons)}</p>
									{/if}
								</div>

								<div class="stop-actions">
									<a
										class="mini-btn primary"
										href={directionsUrl(s.place.lat, s.place.lon, mode === 'drive' ? 'driving' : 'walking')}
										target="_blank"
										rel="noopener noreferrer"
										onclick={() => trackEvent('map_click', tr(s.place.name), i18n.lang)}
									>
										<Navigation size={13} /> {L.navHere}
									</a>
									<button type="button" class="mini-btn" onclick={() => focusStop(i)}>
										<MapPin size={13} /> {L.focusPin}
									</button>
									<a class="mini-btn" href="/places/{s.place.id}">{L.viewDetailShort}</a>
									<span class="act-spacer"></span>
									<div class="move-group">
										<button type="button" class="icon-act" disabled={i === 0} title={L.up} aria-label={L.up} onclick={() => moveStop(i, -1)}><ArrowUp size={14} /></button>
										<button type="button" class="icon-act" disabled={i === stops.length - 1} title={L.down} aria-label={L.down} onclick={() => moveStop(i, 1)}><ArrowDown size={14} /></button>
										<button type="button" class="icon-act del" title={L.remove} aria-label={L.remove} onclick={() => removeStop(i)}><X size={14} /></button>
									</div>
								</div>
							</div>
						</li>
					{/each}
				</ol>
			{/if}

			<!-- Add Extra Stop Control -->
			<div class="add-wrap">
				<button type="button" class="add-toggle" disabled={!availableToAdd.length} title={availableToAdd.length ? undefined : L.noMore} onclick={() => (showAddPicker = !showAddPicker)}>
					<Plus size={16} /> {L.addStop}
				</button>
				{#if showAddPicker}
					<div class="add-panel lux">
						{#if availableToAdd.length === 0}
							<p class="small muted">{L.noMore}</p>
						{:else}
							<div class="add-grid">
								{#each availableToAdd as p (p.id)}
									<button type="button" class="add-item" onclick={() => addStop(p)}>
										<div class="add-thumb"><Thumb src={p.images?.[0]} kind={p.category} alt={tr(p.name)} ratio="1" /></div>
										<div class="add-txt">
											<strong>{tr(p.name)}</strong>
											<small>{tx(`cat.${p.category}`)} · {p.visit_minutes} {t('common.minutes')}</small>
										</div>
										<Plus size={16} />
									</button>
								{/each}
							</div>
						{/if}
					</div>
				{/if}
			</div>
		</section>

		<aside class="map-pane" class:mobile-hidden={mobileTab === 'list'}>
			<div class="map-sticky">
				<MapView {pins} line height="calc(100vh - 150px)" focusIndex={focusIdx} onSelect={onPinSelect} />
			</div>
		</aside>
	</div>
</div>

<style>
	.planner-page {
		padding-top: var(--space-4);
		padding-bottom: var(--space-8);
		display: grid;
		gap: var(--space-4);
	}

	.stop-hours {
		margin: 4px 0 0;
		font-size: var(--text-caption);
		font-weight: 600;
		color: var(--accent-strong);
	}
	.stop-hours :global(svg) {
		display: inline;
		vertical-align: -2px;
	}

	/* Presets Band */
	.start-band {
		padding: var(--space-4);
		border-radius: var(--radius-l);
		display: grid;
		gap: var(--space-3);
	}
	.start-head {
		display: flex;
		justify-content: space-between;
		align-items: center;
		gap: var(--space-3);
		flex-wrap: wrap;
	}
	.start-head .eyebrow {
		margin: 0;
		display: inline-flex;
		align-items: center;
		gap: 6px;
	}
	.preset-grid {
		display: grid;
		grid-template-columns: repeat(3, minmax(0, 1fr));
		gap: 10px;
	}
	.preset-grid.routes {
		grid-template-columns: repeat(auto-fit, minmax(240px, 1fr));
	}
	.route-desc {
		margin: 0;
		font-size: 14px;
		color: var(--fg-muted);
	}
	.preset-card {
		appearance: none;
		text-align: left;
		cursor: pointer;
		padding: 12px 14px;
		border-radius: var(--radius-m, 12px);
		border: 1px solid var(--line-strong);
		background: var(--bg-raised);
		color: var(--fg);
		display: grid;
		gap: 3px;
		transition: border-color 180ms ease, background 180ms ease;
	}
	.preset-card:hover {
		border-color: var(--accent);
	}
	.preset-card.active {
		border-color: var(--accent);
		background: var(--accent-soft);
	}
	.p-title {
		font-weight: 700;
		font-size: 14.5px;
		color: var(--heading-color);
	}
	.p-sub {
		font-size: 12.5px;
		color: var(--fg-muted);
	}

	/* Customize Drawer */
	.custom-panel {
		border-top: 1px solid var(--line);
		padding-top: var(--space-3);
		display: grid;
		gap: var(--space-3);
	}
	.c-row.multi {
		display: flex;
		flex-wrap: wrap;
		align-items: flex-end;
		gap: var(--space-4);
	}
	.c-block {
		display: grid;
		gap: 6px;
	}
	.c-block.end-align {
		margin-left: auto;
	}
	.c-label {
		font-size: 12px;
		font-weight: 700;
		color: var(--fg-muted);
	}
	.chip-wrap {
		display: flex;
		flex-wrap: wrap;
		gap: 6px;
	}
	.c-chip {
		appearance: none;
		display: inline-flex;
		align-items: center;
		gap: 5px;
		padding: 6px 12px;
		border-radius: 999px;
		border: 1px solid var(--line-strong);
		background: var(--bg-sunken);
		color: var(--fg);
		font-size: 13px;
		font-weight: 600;
		cursor: pointer;
	}
	.c-chip.off {
		opacity: 0.45;
		cursor: not-allowed;
	}
	.c-chip input {
		display: none;
	}
	.c-chip.active {
		background: var(--accent);
		border-color: var(--accent);
		color: #1c0b07;
	}

	/* Summary Bar */
	.summary-bar {
		padding: 12px 16px;
		border-radius: var(--radius-l);
		display: flex;
		flex-wrap: wrap;
		justify-content: space-between;
		align-items: center;
		gap: var(--space-3);
	}
	.sum-stats {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 14px 22px;
	}
	.sum-item {
		display: grid;
		gap: 2px;
	}
	.sum-lbl {
		font-size: 11.5px;
		color: var(--fg-muted);
	}
	.sum-item strong {
		display: inline-flex;
		align-items: center;
		gap: 5px;
		font-size: 14.5px;
		color: var(--fg);
	}
	.sum-item small {
		font-weight: 500;
		color: var(--fg-muted);
	}
	.time-sel {
		background: var(--bg-sunken);
		color: var(--fg);
		border: 1px solid var(--line-strong);
		border-radius: 8px;
		padding: 3px 8px;
		font-size: 13.5px;
		font-weight: 700;
	}
	.sum-acts {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 8px;
	}
	.copied-pill {
		font-size: 12px;
		font-weight: 700;
		color: #7ed19a;
	}

	/* Mobile Tab Bar */
	.mobile-tabs {
		display: none;
		grid-template-columns: 1fr 1fr;
		gap: 6px;
		padding: 4px;
		border-radius: 12px;
		background: var(--bg-sunken);
		border: 1px solid var(--line);
	}
	.mobile-tabs button {
		appearance: none;
		border: 0;
		background: transparent;
		color: var(--fg-muted);
		font-weight: 700;
		font-size: 13.5px;
		padding: 9px;
		border-radius: 9px;
		cursor: pointer;
	}
	.mobile-tabs button.on {
		background: var(--btn-bg);
		color: var(--btn-fg);
	}

	/* Split Workspace */
	.workspace {
		display: grid;
		grid-template-columns: minmax(0, 1.05fr) minmax(0, 0.95fr);
		gap: var(--space-4);
		align-items: start;
	}
	.map-sticky {
		position: sticky;
		top: 84px;
		display: grid;
		gap: 8px;
	}

	/* Itinerary Cards */
	.itinerary {
		list-style: none;
		padding: 0;
		margin: 0;
		display: grid;
		gap: 10px;
	}
	.it-row {
		display: grid;
		gap: 6px;
	}
	.leg-chip {
		display: inline-flex;
		align-items: center;
		gap: 5px;
		font-size: 11.5px;
		color: var(--fg-muted);
		padding-left: 18px;
	}
	.stop-card {
		position: relative;
		display: grid;
		grid-template-columns: 92px minmax(0, 1fr);
		grid-template-areas:
			'photo body'
			'actions actions';
		gap: 10px 12px;
		padding: 12px;
		border-radius: var(--radius-l);
		border: 1px solid var(--line);
		transition: border-color 180ms ease;
	}
	.stop-photo {
		grid-area: photo;
	}
	.stop-body {
		grid-area: body;
	}
	.stop-actions {
		grid-area: actions;
		display: flex;
		align-items: center;
		gap: 6px;
		padding-top: 8px;
		border-top: 1px solid color-mix(in srgb, var(--line) 65%, transparent);
	}
	.move-group {
		display: flex;
		align-items: center;
		gap: 5px;
	}
	.stop-card.focused {
		border-color: var(--accent);
		box-shadow: 0 0 0 2px color-mix(in srgb, var(--accent) 30%, transparent);
	}
	.stop-card.moved {
		animation: swapPulse 650ms ease;
	}
	@keyframes swapPulse {
		0% {
			background: color-mix(in srgb, var(--accent) 26%, var(--bg-raised));
			transform: scale(1.015);
			border-color: var(--accent);
		}
		100% {
			background: var(--card-bg, var(--bg-raised));
			transform: scale(1);
		}
	}
	.stop-num {
		position: absolute;
		top: 6px;
		left: 6px;
		z-index: 2;
		width: 24px;
		height: 24px;
		border-radius: 50%;
		display: grid;
		place-items: center;
		background: #7f1d1d;
		color: #fff;
		font-size: 12px;
		font-weight: 700;
		border: 2px solid #fff;
		box-shadow: 0 2px 6px rgba(0, 0, 0, 0.35);
	}
	.stop-photo {
		appearance: none;
		border: 0;
		padding: 0;
		background: transparent;
		border-radius: 10px;
		overflow: hidden;
		cursor: pointer;
		align-self: start;
	}
	.stop-photo :global(.thumb) {
		border: 0;
	}
	.stop-body {
		display: grid;
		gap: 5px;
		min-width: 0;
	}
	.stop-meta {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 6px;
		font-size: 11.5px;
	}
	.time-badge {
		font-weight: 700;
		padding: 2px 7px;
		border-radius: 6px;
		background: var(--accent-soft);
		color: var(--accent-strong);
		font-variant-numeric: tabular-nums;
	}
	.cat-badge {
		padding: 2px 7px;
		border-radius: 999px;
		background: var(--bg-sunken);
		border: 1px solid var(--line);
		color: var(--fg-muted);
	}
	.dur-txt {
		color: var(--fg-muted);
	}
	.stop-title {
		font-family: var(--font-head);
		font-size: 15.5px;
		font-weight: 700;
		color: var(--heading-color);
		text-decoration: none;
		line-height: 1.35;
	}
	.stop-title:hover {
		text-decoration: underline;
	}
	.stop-why {
		margin: 0;
		font-size: 12.5px;
		color: var(--fg-muted);
		line-height: 1.45;
	}
	.stop-actions {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 5px;
		margin-top: 2px;
	}
	.act-spacer {
		flex: 1;
	}
	.mini-btn {
		appearance: none;
		display: inline-flex;
		align-items: center;
		justify-content: center;
		gap: 4px;
		padding: 6px 11px;
		border-radius: 8px;
		border: 1px solid var(--line-strong);
		background: var(--bg-sunken);
		color: var(--fg);
		font-size: 12.5px;
		font-weight: 600;
		text-decoration: none;
		white-space: nowrap;
		cursor: pointer;
	}
	.mini-btn.primary {
		background: #7f1d1d;
		border-color: #7f1d1d;
		color: #fff;
	}
	.mini-btn:hover {
		border-color: var(--accent);
	}
	.icon-act {
		appearance: none;
		width: 26px;
		height: 26px;
		border-radius: 7px;
		border: 1px solid var(--line);
		background: var(--bg-sunken);
		color: var(--fg-muted);
		display: grid;
		place-items: center;
		cursor: pointer;
	}
	.icon-act:disabled {
		opacity: 0.35;
		cursor: not-allowed;
	}
	.icon-act.del:hover {
		border-color: #ef4444;
		color: #ef4444;
	}

	/* Add Stop Picker */
	.add-wrap {
		margin-top: 12px;
		display: grid;
		gap: 10px;
	}
	.add-toggle {
		appearance: none;
		display: inline-flex;
		align-items: center;
		justify-content: center;
		gap: 6px;
		width: 100%;
		padding: 10px 14px;
		border-radius: var(--radius-l);
		border: 1px dashed var(--line-strong);
		background: transparent;
		color: var(--fg);
		font-weight: 600;
		font-size: 13.5px;
		cursor: pointer;
	}
	.add-toggle:disabled,
	.add-toggle:disabled:hover {
		opacity: 0.45;
		cursor: not-allowed;
	}
	.add-toggle:hover {
		border-color: var(--accent);
		color: var(--accent-strong);
	}
	.add-panel {
		padding: 12px;
		border-radius: var(--radius-l);
	}
	.add-grid {
		display: grid;
		gap: 8px;
	}
	.add-item {
		appearance: none;
		display: grid;
		grid-template-columns: 44px minmax(0, 1fr) auto;
		align-items: center;
		gap: 10px;
		width: 100%;
		text-align: left;
		padding: 7px 10px;
		border-radius: 10px;
		border: 1px solid var(--line);
		background: var(--bg-sunken);
		color: var(--fg);
		cursor: pointer;
	}
	.add-item:hover {
		border-color: var(--accent);
	}
	.add-thumb {
		width: 44px;
		border-radius: 8px;
		overflow: hidden;
	}
	.add-thumb :global(.thumb) {
		border: 0;
	}
	.add-txt {
		display: grid;
		gap: 2px;
	}
	.add-txt strong {
		font-size: 13.5px;
	}
	.add-txt small {
		font-size: 12px;
		color: var(--fg-muted);
	}

	.state-box {
		padding: var(--space-6);
		border-radius: var(--radius-l);
		display: grid;
		place-items: center;
		gap: 10px;
		text-align: center;
		color: var(--fg-muted);
	}
	:global(.spin) {
		animation: spin 900ms linear infinite;
	}
	@keyframes spin {
		to { transform: rotate(360deg); }
	}

	@media (max-width: 960px) {
		.planner-page {
			padding-bottom: 150px;
		}
		.preset-grid {
			grid-template-columns: 1fr;
		}
		.mobile-tabs {
			display: grid;
			position: static;
		}
		.mobile-tabs button {
			min-height: 42px;
		}
		.workspace {
			grid-template-columns: 1fr;
		}
		.mobile-hidden {
			display: none !important;
		}
		.map-sticky {
			position: static;
		}
		.stop-card {
			grid-template-columns: 78px minmax(0, 1fr);
			gap: 10px;
			padding: 12px;
		}
		.stop-actions {
			flex-wrap: nowrap;
			gap: 5px;
		}
		.mini-btn {
			min-height: 36px;
			padding: 6px 10px;
			font-size: 12.5px;
		}
		.icon-act {
			width: 34px;
			height: 36px;
			border-radius: 8px;
		}
		.sum-acts {
			width: 100%;
		}
		.sum-acts :global(.btn) {
			flex: 1 1 auto;
			justify-content: center;
			min-height: 42px;
		}
	}
</style>
