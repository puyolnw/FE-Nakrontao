<script lang="ts">
	// A day in the Buddhist calendar and a 24-hour time, in Thai time. Built from lists, so the value is
	// always complete: the browser's own box reports "empty" while half filled, which used to publish at once.
	import { fromThai, thaiClock, thaiDay } from '#lib/event-date.ts';

	let { value, label, past = false, onchange }: { value: string | null; label: string; /** Past dates make sense (news). */ past?: boolean; onchange: (iso: string | null) => void } = $props();

	const two = (n: number) => String(n).padStart(2, '0');
	const day = $derived(value ? thaiDay(value) : '');
	const clock = $derived(value ? thaiClock(value) : '08:00');
	const [y, m, d] = $derived(day.split('-').map(Number));
	const daysIn = (yy: number, mm: number) => new Date(Date.UTC(yy, mm, 0)).getUTCDate();
	const months = Array.from({ length: 12 }, (_, i) => new Intl.DateTimeFormat('th-TH', { month: 'long', timeZone: 'UTC' }).format(new Date(Date.UTC(2024, i, 1))));
	const thisYear = Number(thaiDay(Date.now()).slice(0, 4));
	const years = $derived([...new Set([y, ...Array.from({ length: past ? 12 : 6 }, (_, i) => thisYear + 5 - i)])].filter(Boolean).sort());
	const minutes = $derived([...new Set([...Array.from({ length: 12 }, (_, i) => two(i * 5)), clock.slice(3)])].sort());

	function put(yy: number, mm: number, dd: number, at = clock) {
		onchange(fromThai(`${yy}-${two(mm)}-${two(Math.min(dd, daysIn(yy, mm)))}`, at));
	}
	const begin = () => onchange(past ? new Date().toISOString() : fromThai(thaiDay(Date.now() + 864e5), '08:00'));
	const early = $derived(!past && value !== null && value !== '' && Date.parse(value) <= Date.now());
</script>

{#if value}
	<div class="row" role="group" aria-label={label}>
		<select aria-label="วันที่" value={d} onchange={(e) => put(y, m, Number(e.currentTarget.value))}>
			{#each Array.from({ length: daysIn(y, m) }, (_, i) => i + 1) as n (n)}<option value={n}>{n}</option>{/each}
		</select>
		<select aria-label="เดือน" value={m} onchange={(e) => put(y, Number(e.currentTarget.value), d)}>
			{#each months as name, i (name)}<option value={i + 1}>{name}</option>{/each}
		</select>
		<select aria-label="ปี พ.ศ." value={y} onchange={(e) => put(Number(e.currentTarget.value), m, d)}>
			{#each years as n (n)}<option value={n}>{n + 543}</option>{/each}
		</select>
		<span class="time">
			<select aria-label="ชั่วโมง" value={clock.slice(0, 2)} onchange={(e) => put(y, m, d, `${e.currentTarget.value}:${clock.slice(3)}`)}>
				{#each Array.from({ length: 24 }, (_, i) => two(i)) as h (h)}<option>{h}</option>{/each}
			</select>:<select aria-label="นาที" value={clock.slice(3)} onchange={(e) => put(y, m, d, `${clock.slice(0, 2)}:${e.currentTarget.value}`)}>
				{#each minutes as n (n)}<option>{n}</option>{/each}
			</select> น.
		</span>
		<button type="button" class="btn quiet small" onclick={() => onchange(null)}>ล้างวันเวลา</button>
	</div>
	{#if early}<p class="warn" role="status">เวลานี้ผ่านไปแล้ว กดเผยแพร่แล้วจะแสดงบนเว็บทันที</p>{/if}
{:else}
	<button type="button" class="btn quiet small start" onclick={begin}>{past ? 'กำหนดวันเอง' : 'ตั้งวันเวลา'}</button>
{/if}

<style>
	.row {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 8px;
	}
	select {
		width: auto;
		min-height: 44px;
	}
	.time {
		display: inline-flex;
		align-items: center;
		gap: 6px;
	}
	.start {
		justify-self: start;
		min-height: 44px;
	}
	.warn {
		margin: 0;
		color: #92400e;
		font-size: 14px;
	}
</style>
