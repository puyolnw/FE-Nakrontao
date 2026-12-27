<script lang="ts">
	import CalendarPlus from '@lucide/svelte/icons/calendar-plus';
	import ChevronLeft from '@lucide/svelte/icons/chevron-left';
	import ChevronRight from '@lucide/svelte/icons/chevron-right';
	import MapPin from '@lucide/svelte/icons/map-pin';
	import X from '@lucide/svelte/icons/x';
	import { tick } from 'svelte';
	import { page } from '$app/state';
	import { photos } from '#lib/photos.ts';
	import PageHead from '#lib/components/PageHead.svelte';
	import Status from '#lib/components/Status.svelte';
	import RichProse from '#lib/components/RichProse.svelte';
	import Lightbox, { type LightboxItem } from '#lib/components/Lightbox.svelte';
	import { i18n, t, tr } from '#lib/i18n.svelte.ts';
	import { resource } from '#lib/resource.svelte.ts';
	import { downloadIcs, pickLang, publicSource, safeUrl } from '#lib/util.ts';
	import { daysUntil, eventClock, eventDays, thaiDay } from '#lib/event-date.ts';
	import { chineseLunar } from '#lib/chinese-lunar.ts';
	import { qs } from '#lib/api.ts';
	import type { EventItem, I18n, Place } from '#lib/types.ts';

	const L = (v: I18n) => tr(v);
	const now = Date.now();
	const today = thaiDay(now);

	// Months are plain numbers (year * 12 + month) and days plain YYYY-MM-DD strings, both in Thai time.
	const monthOf = (day: string) => Number(day.slice(0, 4)) * 12 + Number(day.slice(5, 7)) - 1;
	const dayIn = (m: number, d: number) => new Date(Date.UTC(Math.floor(m / 12), m % 12, d)).toISOString().slice(0, 10);
	const thisMonth = monthOf(today);

	// One year back is enough for visitors who page to earlier months.
	const events = resource<EventItem[]>(() => `/api/v1/events${qs({ from: dayIn(thisMonth - 12, 1) })}`);
	const places = resource<Place[]>(() => '/api/v1/places');
	const placeOf = (e: EventItem) => (places.data ?? []).find((p) => p.id === e.place_id);

	const all = $derived(events.data ?? []);
	const dated = $derived(all.filter((e) => e.date_status !== 'pending'));
	const upcoming = $derived(all.filter((e) => Date.parse(e.ends_at) >= now));
	const nextUp = $derived(upcoming.find((e) => !e.cancelled) ?? upcoming[0]);

	let cursor = $state(thisMonth);
	let openId = $state<number | null>(null);

	const locale = $derived(i18n.lang === 'th' ? 'th-TH' : i18n.lang === 'zh' ? 'zh-CN' : 'en-GB');
	const fmt = (day: string, o: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat(locale, { timeZone: 'UTC', ...o }).format(new Date(day));
	const monthLabel = $derived(fmt(dayIn(cursor, 1), { month: 'long', year: 'numeric' }));
	const weekday = (i: number, o: 'short' | 'narrow') => fmt(dayIn(2024 * 12, 7 + i), { weekday: o });
	const HAN = ['日', '一', '二', '三', '四', '五', '六'];
	const HAN_MONTH = ['一', '二', '三', '四', '五', '六', '七', '八', '九', '十', '十一', '十二'];
	const ANIMALS: I18n[] = [
		['ชวด', '鼠', 'Rat'], ['ฉลู', '牛', 'Ox'], ['ขาล', '虎', 'Tiger'], ['เถาะ', '兔', 'Rabbit'], ['มะโรง', '龙', 'Dragon'], ['มะเส็ง', '蛇', 'Snake'],
		['มะเมีย', '马', 'Horse'], ['มะแม', '羊', 'Goat'], ['วอก', '猴', 'Monkey'], ['ระกา', '鸡', 'Rooster'], ['จอ', '狗', 'Dog'], ['กุน', '猪', 'Pig']
	].map(([th, zh, en]) => ({ th: `ปี${th}`, zh: `${zh}年`, en: `Year of the ${en}` }));
	// The lunar year of a month is read at its middle: New Year falls in January or February.
	const year = $derived(chineseLunar(dayIn(cursor, 15)));

	const inMonth = (e: EventItem, m: number) => monthOf(thaiDay(e.starts_at)) <= m && monthOf(thaiDay(e.ends_at)) >= m;
	const strip = $derived(Array.from({ length: 12 }, (_, i) => thisMonth + i).map((m) => ({ m, has: all.some((e) => inMonth(e, m)) })));
	// The arrows stop at the first and last month that has a ceremony (or this month).
	const firstMonth = $derived(Math.min(thisMonth, ...all.map((e) => monthOf(thaiDay(e.starts_at)))));
	const lastMonth = $derived(Math.max(thisMonth, ...all.map((e) => monthOf(thaiDay(e.ends_at)))));
	const undated = $derived(all.filter((e) => e.date_status === 'pending' && inMonth(e, cursor)));

	const covers = (e: EventItem, d: string) => thaiDay(e.starts_at) <= d && thaiDay(e.ends_at) >= d;
	// One colour per ceremony, all dark enough for white text. Neighbours in time never share one.
	const COLORS = ['#b3261e', '#0f6e69', '#4650b0', '#94560a', '#83398f', '#3d7328'];
	const colorOf = (e: EventItem) => (e.cancelled ? '#5f5f5f' : COLORS[all.indexOf(e) % COLORS.length]);
	const MAX = 3; // names that fit in a day without making its row taller

	interface Name {
		e: EventItem;
		from: number;
		to: number;
		lane: number;
		starts: boolean;
		ends: boolean;
	}
	const weeks = $derived.by(() => {
		const lead = new Date(dayIn(cursor, 1)).getUTCDay();
		const count = Number(dayIn(cursor + 1, 0).slice(8));
		return Array.from({ length: Math.ceil((lead + count) / 7) }, (_, w) => {
			const days = Array.from({ length: 7 }, (_, d) => {
				const date = dayIn(cursor, 1 - lead + w * 7 + d);
				return { date, on: dated.filter((e) => covers(e, date)), lunar: chineseLunar(date) };
			});
			const names: Name[] = [];
			for (const e of new Set(days.flatMap((d) => d.on))) {
				const from = days.findIndex((d) => d.on.includes(e));
				const to = days.findLastIndex((d) => d.on.includes(e));
				let lane = 0;
				while (names.some((x) => x.lane === lane && x.from <= to && x.to >= from)) lane++;
				names.push({ e, from, to, lane, starts: thaiDay(e.starts_at) === days[from].date, ends: thaiDay(e.ends_at) === days[to].date });
			}
			return { days, names: names.filter((n) => n.lane < MAX), lanes: Math.min(MAX, Math.max(1, ...names.map((n) => n.lane + 1))) };
		});
	});

	const chosen = $derived(all.find((e) => e.id === openId) ?? all.find((e) => inMonth(e, cursor) && !e.cancelled) ?? all.find((e) => inMonth(e, cursor)) ?? nextUp ?? null);
	const together = $derived(
		chosen && chosen.date_status !== 'pending' ? dated.filter((e) => e.id !== chosen.id && e.starts_at <= chosen.ends_at && e.ends_at >= chosen.starts_at) : []
	);
	/** A second tap on a day with several ceremonies moves to the next one. */
	function pickDay(on: EventItem[]) {
		if (on.length) pick(on[(on.findIndex((e) => e.id === openId) + 1) % on.length], true);
	}

	/** Turning to a month brings up its own first ceremony. */
	function go(m: number) {
		cursor = m;
		openId = null;
	}

	async function pick(e: EventItem, scroll = false) {
		openId = e.id;
		if (!inMonth(e, cursor)) cursor = monthOf(thaiDay(e.starts_at));
		if (!scroll) return;
		await tick();
		// On a phone the sheet lies below the calendar; on a wide screen it is already in view.
		if (matchMedia('(max-width: 999px)').matches) document.getElementById('sheet')?.scrollIntoView({ block: 'center', behavior: 'smooth' });
	}

	// Open on the linked ceremony (/calendar#e4), otherwise on the month of the next one.
	let ready = false;
	$effect(() => {
		if (ready || !events.data) return;
		ready = true;
		const id = Number(/^#e(\d+)$/.exec(page.url.hash)?.[1]);
		const linked = all.find((e) => e.id === id);
		if (linked) pick(linked, true);
		else if (nextUp) cursor = Math.max(thisMonth, monthOf(thaiDay(nextUp.starts_at)));
	});

	function left(e: EventItem): string {
		if (e.date_status === 'pending') return '';
		const n = daysUntil(e, now);
		if (Date.parse(e.ends_at) < now) return L({ th: 'ผ่านไปแล้ว', zh: '已结束', en: 'Past' });
		if (n <= 0) return L({ th: 'กำลังจัดอยู่', zh: '正在举行', en: 'On now' });
		return L({ th: `อีก ${n} วัน`, zh: `还有 ${n} 天`, en: n === 1 ? 'Tomorrow' : `In ${n} days` });
	}
	const badge = (e: EventItem) => {
		const a = thaiDay(e.starts_at);
		const b = thaiDay(e.ends_at);
		const mon = (d: string) => fmt(d, { month: 'short' });
		if (e.date_status === 'pending') return { top: '?', sub: a.slice(0, 7) === b.slice(0, 7) ? mon(a) : `${mon(a)}–${mon(b)}` };
		const d = (x: string) => String(Number(x.slice(8)));
		if (a === b) return { top: d(a), sub: mon(a) };
		return a.slice(0, 7) === b.slice(0, 7) ? { top: `${d(a)}–${d(b)}`, sub: mon(a) } : { top: d(a), sub: `${mon(a)} – ${d(b)} ${mon(b)}` };
	};
	const note = (e: EventItem) => t(e.cancelled ? 'cal.cancelled' : e.date_status === 'pending' ? 'cal.pending' : e.date_status === 'estimated' ? 'cal.estimated' : 'cal.confirmed');

	// On a phone the months are one scrolling row; keep the chosen one in sight.
	let stripEl = $state<HTMLDivElement>();
	$effect(() => {
		const i = cursor - thisMonth;
		const b = stripEl?.children[i] as HTMLElement | undefined;
		if (stripEl && b) stripEl.scrollLeft = b.offsetLeft - stripEl.offsetLeft - (stripEl.clientWidth - b.clientWidth) / 2;
	});

	// Full text lives in a dialog so the page itself stays a calendar.
	let dialog = $state<HTMLDialogElement>();
	let shown = $state<EventItem | null>(null);
	async function show(e: EventItem) {
		shown = e;
		await tick();
		dialog?.showModal();
		dialog?.scrollTo(0, 0);
	}
	let lbItems = $state<LightboxItem[]>([]);
	let lbIndex = $state<number | null>(null);
	let photoAt = 0; // Escape on an enlarged photo must close the photo only
	$effect(() => {
		if (lbIndex === null) photoAt = performance.now();
	});
</script>

<PageHead n={5} section={t('nav.calendar')} title={t('cal.title')} lead={t('lead.calendar')} art="rain" photo={photos.calendar} />

<div class="wrap page">
	<Status loading={events.loading} error={events.error} code={events.code} retry={events.reload} empty={false} />

	<div class="layout">
		<section class="cal" aria-label={t('cal.title')}>
			<header class="head">
				<p class="side" aria-hidden="true">{year ? `${year.ganzhi}年` : ''}</p>
				<div class="title">
					<button type="button" class="arrow" disabled={cursor <= firstMonth} onclick={() => go(cursor - 1)} aria-label={t('a11y.prev')}><ChevronLeft size={22} /></button>
					<div>
						<h2 aria-live="polite">{monthLabel}</h2>
						{#if year}<p>{L(ANIMALS[year.animal])}</p>{/if}
					</div>
					<button type="button" class="arrow" disabled={cursor >= lastMonth} onclick={() => go(cursor + 1)} aria-label={t('a11y.next')}><ChevronRight size={22} /></button>
				</div>
				<p class="side" aria-hidden="true">{HAN_MONTH[cursor % 12]}月</p>
			</header>
			<div class="fret" aria-hidden="true"></div>

			<div class="board">
				<div class="strip" bind:this={stripEl}>
					{#each strip as s (s.m)}
						<button type="button" class:on={s.m === cursor} class:has={s.has} aria-pressed={s.m === cursor} disabled={!s.has && s.m !== cursor && s.m !== thisMonth} onclick={() => go(s.m)}>
							{fmt(dayIn(s.m, 1), { month: 'short' })}<i aria-hidden="true"></i>
						</button>
					{/each}
				</div>

				<div class="wds" aria-hidden="true">
					{#each HAN as h, i (h)}
						<span><b>{h}</b>{#if i18n.lang !== 'zh'}<small class="wide">{weekday(i, 'short')}</small><small class="slim">{weekday(i, i18n.lang === 'th' ? 'narrow' : 'short')}</small>{/if}</span>
					{/each}
				</div>
				<div class="weeks">
					{#each weeks as w (w.days[0].date)}
						<div class="week" style:--lanes={w.lanes}>
							{#each w.days as d, i (d.date)}
								<button
									type="button"
									class="day"
									class:has={d.on.length > 0}
									class:out={monthOf(d.date) !== cursor}
									class:today={d.date === today}
									style:grid-column={i + 1}
									style:--ev={d.on[0] && colorOf(d.on[0])}
									disabled={!d.on.length}
									aria-label="{fmt(d.date, { day: 'numeric', month: 'long' })}{d.on.map((e) => `, ${tr(e.title)}${e.cancelled ? ` (${t('cal.cancelled')})` : ''}`).join('')}"
									onclick={() => pickDay(d.on)}
								>
									<b>{Number(d.date.slice(8))}</b>
									{#if d.lunar}<small>{d.lunar.first ? d.lunar.month : d.lunar.day}</small>{/if}
									{#if d.on.length > MAX}<em aria-hidden="true">+{d.on.length - MAX}</em>{/if}
								</button>
							{/each}
							{#each w.names as n (n.e.id)}
								<button
									type="button"
									class="name {n.e.date_status}"
									class:starts={n.starts}
									class:ends={n.ends}
									class:cancelled={n.e.cancelled}
									title={n.e.cancelled ? t('cal.cancelled') : undefined}
									style:--ev={colorOf(n.e)}
									style:grid-column="{n.from + 1} / {n.to + 2}"
									style:grid-row={n.lane + 2}
									onclick={() => pick(n.e, true)}
								>
									<span>{tr(n.e.title)}</span>
								</button>
							{/each}
						</div>
					{/each}
				</div>

				{#each undated as e (e.id)}
					<button type="button" class="undated" onclick={() => pick(e, true)}>
						<strong><i style:background={colorOf(e)}></i>{tr(e.title)}</strong>
						<span>{note(e)}</span>
					</button>
				{/each}

				<ul class="legend">
					<li><i></i>{t('cal.confirmed')}</li>
					<li><i class="estimated"></i>{t('cal.estimated')}</li>
					<li><b aria-hidden="true">初一</b>{L({ th: 'วันตามจันทรคติจีน', zh: '农历日期', en: 'Chinese lunar date' })}</li>
				</ul>
			</div>
		</section>

		<div class="aside">
			{#if chosen}
				{@const e = chosen}
				{@const d = badge(e)}
				{@const pl = placeOf(e)}
				{@const cn = e.date_status === 'pending' ? null : chineseLunar(thaiDay(e.starts_at))}
				<article id="sheet" class="sheet" class:cancelled={e.cancelled} style:--ev={colorOf(e)} aria-live="polite">
					<div class="top">{e.cancelled ? t('cal.cancelled') : e.date_status === 'pending' ? t('cal.pending') : left(e)}</div>
					<div class="big" class:words={e.date_status === 'pending'} class:span={d.top.length > 2}>{e.date_status === 'pending' ? d.sub : d.top}</div>
					<p class="when">{eventDays(e, i18n.lang)}</p>
					{#if cn}<p class="cn" aria-hidden="true">农历{cn.month}{cn.day}</p>{/if}
					<h3>{tr(e.title)}</h3>
					<p class="facts">
						{#if tr(e.lunar)}{tr(e.lunar)}<br />{/if}
						{#if e.cancelled}{L({ th: 'งานนี้ไม่จัดตามวันที่แจ้งไว้', zh: '本次活动不会如期举行', en: 'This ceremony will not take place' })}{:else if e.date_status === 'estimated'}{t('cal.estimated')}{:else if e.date_status === 'confirmed'}{eventClock(e) || t('cal.noTime')}{/if}
					</p>
					{#if pl}<a class="where" href="/places/{pl.id}"><MapPin size={15} /> {tr(pl.name)}</a>{/if}
					<div class="acts">
						{#if !e.cancelled && e.date_status !== 'pending' && Date.parse(e.ends_at) >= now}
							<button type="button" class="act main" onclick={() => downloadIcs(e, tr(placeOf(e)?.name), e.date_status === 'confirmed' ? '' : note(e))}><CalendarPlus size={16} /> {t('cal.addToCalendar')}</button>
						{/if}
						<button type="button" class="act" onclick={() => show(e)}>{t('cal.details')}</button>
					</div>
					{#if together.length}
						<div class="also">
							<small>{L({ th: 'งานช่วงวันเดียวกัน', zh: '同期活动', en: 'On the same days' })}</small>
							{#each together as x (x.id)}<button type="button" onclick={() => pick(x)}>{tr(x.title)}{x.cancelled ? ` (${t('cal.cancelled')})` : ''}</button>{/each}
						</div>
					{/if}
				</article>
			{/if}

			<section class="list" aria-labelledby="next-h">
				<h2 id="next-h">{t('cal.upcoming')}</h2>
				{#if events.data && !upcoming.length}<p class="muted">{t('home.noUpcoming')}</p>{/if}
				<ul>
					{#each upcoming as e (e.id)}
						{@const d = badge(e)}
						<li>
							<button type="button" class="row" aria-pressed={chosen?.id === e.id} onclick={() => pick(e, true)}>
								<span class="date"><b>{d.top === '?' ? '—' : d.top}</b><small>{d.sub}</small></span>
								<strong class:cancelled={e.cancelled}><i style:background={colorOf(e)}></i><span>{tr(e.title)}</span>{#if e.cancelled}<em>{t('cal.cancelled')}</em>{/if}</strong>
							</button>
						</li>
					{/each}
				</ul>
			</section>
		</div>
	</div>
</div>

<dialog
	bind:this={dialog}
	aria-labelledby="dlg-h"
	onclose={() => (shown = null)}
	oncancel={(ev) => {
		if (lbIndex !== null || (lbItems.length && performance.now() - photoAt < 300)) ev.preventDefault();
	}}
	onclick={(ev) => ev.target === dialog && dialog?.close()}
>
	{#if shown}
		<div class="full">
			<button type="button" class="arrow close" onclick={() => dialog?.close()} aria-label={L({ th: 'ปิด', zh: '关闭', en: 'Close' })}><X size={20} /></button>
			<h2 id="dlg-h">{tr(shown.title)}</h2>
			<p class="dlg-date">{eventDays(shown, i18n.lang)}{eventClock(shown) ? ` · ${eventClock(shown)}` : ''} · {note(shown)}</p>
			{#if safeUrl(shown.cover_url) && !tr(shown.description).includes(shown.cover_url)}
				{@const cover = safeUrl(shown.cover_url)!}
				<button
					type="button"
					class="cover"
					aria-label={L({ th: 'ดูภาพขนาดใหญ่', zh: '查看大图', en: 'View the picture' })}
					onclick={() => {
						lbItems = [{ url: cover, caption: tr(shown?.title) }];
						lbIndex = 0;
					}}><img src={cover} alt={tr(shown.title)} /></button
				>
			{/if}
			<RichProse
				text={tr(shown.description)}
				onPhotoClick={(url, caption) => {
					lbItems = [{ url, caption }];
					lbIndex = 0;
				}}
			/>
			{#if tr(shown.preparation)}
				<h3>{t('cal.prepare')}</h3>
				<p>{tr(shown.preparation)}</p>
			{/if}
			{#if tr(shown.contact)}<p class="muted">{L({ th: 'ผู้ประสานงาน', zh: '联系人', en: 'Contact' })}: {tr(shown.contact)}</p>{/if}
			{#if publicSource(shown.source)}<p class="small muted">{t('common.source')}: {pickLang(publicSource(shown.source), i18n.lang)}</p>{/if}
		</div>
		<Lightbox items={lbItems} bind:index={lbIndex} />
	{/if}
</dialog>

<style>
	/* The form of a Chinese wall calendar in the colours of the chosen site theme. */
	.layout {
		--serif: 'Noto Serif SC', 'Songti SC', SimSun, serif;
		display: grid;
		gap: var(--space-6);
		align-items: start;
	}
	@media (min-width: 1000px) {
		.layout {
			grid-template-columns: minmax(0, 1fr) 330px;
		}
	}
	h2,
	h3,
	p {
		margin: 0;
	}
	button {
		font: inherit;
		cursor: pointer;
	}

	.name.cancelled span,
	.sheet.cancelled h3,
	.sheet.cancelled .big,
	.row .cancelled span {
		text-decoration: line-through;
	}
	.row .cancelled em {
		margin-left: 8px;
		font-style: normal;
		font-weight: 700;
		font-size: var(--text-small);
		color: var(--fg-muted);
	}

	/* ---------- month ---------- */
	.cal {
		min-width: 0;
		border-radius: 14px;
		overflow: hidden;
		border: 2px solid var(--accent);
		background: var(--bg-raised);
		color: var(--fg);
	}
	.head {
		display: grid;
		grid-template-columns: auto minmax(0, 1fr) auto;
		align-items: center;
		gap: var(--space-3);
		padding: 18px 28px 14px;
		background: var(--bg-sunken);
		color: var(--heading-color);
	}
	.side {
		writing-mode: vertical-rl;
		font-family: var(--serif);
		font-weight: 700;
		font-size: clamp(1.4rem, 2.6vw, 2.1rem);
		line-height: 1.2;
		letter-spacing: 0.08em;
		min-height: 3.5em;
		text-align: center;
	}
	.title {
		display: flex;
		align-items: center;
		justify-content: center;
		gap: clamp(8px, 3vw, 32px);
		text-align: center;
	}
	.title h2 {
		color: inherit;
		font-size: clamp(1.6rem, 3.8vw, 2.7rem);
		line-height: 1.4;
	}
	.title p {
		max-width: none;
		color: var(--fg-muted);
	}
	.arrow {
		display: grid;
		place-items: center;
		flex: none;
		width: 44px;
		height: 44px;
		padding: 0;
		border: 1.5px solid var(--btn-quiet-line);
		border-radius: 50%;
		background: var(--btn-quiet-bg);
		color: var(--btn-quiet-fg);
	}
	.arrow:hover {
		background: var(--btn-quiet-hover-bg);
		border-color: var(--accent);
	}
	.arrow:disabled,
	.arrow:disabled:hover,
	.strip button:disabled,
	.strip button:disabled:hover {
		background: none;
		opacity: 0.4;
		cursor: not-allowed;
	}
	.fret {
		height: 20px;
		background: var(--bg-sunken);
		border-bottom: 2px solid var(--accent);
	}
	.fret::before {
		content: '';
		display: block;
		height: 14px;
		background: var(--accent);
		-webkit-mask: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='24' height='14'%3E%3Cpath d='M0 13h22V1H6v8h10V5h-5' fill='none' stroke='%23000' stroke-width='1.6'/%3E%3C/svg%3E") repeat-x center / 24px 14px;
		mask: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='24' height='14'%3E%3Cpath d='M0 13h22V1H6v8h10V5h-5' fill='none' stroke='%23000' stroke-width='1.6'/%3E%3C/svg%3E") repeat-x center / 24px 14px;
	}
	.board {
		padding: 12px 18px 18px;
	}

	.strip {
		display: grid;
		grid-template-columns: repeat(12, minmax(0, 1fr));
	}
	.strip button {
		display: grid;
		justify-items: center;
		align-content: center;
		gap: 3px;
		min-width: 0;
		min-height: 44px;
		padding: 0;
		border: 0;
		border-radius: 6px;
		background: none;
		color: var(--fg-muted);
		font-size: var(--text-small);
	}
	.strip button:hover {
		background: var(--bg-tint);
	}
	.strip i {
		width: 6px;
		height: 6px;
		border-radius: 50%;
	}
	.strip .has {
		color: var(--accent-strong);
		font-weight: 700;
	}
	.strip .has i {
		background: currentColor;
	}
	.strip .on,
	.strip .on:hover {
		background: var(--btn-primary-bg);
		color: var(--btn-primary-fg);
	}

	.wds,
	.week {
		display: grid;
		grid-template-columns: repeat(7, minmax(0, 1fr));
	}
	.wds {
		margin-top: 8px;
		padding: 6px 0;
		border-block: 2px solid var(--accent);
		text-align: center;
	}
	.wds span {
		display: flex;
		align-items: baseline;
		justify-content: center;
		gap: 6px;
	}
	.wds b {
		font-family: var(--serif);
		font-size: 1.2rem;
	}
	.wds small {
		font-size: var(--text-small);
	}
	.wds span:first-child {
		color: var(--accent-strong);
	}
	/* Every row has the same height, with or without ceremonies. */
	.week {
		height: 148px;
		grid-template-rows: 58px repeat(var(--lanes), minmax(0, 1fr));
		row-gap: 3px;
		padding-bottom: 6px;
		border-bottom: 1px solid var(--line-strong);
		background: repeating-linear-gradient(to right, transparent 0 calc(100% / 7 - 1px), var(--line-strong) calc(100% / 7 - 1px) calc(100% / 7));
	}
	.day {
		position: relative;
		grid-row: 1 / -1;
		display: flex;
		flex-direction: column;
		align-items: center;
		min-width: 0;
		margin: 0 1px -6px 0;
		padding: 5px 0 0;
		border: 0;
		background: none;
		color: var(--fg);
	}
	.day:disabled {
		cursor: default;
	}
	.day.has {
		background: color-mix(in srgb, var(--ev) 20%, transparent);
	}
	.day b {
		font-family: var(--serif);
		font-size: 1.75rem;
		line-height: 1.15;
		font-variant-numeric: tabular-nums;
	}
	.day small {
		font-size: 13px;
		line-height: 1.5;
		color: var(--fg-muted);
	}
	.day:nth-child(1) b {
		color: var(--accent-strong);
	}
	.day.out {
		opacity: 0.4;
	}
	.day.today {
		box-shadow: inset 0 0 0 2px var(--accent-strong);
	}
	.day em {
		position: absolute;
		top: 6px;
		right: 6px;
		font-size: 12px;
		font-style: normal;
		font-weight: 700;
	}
	.name {
		position: relative;
		z-index: 1;
		display: grid;
		align-items: center;
		min-width: 0;
		min-height: 0;
		padding: 2px 8px 0;
		border: 0;
		background: var(--ev);
		color: #fff;
		font-size: 14px;
		font-weight: 600;
		line-height: 1.4;
		text-align: center;
		overflow: hidden;
	}
	.name.starts {
		margin-left: 5px;
		border-top-left-radius: 8px;
		border-bottom-left-radius: 8px;
	}
	.name.ends {
		margin-right: 6px;
		border-top-right-radius: 8px;
		border-bottom-right-radius: 8px;
	}
	.name span {
		display: -webkit-box;
		-webkit-box-orient: vertical;
		-webkit-line-clamp: calc(4 - var(--lanes));
		line-clamp: calc(4 - var(--lanes));
		overflow: hidden;
		overflow-wrap: anywhere;
	}
	.name.estimated,
	.legend .estimated {
		background: color-mix(in srgb, var(--ev) 30%, var(--bg-raised));
		box-shadow: none;
		border: 2px dashed var(--ev);
		color: var(--fg);
	}
	.name:hover {
		filter: brightness(1.15);
	}
	.undated i,
	.row i {
		display: inline-block;
		width: 12px;
		height: 12px;
		margin-right: 8px;
		border-radius: 3px;
	}

	.undated {
		display: flex;
		flex-wrap: wrap;
		justify-content: space-between;
		gap: 2px 16px;
		width: 100%;
		margin-top: 12px;
		padding: 12px 14px;
		border: 1.5px dashed var(--line-strong);
		border-radius: 10px;
		background: none;
		color: var(--fg);
		text-align: left;
	}
	.legend {
		display: flex;
		flex-wrap: wrap;
		gap: 6px 20px;
		margin: 14px 0 0;
		padding: 0;
		list-style: none;
		font-size: var(--text-small);
		color: var(--fg-muted);
	}
	.legend li {
		display: flex;
		align-items: center;
		gap: 8px;
	}
	.legend i {
		--ev: var(--fg-muted);
		width: 26px;
		height: 16px;
		border-radius: 4px;
		background: var(--ev);
	}

	/* ---------- tear-off sheet ---------- */
	.aside {
		display: grid;
		gap: var(--space-5);
		min-width: 0;
	}
	.sheet {
		display: grid;
		justify-items: center;
		gap: 6px;
		padding-bottom: 20px;
		border-radius: 6px 6px 3px 3px;
		overflow: hidden;
		background: var(--bg-raised);
		color: var(--fg);
		text-align: center;
		/* the pages still left in the pad */
		box-shadow:
			0 4px 0 -1px var(--bg-sunken),
			0 5px 0 -1px var(--line-strong),
			0 9px 0 -2px var(--bg-sunken),
			0 10px 0 -2px var(--line-strong);
	}
	.top {
		width: 100%;
		padding: 12px;
		background: var(--ev);
		color: #fff;
		font-weight: 600;
	}
	.big {
		font-family: var(--serif);
		font-weight: 700;
		font-size: 7.5rem;
		line-height: 1.1;
		color: var(--accent-strong);
		white-space: nowrap;
		font-variant-numeric: tabular-nums;
	}
	.big.span {
		font-size: 5.2rem;
		line-height: 1.35;
	}
	.big.words {
		padding-top: 12px;
		font-family: inherit;
		font-size: 2.4rem;
		line-height: 1.7;
	}
	.when {
		font-weight: 600;
	}
	.cn {
		font-family: var(--serif);
		font-size: 1.15rem;
		color: var(--accent-strong);
	}
	.sheet h3 {
		width: calc(100% - 40px);
		margin-top: 8px;
		padding-top: 14px;
		border-top: 1px solid var(--line-strong);
		color: var(--fg);
		font-size: 1.2rem;
		font-weight: 700;
		line-height: 1.5;
		text-wrap: balance;
	}
	.facts {
		padding-inline: 20px;
		line-height: 1.7;
		color: var(--fg-muted);
	}
	.where {
		display: inline-flex;
		align-items: center;
		gap: 6px;
		min-height: 32px;
		color: var(--accent-strong);
		text-decoration: underline;
		text-underline-offset: 4px;
	}
	.acts {
		display: flex;
		flex-wrap: wrap;
		justify-content: center;
		gap: 8px;
		margin-top: 6px;
		padding-inline: 16px;
	}
	.act {
		display: inline-flex;
		align-items: center;
		gap: 6px;
		min-height: 44px;
		padding: 0 18px;
		border: 1.5px solid var(--btn-quiet-line);
		border-radius: 8px;
		background: var(--btn-quiet-bg);
		color: var(--btn-quiet-fg);
		font-size: var(--text-small);
		font-weight: 600;
	}
	.act:hover {
		border-color: var(--accent);
		background: var(--btn-quiet-hover-bg);
	}
	.act.main {
		border-color: transparent;
		background: var(--btn-primary-bg);
		color: var(--btn-primary-fg);
	}
	.also {
		display: grid;
		gap: 4px;
		width: calc(100% - 40px);
		margin-top: 10px;
		padding-top: 12px;
		border-top: 1px solid var(--line-strong);
		color: var(--fg-muted);
	}
	.also button {
		min-height: 36px;
		border: 0;
		background: none;
		color: var(--accent-strong);
		font-weight: 600;
	}

	/* ---------- coming up ---------- */
	.list h2 {
		font-size: clamp(1.25rem, 2vw, 1.5rem);
		margin-bottom: var(--space-2);
		color: var(--heading-color);
	}
	.list ul {
		margin: 0;
		padding: 0;
		list-style: none;
		border-top: 1px solid var(--line-strong);
	}
	.list li {
		border-bottom: 1px solid var(--line-strong);
	}
	.row {
		display: grid;
		grid-template-columns: 84px minmax(0, 1fr);
		gap: 14px;
		align-items: center;
		width: 100%;
		padding: 12px 0;
		border: 0;
		background: none;
		color: var(--fg);
		line-height: 1.5;
		text-align: left;
	}
	.row strong {
		font-weight: 500;
	}
	.row:hover strong,
	.row[aria-pressed='true'] strong {
		color: var(--accent-strong);
	}
	.date {
		display: grid;
		justify-items: center;
	}
	.date b {
		font-size: 1.35rem;
		line-height: 1.3;
		color: var(--accent-strong);
		white-space: nowrap;
	}
	.date small {
		font-size: var(--text-small);
		color: var(--fg-muted);
	}

	/* ---------- details ---------- */
	dialog {
		width: min(760px, calc(100vw - 24px));
		max-height: 88dvh;
		margin: auto;
		padding: 0;
		overflow: auto;
		border: 1px solid var(--line-strong);
		border-radius: var(--radius-l);
		background: var(--bg-raised);
		color: var(--fg);
	}
	dialog::backdrop {
		background: rgb(0 0 0 / 0.65);
	}
	.full {
		padding: var(--space-5);
	}
	.cover {
		display: block;
		width: 100%;
		padding: 0;
		border: 0;
		background: none;
		margin-bottom: var(--space-4);
	}
	.cover img {
		display: block;
		width: 100%;
		max-height: 320px;
		object-fit: cover;
		border-radius: var(--radius-l);
	}
	.full h2 {
		padding-right: 56px;
		font-size: clamp(1.3rem, 2.6vw, 1.75rem);
		line-height: 1.4;
		color: var(--heading-color);
	}
	.full h3 {
		margin: var(--space-4) 0 var(--space-2);
	}
	.close {
		position: sticky;
		top: 12px;
		float: right;
		z-index: 2;
		border-color: var(--btn-quiet-line);
		background: var(--bg-raised);
		color: var(--fg);
	}
	.close:hover {
		background: var(--bg-sunken);
		color: var(--fg);
	}
	.dlg-date {
		margin-bottom: var(--space-4);
		color: var(--fg-muted);
	}

	.slim {
		display: none;
	}
	/* Phone: a whole month fits between the site header and the bottom bar. */
	@media (max-width: 700px) {
		.layout {
			gap: var(--space-4);
		}
		.head {
			padding: 6px 10px 4px;
			gap: 4px;
		}
		.side {
			min-height: 0;
			font-size: 1.05rem;
			letter-spacing: 0;
			line-height: 1.1;
		}
		.title h2 {
			font-size: 1.45rem;
			line-height: 1.35;
		}
		.title p {
			font-size: 13px;
			line-height: 1.3;
		}
		.fret {
			height: 15px;
		}
		.fret::before {
			height: 11px;
			-webkit-mask-size: 19px 11px;
			mask-size: 19px 11px;
		}
		.board {
			padding: 4px 4px 8px;
		}
		.strip {
			display: flex;
			overflow-x: auto;
			scrollbar-width: none;
		}
		.strip button {
			flex: 0 0 54px;
		}
		.wds {
			margin-top: 2px;
			padding: 2px 0;
		}
		.wds span {
			gap: 3px;
		}
		.wds b {
			font-size: 1rem;
		}
		.wds small {
			font-size: 12px;
		}
		.wide {
			display: none;
		}
		.slim {
			display: inline;
		}
		.week {
			height: 54px;
			grid-template-rows: 40px repeat(var(--lanes), minmax(0, 1fr));
			row-gap: 1px;
			padding-bottom: 3px;
		}
		.day {
			margin-bottom: -3px;
			padding-top: 2px;
		}
		.day b {
			font-size: 1.2rem;
		}
		.day small {
			font-size: 11px;
			line-height: 1.3;
		}
		.day em {
			top: 1px;
			right: 2px;
			font-size: 10px;
		}
		/* No room for names here: coloured strips mark the days and the sheet below has the text. */
		.name {
			padding: 0;
			pointer-events: none;
		}
		.name span {
			display: none;
		}
		.name.estimated {
			border-width: 1.5px;
		}
		.name.starts {
			margin-left: 3px;
			border-radius: 4px 0 0 4px;
		}
		.name.ends {
			margin-right: 4px;
			border-radius: 0 4px 4px 0;
		}
		.name.starts.ends {
			border-radius: 4px;
		}
		.legend {
			gap: 0 12px;
			margin: 6px 6px 0;
			font-size: 12px;
		}
		.legend i {
			width: 18px;
			height: 10px;
		}
		.undated {
			width: calc(100% - 8px);
			margin: 8px 4px 0;
			padding: 8px 10px;
		}

		/* The sheet lies on its side: date on the left, text on the right. */
		.sheet {
			grid-template-columns: 108px minmax(0, 1fr);
			column-gap: 12px;
			row-gap: 2px;
			justify-items: start;
			padding: 0 12px 14px;
			text-align: left;
		}
		.top {
			grid-column: 1 / -1;
			width: calc(100% + 24px);
			margin: 0 -12px 8px;
			padding: 6px 12px;
			text-align: center;
		}
		.big,
		.big.span,
		.big.words {
			grid-column: 1;
			grid-row: 2 / span 3;
			align-self: center;
			justify-self: center;
			padding: 0;
			font-size: 3.6rem;
			line-height: 1.2;
		}
		.big.span {
			font-size: 2.4rem;
		}
		.big.words {
			font-size: 1.15rem;
			white-space: normal;
			text-align: center;
		}
		.sheet h3 {
			grid-column: 2;
			grid-row: 2;
			width: auto;
			margin: 0;
			padding: 0;
			border: 0;
			font-size: 1.1rem;
			text-wrap: wrap;
		}
		.when {
			grid-column: 2;
			grid-row: 3;
			font-size: var(--text-small);
		}
		.facts {
			grid-column: 2;
			grid-row: 4;
			padding: 0;
			font-size: var(--text-small);
			line-height: 1.55;
		}
		.cn {
			display: none;
		}
		.where {
			grid-column: 2;
		}
		.acts,
		.also {
			grid-column: 1 / -1;
			width: 100%;
			padding-inline: 0;
		}
		.act {
			flex: 1 1 auto;
			justify-content: center;
			padding: 0 12px;
		}
		@media (max-width: 350px) {
			.sheet {
				grid-template-columns: 78px minmax(0, 1fr);
			}
			.big.span {
				font-size: 1.75rem;
			}
		}
		.row {
			padding: 9px 0;
		}
		.date b {
			font-size: 1.15rem;
		}
	}
</style>
