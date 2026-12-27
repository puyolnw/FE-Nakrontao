<script lang="ts">
	import ChevronLeft from '@lucide/svelte/icons/chevron-left';
	import ChevronRight from '@lucide/svelte/icons/chevron-right';
	import { api } from '#lib/api.ts';
	import type { EventItem } from '#lib/types.ts';
	import { eventClock, eventDays, fromThai, thaiClock, thaiDay, type DateStatus, type EventDates } from '#lib/event-date.ts';

	// The date controls of an event: one start and end, how sure they are, and whether a time is known.
	// Everything is read and written in Thai time, whatever the editor's computer is set to.
	let { form = $bindable(), id = 'new', invalid = false }: { form: Record<string, unknown>; id?: string; invalid?: boolean } = $props();

	const DAY = 864e5;
	const status = $derived((form.date_status || 'confirmed') as DateStatus);
	const allDay = $derived(Boolean(form.all_day));
	const start = $derived(String(form.starts_at || ''));
	const end = $derived(String(form.ends_at || ''));

	const options: { value: DateStatus; label: string; hint: string }[] = [
		{ value: 'confirmed', label: 'กำหนดวันแล้ว', hint: 'คณะกรรมการหรือจ้ำกำหนดวันแล้ว' },
		{ value: 'estimated', label: 'คาดการณ์', hint: 'คิดวันตามธรรมเนียม หน้าเว็บจะบอกว่ารอยืนยัน' },
		{ value: 'pending', label: 'รู้แค่ช่วงเดือน', hint: 'หน้าเว็บแสดงเฉพาะเดือน และขึ้นว่ารอประกาศวัน' }
	];

	function set(from: string, to: string) {
		form.starts_at = from;
		form.ends_at = to;
	}

	// ---- day picker: the first tap sets the only day, a later second tap stretches it to a range.
	const today = thaiDay(Date.now());
	let choosingEnd = $state(false);
	const at = $derived(start ? thaiDay(start) : today);
	let shift = $state<string | null>(null); // month being looked at, once the editor has turned the page
	const view = $derived(shift ?? at.slice(0, 7));
	const vy = $derived(Number(view.slice(0, 4)));
	const vm = $derived(Number(view.slice(5, 7)));
	const dayAt = (d: number) => new Date(Date.UTC(vy, vm - 1, d)).toISOString().slice(0, 10);
	const cells = $derived.by(() => {
		const lead = new Date(dayAt(1)).getUTCDay();
		const count = Number(new Date(Date.UTC(vy, vm, 0)).toISOString().slice(8, 10));
		return Array.from({ length: Math.ceil((lead + count) / 7) * 7 }, (_, i) => dayAt(i - lead + 1));
	});
	const turn = (n: number) => (shift = new Date(Date.UTC(vy, vm - 1 + n, 1)).toISOString().slice(0, 7));
	const THAI_MONTHS = Array.from({ length: 12 }, (_, i) => new Intl.DateTimeFormat('th-TH', { month: 'long', timeZone: 'UTC' }).format(new Date(Date.UTC(2024, i, 1))));
	const years = $derived([...new Set([vy, ...Array.from({ length: 6 }, (_, i) => new Date().getFullYear() - 1 + i)])].sort());

	function pick(day: string) {
		const s = allDay || !start ? '00:00' : thaiClock(start);
		const e = allDay || !end ? '23:59' : thaiClock(end);
		if (choosingEnd && start && day >= thaiDay(start)) {
			form.ends_at = fromThai(day, e);
			choosingEnd = false;
		} else {
			set(fromThai(day, s), fromThai(day, e));
			choosingEnd = true;
		}
		shift = day.slice(0, 7);
	}

	// Other ceremonies, so the editor sees a clash before saving.
	let others = $state<EventItem[]>([]);
	$effect(() => {
		const own = id;
		api
			.get<{ items?: EventItem[] }>(`/api/v1/admin/events?page=1&limit=100&from=${new Date().getFullYear() - 1}-01-01`)
			.then((x) => (others = (x.items ?? []).filter((e) => String(e.id) !== own && e.date_status !== 'pending' && !e.cancelled)))
			.catch(() => {});
	});
	const on = (day: string) => others.filter((e) => thaiDay(e.starts_at) <= day && thaiDay(e.ends_at) >= day);
	const inView = $derived(others.filter((e) => thaiDay(e.starts_at).slice(0, 7) <= view && thaiDay(e.ends_at).slice(0, 7) >= view));
	const clash = $derived(
		start && end && status !== 'pending' && !form.cancelled ? others.filter((e) => thaiDay(e.starts_at) <= thaiDay(end) && thaiDay(e.ends_at) >= thaiDay(start)) : []
	);

	// 24-hour lists: the browser's own time box shows AM/PM on many computers.
	const two = (n: number) => String(n).padStart(2, '0');
	const hours = Array.from({ length: 24 }, (_, i) => two(i));
	const minutes = (now: string) => [...new Set([...Array.from({ length: 12 }, (_, i) => two(i * 5)), now])].sort();
	function setClock(which: 'starts_at' | 'ends_at', clock: string) {
		form[which] = fromThai(thaiDay(String(form[which])), clock);
	}
	function setAllDay(on: boolean) {
		form.all_day = on;
		if (start && end) set(fromThai(thaiDay(start), on ? '00:00' : '08:00'), fromThai(thaiDay(end), on ? '23:59' : '17:00'));
	}
	let known: [string, string] | null = null; // the months an event had before its status was changed
	function setStatus(s: DateStatus) {
		const was = status;
		if (s === was) return;
		form.date_status = s;
		if (s === 'pending') {
			form.all_day = true;
			const from = start || new Date().toISOString();
			if (!start && known) set(...known);
			else setMonths(thaiDay(from).slice(0, 7), thaiDay(end || from).slice(0, 7));
		} else if (was === 'pending' && start) {
			// Only the month was known, so the day has to be chosen; nothing may stand in for it.
			shift = thaiDay(start).slice(0, 7);
			choosingEnd = false;
			known = [start, end];
			set('', '');
		}
	}
	function setMonths(a: string, b: string) {
		if (b < a) b = a;
		const last = new Date(Date.UTC(+b.slice(0, 4), +b.slice(5, 7), 0)).toISOString().slice(0, 10);
		set(fromThai(`${a}-01`, '00:00'), fromThai(last, '23:59'));
	}

	const thisYear = new Date().getFullYear();
	const months = $derived.by(() => {
		const all = new Set<string>();
		for (let i = 0; i < 36; i++) all.add(new Date(Date.UTC(thisYear, i, 1)).toISOString().slice(0, 7));
		if (start) all.add(thaiDay(start).slice(0, 7));
		if (end) all.add(thaiDay(end).slice(0, 7));
		return [...all].sort();
	});
	const monthName = (m: string) => new Intl.DateTimeFormat('th-TH', { month: 'long', year: 'numeric', timeZone: 'UTC' }).format(new Date(`${m}-01`));

	const summary = $derived(start && end ? eventDays(form as unknown as EventDates, 'th') : '');
	const clock = $derived(summary ? eventClock(form as unknown as EventDates) : '');
	const problem = $derived.by(() => {
		if (!start || !end) return '';
		if (Date.parse(end) < Date.parse(start)) return 'เวลาเลิกอยู่ก่อนเวลาเริ่ม';
		if (Date.parse(end) < Date.now()) return 'วันนี้ผ่านไปแล้ว งานจะไม่ขึ้นในรายการ “กำลังจะมาถึง” ตรวจปีอีกครั้ง';
		const len = (Date.parse(end) - Date.parse(start)) / DAY;
		if (status !== 'pending' && len > 14) return `งานนี้ยาว ${Math.ceil(len)} วัน ตรวจวันสิ้นสุดอีกครั้ง`;
		return '';
	});
