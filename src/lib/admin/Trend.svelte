<script lang="ts">
	// Daily series as a column chart; one column per day, value on hover. Labels are HTML, so they stay
	// readable however narrow the chart gets.
	let { rows, name = 'จำนวนการเปิดหน้ารายวัน', empty = 'ไม่มีการเปิดหน้าในช่วงนี้' }: { rows: { key: string; count: number }[]; name?: string; empty?: string } = $props();
	const h = 140;
	const top = $derived(Math.max(0, ...rows.map((r) => r.count)));
	const max = $derived(Math.max(1, top));
	const day = (k: string) => new Date(k + 'T00:00').toLocaleDateString('th-TH', { day: 'numeric', month: 'short', year: '2-digit' });
</script>

<div class="trend">
	<p class="max">{top ? `สูงสุด ${top.toLocaleString()} ครั้ง/วัน` : empty}</p>
	<svg viewBox="0 0 {Math.max(1, rows.length)} {h}" preserveAspectRatio="none" role="img" aria-label={name}>
		{#each rows as r, i (r.key)}
			<rect x={i + 0.1} y={h - (r.count / max) * h} width="0.8" height={(r.count / max) * h}>
				<title>{day(r.key)}: {r.count.toLocaleString()}</title>
			</rect>
		{/each}
	</svg>
	{#if rows.length}<p class="ends"><span>{day(rows[0].key)}</span><span>{day(rows[rows.length - 1].key)}</span></p>{/if}
</div>

<style>
	svg {
		width: 100%;
		height: 140px;
		display: block;
		border-bottom: 1px solid var(--line-strong);
	}
	rect {
		fill: var(--accent);
	}
	rect:hover {
		fill: var(--fg);
	}
	p {
		margin: 0;
		max-width: none;
		font-size: 14px;
		color: var(--fg-muted);
	}
	.max {
		text-align: right;
		margin-bottom: 6px;
	}
	.ends {
		display: flex;
		justify-content: space-between;
		margin-top: 6px;
	}
</style>
