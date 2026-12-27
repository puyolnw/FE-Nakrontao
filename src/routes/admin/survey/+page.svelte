<script lang="ts">
	import { session } from '#lib/admin/session.svelte.ts';
	import { qs } from '#lib/api.ts';
	import { resource } from '#lib/resource.svelte.ts';
	import DateRange from '#lib/admin/DateRange.svelte';
	import Status from '#lib/components/Status.svelte';
	import type { I18n } from '#lib/types.ts';

	interface Stat {
		id: number;
		section: string;
		text: I18n;
		n: number;
		mean: number;
		sd: number;
		level: string;
		distribution: number[];
	}
	let from = $state('2026-01-01');
	let to = $state(new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 10));
	const stats = resource<Stat[]>(() => `/api/v1/admin/survey-report${qs({ from, to })}`);
	const comments = resource<{ id: number; created_at: string; lang: string; comment: string }[]>(() =>
		session.user?.role === 'admin' ? `/api/v1/admin/survey-comments${qs({ from, to })}` : null
	);
	const levels: Record<string, string> = { highest: 'มากที่สุด', high: 'มาก', moderate: 'ปานกลาง', low: 'น้อย', lowest: 'น้อยที่สุด' };
	const sections: Record<string, string> = { satisfaction: 'ความพึงพอใจ', usability: 'ความสะดวกในการใช้งาน', ai_quality: 'คุณภาพข้อมูลและ AI' };
	const grouped = $derived(Object.keys(sections).map((s) => ({ s, rows: (stats.data ?? []).filter((x) => x.section === s) })).filter((g) => g.rows.length));
	const overall = (rows: Stat[]) => {
		const n = rows.reduce((a, r) => a + r.n, 0);
		return n ? rows.reduce((a, r) => a + r.mean * r.n, 0) / n : 0;
	};
</script>

<h1>ผลแบบประเมิน</h1>
<p class="muted small">มาตราส่วน 5 ระดับ · ค่าเฉลี่ย (x̄) และส่วนเบี่ยงเบนมาตรฐาน (S.D.) · เกณฑ์แปลผล Best (1977)</p>
<div class="range">
	<DateRange bind:from bind:to />
	<a class="btn quiet small" href="/api/v1/admin/export/survey-summary{qs({ from, to })}">ส่งออกสรุป CSV</a>
	{#if session.user?.role === 'admin'}<a class="btn quiet small" href="/api/v1/admin/export/survey{qs({ from, to })}">ส่งออกคำตอบดิบ CSV</a>{/if}
</div>

<Status loading={stats.loading} error={stats.error} code={stats.code} retry={stats.reload} empty={stats.data?.length === 0} />
{#each grouped as g (g.s)}
	<h2>{sections[g.s]} <span class="muted small">x̄ รวม {overall(g.rows).toFixed(2)}</span></h2>
	<div class="scroll">
		<table class="data">
			<thead>
				<tr><th>ข้อคำถาม</th><th class="num-cell">n</th><th class="num-cell">x̄</th><th class="num-cell">S.D.</th><th>ระดับ</th><th>การกระจาย 1→5</th></tr>
			</thead>
			<tbody>
				{#each g.rows as r (r.id)}
					<tr>
						<td>{r.text.th}</td>
						<td class="num-cell" data-label="n">{r.n}</td>
						<td class="num-cell" data-label="x̄">{r.mean.toFixed(2)}</td>
						<td class="num-cell" data-label="S.D.">{r.sd.toFixed(2)}</td>
						<td>{r.n ? levels[r.level] : '—'}</td>
						<td>
							<span class="dist">
								{#each r.distribution as c, i (i)}
									<span style:flex-grow={c || 0.0001} class="s{i + 1}" title="{i + 1}: {c}"></span>
								{/each}
							</span>
						</td>
					</tr>
				{/each}
			</tbody>
		</table>
	</div>
{/each}

{#if session.user?.role === 'admin'}
	<h2>ข้อเสนอแนะจากผู้ตอบ <span class="muted small">{comments.data?.length ?? 0} รายการ (แสดงล่าสุดไม่เกิน 200)</span></h2>
	<Status loading={comments.loading} error={comments.error} code={comments.code} retry={comments.reload} empty={comments.data?.length === 0} />
	<ul class="comments">
		{#each comments.data ?? [] as c (c.id)}
			<li>{c.comment}<br /><span class="muted small">{new Date(c.created_at).toLocaleString('th-TH', { dateStyle: 'medium', timeStyle: 'short' })}</span></li>
		{/each}
	</ul>
{/if}

<style>
	.comments {
		display: grid;
		gap: var(--space-2);
		margin: 0;
		padding: 0;
		list-style: none;
	}
	.comments li {
		padding: 10px 14px;
		border: 1px solid var(--line);
		border-radius: 8px;
		white-space: pre-line;
		overflow-wrap: anywhere;
	}
	h1 {
		font-size: var(--text-h3);
	}
	h2 {
		font-size: var(--text-lead);
		margin-top: var(--space-6);
	}
	.range {
		display: flex;
		flex-wrap: wrap;
		gap: var(--space-2);
		align-items: end;
		margin-bottom: var(--space-4);
	}
	.scroll {
		overflow-x: auto;
	}
	.dist {
		display: flex;
		width: 160px;
		height: 12px;
		background: var(--bg-sunken);
	}
	.dist span {
		flex-basis: 0;
	}
	.s1 {
		background: #b2182b;
	}
	.s2 {
		background: #ef8a62;
	}
	.s3 {
		background: #d1d5db;
	}
	.s4 {
		background: #67a9cf;
	}
	.s5 {
		background: #2166ac;
	}
	/* Phones: a card per question instead of a table that runs off the screen. */
	@media (max-width: 720px) {
		.range {
			display: grid;
			grid-template-columns: 1fr 1fr;
		}
		.range :global(input) {
			width: 100%;
			min-width: 0;
			padding-inline: 8px;
			box-sizing: border-box;
		}
		.range :global(.btn) {
			min-height: 44px;
			justify-content: center;
		}
		.scroll table,
		.scroll tbody {
			display: grid;
			gap: 10px;
		}
		.scroll thead {
			display: none;
		}
		.scroll tr {
			display: flex;
			flex-wrap: wrap;
			gap: 6px 16px;
			padding: 12px;
			border: 1px solid #e5e7eb;
			border-radius: 12px;
			background: #ffffff;
		}
		.scroll td {
			padding: 0;
			border: 0 !important;
		}
		.scroll td:first-child,
		.scroll td:last-child {
			flex: 1 0 100%;
		}
		.scroll td:first-child {
			font-weight: 600;
		}
		.scroll td[data-label]::before {
			content: attr(data-label) ' ';
			color: #6b7280;
		}
		.dist {
			width: 100%;
		}
	}
</style>