</script>

<fieldset class="ed" class:invalid data-field="starts_at">
	<legend>วันจัดงาน *{#if invalid}<em>กรุณาเลือกวัน</em>{/if}</legend>

	<div class="opts" role="radiogroup" aria-label="สถานะวัน">
		{#each options as o (o.value)}
			<label class:on={status === o.value}>
				<input type="radio" name="date_status" checked={status === o.value} onchange={() => setStatus(o.value)} />
				<span><strong>{o.label}</strong><small>{o.hint}</small></span>
			</label>
		{/each}
	</div>

	{#if status === 'pending'}
		<div class="row">
			<label>ตั้งแต่เดือน
				<select value={start ? thaiDay(start).slice(0, 7) : ''} onchange={(e) => setMonths(e.currentTarget.value, end ? thaiDay(end).slice(0, 7) : e.currentTarget.value)}>
					{#each months as m (m)}<option value={m}>{monthName(m)}</option>{/each}
				</select>
			</label>
			<label>ถึงเดือน
				<select value={end ? thaiDay(end).slice(0, 7) : ''} onchange={(e) => {
					// An end before the start moves the start along, so the lists always show what is stored.
					const [a, b] = [start ? thaiDay(start).slice(0, 7) : '', e.currentTarget.value];
					setMonths(!a || b < a ? b : a, b);
				}}>
					{#each months as m (m)}<option value={m}>{monthName(m)}</option>{/each}
				</select>
			</label>
		</div>
	{:else}
		<div class="pickrow">
			<div class="cal">
				<div class="ctop">
					<button type="button" class="nav" onclick={() => turn(-1)} aria-label="เดือนก่อนหน้า"><ChevronLeft size={18} /></button>
					<select aria-label="เดือน" value={vm} onchange={(e) => (shift = `${vy}-${two(Number(e.currentTarget.value))}`)}>
						{#each THAI_MONTHS as m, i (m)}<option value={i + 1}>{m}</option>{/each}
					</select>
					<select aria-label="ปี พ.ศ." value={vy} onchange={(e) => (shift = `${e.currentTarget.value}-${two(vm)}`)}>
						{#each years as y (y)}<option value={y}>{y + 543}</option>{/each}
					</select>
					<button type="button" class="nav" onclick={() => turn(1)} aria-label="เดือนถัดไป"><ChevronRight size={18} /></button>
				</div>
				<div class="days">
					{#each ['อา', 'จ', 'อ', 'พ', 'พฤ', 'ศ', 'ส'] as w (w)}<span class="wd">{w}</span>{/each}
					{#each cells as d (d)}
						{@const sel = start !== '' && end !== '' && d >= thaiDay(start) && d <= thaiDay(end)}
						{@const busy = on(d)}
						<button
							type="button"
							class:out={d.slice(0, 7) !== view}
							class:sel
							class:first={sel && d === thaiDay(start)}
							class:last={sel && d === thaiDay(end)}
							class:today={d === today}
							aria-pressed={sel}
							aria-label="{Number(d.slice(8))} {THAI_MONTHS[Number(d.slice(5, 7)) - 1]} {Number(d.slice(0, 4)) + 543}{busy.length ? ` มีงาน ${busy.map((e) => e.title.th).join(', ')}` : ''}"
							title={busy.map((e) => e.title.th).join('\n') || undefined}
							onclick={() => pick(d)}>{Number(d.slice(8))}{#if busy.length}<i aria-hidden="true"></i>{/if}</button
						>
					{/each}
				</div>
			</div>
			<div class="side">
				<p class="hint">{!start ? 'กดวันเริ่มงานในปฏิทิน' : choosingEnd ? 'งานหลายวัน กดวันสุดท้ายต่อได้เลย งานวันเดียวไม่ต้องกดเพิ่ม' : 'กดวันใหม่เพื่อเลือกอีกครั้ง'}</p>
				<label class="check"><input type="checkbox" checked={allDay} onchange={(e) => setAllDay(e.currentTarget.checked)} /> ยังไม่ประกาศเวลา</label>
				{#if !allDay && start && end}
					{#each [['starts_at', 'เวลาเริ่ม', thaiClock(start)], ['ends_at', 'เวลาเลิก', thaiClock(end)]] as const as [key, label, now] (key)}
						<div class="time">
							<span>{label}</span>
							<select aria-label="{label} ชั่วโมง" value={now.slice(0, 2)} onchange={(e) => setClock(key, `${e.currentTarget.value}:${now.slice(3)}`)}>
								{#each hours as h (h)}<option>{h}</option>{/each}
							</select>
							:
							<select aria-label="{label} นาที" value={now.slice(3)} onchange={(e) => setClock(key, `${now.slice(0, 2)}:${e.currentTarget.value}`)}>
								{#each minutes(now.slice(3)) as m (m)}<option>{m}</option>{/each}
							</select>
							น.
						</div>
					{/each}
				{/if}
				{#if inView.length}
					<div class="busy">
						<strong><i aria-hidden="true"></i>งานอื่นในเดือนนี้</strong>
						{#each inView as e (e.id)}<span>{eventDays(e, 'th')} · {e.title.th}</span>{/each}
					</div>
				{/if}
			</div>
		</div>
	{/if}

	<label class="cancel" class:on={Boolean(form.cancelled)}>
		<input type="checkbox" checked={Boolean(form.cancelled)} onchange={(e) => (form.cancelled = e.currentTarget.checked)} />
		<span><strong>งานนี้ถูกยกเลิก</strong><small>งานยังอยู่ในปฏิทินวันเดิมและขึ้นว่า “ยกเลิกแล้ว” ถ้าจัดวันใหม่ ให้สร้างงานใหม่</small></span>
	</label>
	{#if summary}
		<p class="sum">หน้าเว็บจะแสดง: <strong>{summary}{clock ? ` เวลา ${clock} น.` : ''}{form.cancelled ? ' (ยกเลิกแล้ว)' : ''}</strong></p>
	{/if}
	{#if clash.length}<p class="warn" role="status">วันตรงกับงานอื่น: {clash.map((e) => e.title.th).join(', ')} (บันทึกได้ตามปกติ)</p>{/if}
	{#if problem}<p class="warn" role="alert">{problem}</p>{/if}
</fieldset>

<style>
	.ed {
		display: grid;
		gap: 14px;
		margin: 0;
		padding: 16px;
		border: 1px solid #d1d5db;
		border-radius: 12px;
		min-width: 0;
	}
	.ed.invalid {
		border-color: var(--danger);
	}
	legend {
		padding: 0 6px;
		font-weight: 600;
	}
	legend em {
		margin-left: 8px;
		color: var(--danger);
		font-style: normal;
		font-size: 13px;
	}
	.cancel {
		display: flex;
		gap: 10px;
		align-items: flex-start;
		padding: 12px;
		border: 1px solid #d1d5db;
		border-radius: 10px;
		cursor: pointer;
	}
	.cancel.on {
		border-color: var(--danger);
		background: #fef2f2;
	}
	.cancel span {
		display: grid;
		gap: 2px;
	}
	.cancel small {
		color: #4b5563;
	}
	.opts {
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(210px, 1fr));
		gap: 8px;
	}
	.opts label {
		display: flex;
		gap: 10px;
		align-items: flex-start;
		padding: 10px 12px;
		border: 1px solid #d1d5db;
		border-radius: 10px;
		cursor: pointer;
	}
	.opts label.on {
		border-color: var(--accent-strong);
		background: var(--bg-sunken);
	}
	.opts input {
		margin-top: 5px;
		width: auto;
		min-height: 0;
	}
	.opts span {
		display: grid;
	}
	.opts small {
		color: #4b5563;
		line-height: 1.5;
	}
	.row {
		display: flex;
		flex-wrap: wrap;
		gap: 12px;
	}
	.row label {
		display: grid;
		gap: 4px;
		flex: 1 1 160px;
		font-size: 14px;
	}
	.pickrow {
		display: grid;
		grid-template-columns: minmax(0, 370px) minmax(0, 1fr);
		gap: 12px 28px;
		align-items: start;
	}
	.cal {
		padding: 12px;
		border: 1px solid #d1d5db;
		border-radius: 10px;
	}
	.ctop {
		display: grid;
		grid-template-columns: 38px minmax(0, 1fr) 88px 38px;
		gap: 6px;
		margin-bottom: 8px;
	}
	.ctop select,
	.time select {
		width: auto;
		min-width: 0;
		min-height: 40px;
		padding: 4px 26px 4px 10px;
		background-position: right 8px center;
	}
	.nav {
		display: grid;
		place-items: center;
		height: 40px;
		padding: 0;
		border: 1px solid #d1d5db;
		border-radius: 8px;
		background: #fff;
		cursor: pointer;
	}
	.days {
		display: grid;
		grid-template-columns: repeat(7, minmax(0, 1fr));
		row-gap: 3px;
	}
	.wd {
		text-align: center;
		font-size: 13px;
		color: #4b5563;
	}
	.days button {
		position: relative;
		height: 42px;
		padding: 0;
		border: 0;
		border-radius: 8px;
		background: none;
		color: #111827;
		font: inherit;
		font-variant-numeric: tabular-nums;
		cursor: pointer;
	}
	.days button:hover {
		background: #f3f4f6;
	}
	.days .out {
		color: #9ca3af;
	}
	.days .today {
		box-shadow: inset 0 0 0 1.5px #9ca3af;
	}
	.days .sel,
	.days .sel:hover {
		border-radius: 0;
		background: #991b1b;
		color: #fff;
		font-weight: 700;
	}
	.days .first {
		border-top-left-radius: 8px;
		border-bottom-left-radius: 8px;
	}
	.days .last {
		border-top-right-radius: 8px;
		border-bottom-right-radius: 8px;
	}
	.days i,
	.busy i {
		width: 7px;
		height: 7px;
		border-radius: 50%;
		background: #d97706;
	}
	.days i {
		position: absolute;
		bottom: 4px;
		left: calc(50% - 3.5px);
	}
	.days .sel i {
		background: #fde68a;
	}
	.side {
		display: grid;
		gap: 12px;
	}
	.hint {
		margin: 0;
		color: #4b5563;
	}
	.time {
		display: flex;
		align-items: center;
		gap: 8px;
	}
	.time span {
		min-width: 68px;
	}
	.time select {
		width: 76px;
	}
	.busy {
		display: grid;
		gap: 4px;
		font-size: 14px;
		line-height: 1.5;
	}
	.busy i {
		display: inline-block;
		margin-right: 8px;
	}
	@media (max-width: 760px) {
		.ed {
			padding: 12px 10px;
		}
		.pickrow {
			grid-template-columns: minmax(0, 1fr);
		}
		.cal {
			padding: 8px;
		}
		.opts label {
			padding: 8px 10px;
		}
		.opts label:not(.on) small {
			display: none;
		}
	}
	.check {
		display: flex;
		gap: 8px;
		align-items: center;
	}
	.check input {
		width: auto;
		min-height: 0;
	}
	.sum,
	.warn {
		margin: 0;
	}
	.warn {
		color: #92400e;
		background: #fef3c7;
		border-radius: 8px;
		padding: 8px 12px;
	}
</style>
