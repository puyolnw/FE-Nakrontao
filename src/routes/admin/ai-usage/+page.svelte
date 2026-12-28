<script lang="ts">
	import Bars from '#lib/admin/Bars.svelte';
	import DateRange from '#lib/admin/DateRange.svelte';
	import Trend from '#lib/admin/Trend.svelte';
	import Status from '#lib/components/Status.svelte';
	import { api, ApiError, qs } from '#lib/api.ts';
	import { catName } from '#lib/admin/labels.ts';
	import Download from '@lucide/svelte/icons/download';
	import { resource } from '#lib/resource.svelte.ts';

	interface Row {
		day: string;
		kind: string;
		model: string;
		calls: number;
		failed: number;
		tokens_in: number;
		tokens_out: number;
		baht: number;
		priced: boolean;
		free: boolean;
		saved: number;
	}
	interface Usage {
		today: string;
		first_day: string;
		daily_cap: number;
		mode: string;
		free_model: string;
		paid_model: string;
		has_free: boolean;
		options: { id: string; name: string; note: string; free: boolean; in: number; out: number }[];
		credit: { baht: number; since: string; rate: number };
		spent: number;
		free_down: boolean;
		free_rests_until: string;
		free_questions: number;
		paid_questions: number;
		rows: Row[];
	}
	interface Group {
		key: string;
		questions: number;
		answered: number;
		general: number;
		partial: number;
		off_topic: number;
		no_source: number;
		screened: number;
		helpful: number;
		unhelpful: number;
		median_ms: number;
		p95_ms: number;
		avg_tokens_in: number;
		avg_tokens_out: number;
	}
	interface Report {
		by_model: Group[];
		by_lang: Group[];
		by_category: Group[];
		by_hour: Group[];
		by_prompt: Group[];
		by_day: Group[];
		calls_since: string | null;
		calls: { kind: string; model: string; error: string; calls: number; median_ms: number; p95_ms: number }[];
		cited: { doc: string; title: string; count: number }[];
		unanswered: { at: string; lang: string; question: string; partial: boolean }[];
		sessions: number;
		multi_question_sessions: number;
		older_questions: number;
	}
	const langs: Record<string, string> = { th: 'ไทย', zh: 'จีน', en: 'อังกฤษ' };
	const problems: Record<string, string> = {
		quota: 'โควตาหมด',
		timeout: 'บริการตอบช้าเกินไป',
		cancelled: 'ผู้ถามออกไปก่อนได้คำตอบ',
		network: 'ต่อกับบริการ AI ไม่ได้',
		bad_reply: 'คำตอบจากบริการอ่านไม่ได้',
		busy: 'มีคนถามพร้อมกันมากเกินไป',
		visitor_limit: 'ผู้ถามใช้ครบจำนวนต่อวัน',
		site_limit: 'ทั้งเว็บใช้ครบจำนวนต่อวัน'
	};
	const kinds: Record<string, string> = { chat: 'ผู้ช่วย AI ตอบคำถาม', translate: 'แปลภาษาในหลังบ้าน', search: 'ค้นหาบทความให้ผู้ช่วย' };

	const usage = resource<Usage>(() => '/api/v1/admin/ai-usage');
	const u = $derived(usage.data);
	const bangkokDay = (back = 0) => new Date(Date.now() + 7 * 3600e3 - back * 86400e3).toISOString().slice(0, 10);
	let from = $state(bangkokDay(29));
	let to = $state(bangkokDay());
	const report = resource<Report>(() => `/api/v1/admin/ai-usage/report${qs({ from, to })}`);
	const rep = $derived(report.data);
	const exportUrl = (kind: string) => `/api/v1/admin/ai-usage/export/${kind}${qs({ from, to })}`;
	let picked = $state(0); // redraws the date fields after a shortcut
	function lastDays(n: number) {
		from = bangkokDay(n - 1);
		to = bangkokDay();
		picked++;
	}
	const tabs = [
		['overview', 'ภาพรวม'],
		['quality', 'คุณภาพคำตอบ'],
		['gaps', 'สิ่งที่ควรแก้'],
		['settings', 'ตั้งค่า AI และเครดิต'],
		['files', 'ไฟล์สำหรับวิจัย']
	] as const;
	let tab = $state<(typeof tabs)[number][0]>('overview');
	const outcomes = [
		['answered', 'ตอบจากบทความ'],
		['general', 'ตอบจากความรู้ทั่วไป'],
		['partial', 'มีบทความ แต่ขาดรายละเอียด'],
		['no_source', 'ไม่มีบทความเรื่องนี้'],
		['screened', 'คำถามต้องห้าม'],
		['off_topic', 'คำถามนอกเรื่อง']
	] as const;

	const num = (n: number) => n.toLocaleString('th-TH');
	const baht = (n: number) => (n > 0 && n < 0.01 ? 'น้อยกว่า 0.01' : n.toLocaleString('th-TH', { minimumFractionDigits: 2, maximumFractionDigits: 2 }));
	const thaiDate = (d: string) => new Date(`${d}T12:00:00`).toLocaleDateString('th-TH', { day: 'numeric', month: 'short', year: 'numeric' });
	const sum = (rows: Row[]) =>
		rows.reduce((a, r) => ({ calls: a.calls + r.calls, failed: a.failed + r.failed, tokens: a.tokens + r.tokens_in + r.tokens_out, baht: a.baht + r.baht }), { calls: 0, failed: 0, tokens: 0, baht: 0 });

	const today = $derived(sum(u?.rows.filter((r) => r.day === u.today) ?? []));
	const month = $derived(sum(u?.rows.filter((r) => r.day.slice(0, 7) === u.today.slice(0, 7)) ?? []));
	const shown = $derived(u ? u.rows.filter((r) => r.day >= from && r.day <= to) : []);
	const total = $derived(sum(shown));
	const byModel = $derived(
		[...new Set(shown.map((r) => r.model))]
			.map((model) => {
				const rows = shown.filter((r) => r.model === model);
				return { model, free: rows[0].free, saved: rows.reduce((a, r) => a + r.saved, 0), ...sum(rows) };
			})
			.sort((a, b) => b.calls - a.calls)
	);
	const saved = $derived(byModel.reduce((a, m) => a + m.saved, 0));
	const modelName = (id: string) => {
		const base = id.replace(' (free)', '');
		if (!base) return 'ไม่ได้เรียก AI';
		const name = base === 'gemini-embedding-001' ? 'ตัวค้นหาบทความ' : (u?.options.find((o) => o.id === base)?.name ?? base);
		return id === base ? name : `${name} (ฟรี)`;
	};
	const paidName = $derived(u ? modelName(u.paid_model) + (u.paid_model === u.free_model ? ' (จ่ายเงิน)' : '') : '');
	const share = (n: number, all: number) => (all ? `${Math.round((n / all) * 100)}%` : '—');
	const secs = (ms: number) => (ms ? (ms / 1000).toFixed(1) : '—');
	const problemRows = $derived(rep?.calls.filter((c) => c.error) ?? []);
	const speedRows = $derived(rep?.calls.filter((c) => !c.error) ?? []);
	const questions = $derived(rep?.by_lang.reduce((a, g) => a + g.questions, 0) ?? 0);
	// Average size of one answer, to show what each model would cost for this site's own questions.
	const perAnswer = $derived.by(() => {
		const rows = rep?.by_model.filter((g) => g.key) ?? [];
		const n = rows.reduce((a, g) => a + g.questions, 0);
		return n ? { in: rows.reduce((a, g) => a + g.avg_tokens_in * g.questions, 0) / n, out: rows.reduce((a, g) => a + g.avg_tokens_out * g.questions, 0) / n } : { in: 3500, out: 500 };
	});
	const answerCost = (o: Usage['options'][number]) => ((o.in * perAnswer.in + o.out * perAnswer.out) / 1e6) * (u?.credit.rate ?? 34);
	const byKind = $derived(Object.keys(kinds).map((k) => ({ kind: k, ...sum(shown.filter((r) => r.kind === k)) })));
	const daily = $derived.by(() => {
		const out: { key: string; count: number }[] = [];
		for (const d = new Date(`${from}T00:00:00Z`); d.toISOString().slice(0, 10) <= to && out.length < 400; d.setUTCDate(d.getUTCDate() + 1)) {
			const key = d.toISOString().slice(0, 10);
			out.push({ key, count: rep?.by_day.find((g) => g.key === key)?.questions ?? 0 });
		}
		return out;
	});
	const hours = $derived(Array.from({ length: 24 }, (_, h) => String(h).padStart(2, '0')).map((key) => ({ key, count: rep?.by_hour.find((g) => g.key === key)?.questions ?? 0 })));
	const all = $derived((rep?.by_lang ?? []).reduce((a, g) => ({ onTopic: a.onTopic + g.questions - g.off_topic - g.screened, answered: a.answered + g.answered + g.general, helpful: a.helpful + g.helpful, votes: a.votes + g.helpful + g.unhelpful }), { onTopic: 0, answered: 0, helpful: 0, votes: 0 }));
	const unpriced = $derived([...new Set(shown.filter((r) => !r.priced).map((r) => r.model))]);
	const hasCredit = $derived(Boolean(u?.credit.since));
	const left = $derived(u ? u.credit.baht - u.spent : 0);

	const low = $derived(hasCredit && u !== null && left <= u.credit.baht * 0.2);
	/** What a failed call meant for the person asking. */
	const outcomeOf = (c: Report['calls'][number]) => (c.error === 'cancelled' ? 'ผู้ถามออกไปก่อน' : c.model.endsWith(' (free)') ? 'ส่งต่อให้ตัวจ่ายเงิน' : c.kind === 'chat' ? 'ผู้ถามไม่ได้คำตอบจาก AI' : 'งานนั้นไม่สำเร็จ');
	function moveTab(e: KeyboardEvent) {
		const at = tabs.findIndex(([id]) => id === tab);
		const to = { ArrowRight: at + 1, ArrowLeft: at - 1, Home: 0, End: tabs.length - 1 }[e.key];
		if (to === undefined) return;
		e.preventDefault();
		tab = tabs[(to + tabs.length) % tabs.length][0];
		document.getElementById(`tab-${tab}`)?.focus();
	}
	const failedPaid = $derived(sum(u?.rows.filter((r) => r.day === u.today && !r.free) ?? []).failed);
	const paidAlways = $derived(!u?.has_free || u.mode === 'paid');
	let modeMsg = $state('');
	let modeErr = $state('');
	let switching = $state(false);
	async function setMode(change: { mode?: string; free_model?: string; paid_model?: string }) {
		if (!u) return;
		modeMsg = modeErr = '';
		switching = true;
		try {
			await api.put('/api/v1/admin/ai-usage/mode', { mode: u.mode, free_model: u.free_model, paid_model: u.paid_model, ...change });
			modeMsg = 'บันทึกแล้ว มีผลกับคำถามถัดไปทันที';
		} catch (e) {
			modeErr = e instanceof ApiError ? e.message : 'เปลี่ยนไม่สำเร็จ';
		} finally {
			switching = false;
			usage.reload();
		}
	}

	let form = $state({ baht: '', since: '', rate: '' });
	let msg = $state('');
	let err = $state('');
	let busy = $state(false);
	$effect(() => {
		if (u) form = { baht: u.credit.since ? String(u.credit.baht) : '', since: u.credit.since || u.today, rate: String(u.credit.rate) };
	});
	async function save(e: SubmitEvent) {
		e.preventDefault();
		msg = err = '';
		if (String(form.baht ?? '').trim() === '') {
			err = 'กรุณากรอกยอดเครดิต ถ้าหมดแล้วให้กรอก 0';
			return;
		}
		busy = true;
		try {
			await api.put('/api/v1/admin/ai-usage/credit', { baht: Number(form.baht), since: form.since, rate: Number(form.rate) || 0 });
			msg = 'บันทึกแล้ว';
			usage.reload();
		} catch (e) {
			err = e instanceof ApiError ? e.message : 'บันทึกไม่สำเร็จ';
		} finally {
			busy = false;
		}
	}
</script>

<div class="head">
	<div>
		<h1>การใช้ AI</h1>
		<p class="small muted">ค่าใช้จ่ายเป็นการประมาณจากราคาที่ Google ประกาศ ยอดจริงดูที่ <a href="https://aistudio.google.com/usage" target="_blank" rel="noopener noreferrer">Google AI Studio</a></p>
	</div>
	<div class="range">
		<button type="button" class="btn quiet small" onclick={() => lastDays(7)}>7 วัน</button>
		<button type="button" class="btn quiet small" onclick={() => lastDays(30)}>30 วัน</button>
		<button type="button" class="btn quiet small" onclick={() => lastDays(180)}>180 วัน</button>
		{#key picked}<DateRange bind:from bind:to />{/key}
	</div>
</div>
<Status loading={usage.loading && !u} error={usage.error} code={usage.code} retry={usage.reload} />

{#snippet outcomeBars(title: string, rows: Group[], name: (key: string) => string)}
	<section class="panel lux">
		<h2>{title}</h2>
		<ul class="legend">
			{#each outcomes as [key, text] (key)}<li><i class={key}></i>{text}</li>{/each}
		</ul>
		<ul class="stack">
			{#each rows as g (g.key)}
				<li>
					<span class="who">{name(g.key)}<small>{num(g.questions)} คำถาม</small></span>
					<span class="track">
						{#each outcomes as [key, text] (key)}
							{#if g[key]}<span class={key} style:flex-grow={g[key]} title="{text}: {num(g[key])} คำถาม ({share(g[key], g.questions)})">{#if g[key] / g.questions >= 0.14}{share(g[key], g.questions)}{/if}</span>{/if}
						{/each}
					</span>
				</li>
			{/each}
		</ul>
		<details>
			<summary>ดูตัวเลขทั้งหมด</summary>
		<div class="scroll tight">
			<table class="data">
				<thead>
					<tr><th></th><th class="n">คำถาม</th><th class="n">ตอบจากบทความ</th><th class="n">ความรู้ทั่วไป</th><th class="n">ขาดรายละเอียด</th><th class="n">ไม่มีบทความ</th><th class="n">ต้องห้าม</th><th class="n">นอกเรื่อง</th><th class="n">มีประโยชน์</th><th class="n">เวลากลาง (วิ)</th><th class="n">ช้าสุด 5% (วิ)</th><th class="n">token/คำตอบ</th></tr>
				</thead>
				<tbody>
					{#each rows as g (g.key)}
						<tr>
							<td>{name(g.key)}</td>
							<td class="n">{num(g.questions)}</td>
							<td class="n">{share(g.answered, g.questions)}</td>
							<td class="n">{share(g.general, g.questions)}</td>
							<td class="n">{share(g.partial, g.questions)}</td>
							<td class="n">{share(g.no_source, g.questions)}</td>
							<td class="n">{share(g.screened, g.questions)}</td>
							<td class="n">{share(g.off_topic, g.questions)}</td>
							<td class="n">{g.helpful + g.unhelpful ? `${share(g.helpful, g.helpful + g.unhelpful)} จาก ${num(g.helpful + g.unhelpful)}` : '—'}</td>
							<td class="n">{secs(g.median_ms)}</td>
							<td class="n">{secs(g.p95_ms)}</td>
							<td class="n">{num(Math.round(g.avg_tokens_in + g.avg_tokens_out))}</td>
						</tr>
					{/each}
				</tbody>
			</table>
		</div>
		</details>
	</section>
{/snippet}

{#if u}
	<dl class="stats">
		<div class="lux" class:low>
			<dt>เครดิตคงเหลือโดยประมาณ</dt>
			{#if hasCredit}
				<dd>{baht(Math.max(left, 0))} <small>บาท</small></dd>
				<span class="meter"><span style:width="{Math.min(100, Math.max(0, (left / (u.credit.baht || 1)) * 100))}%"></span></span>
				<span class="note">จาก {num(u.credit.baht)} บาท ณ {thaiDate(u.credit.since)}</span>
			{:else}
				<dd>—</dd>
				<span class="note">กรอกยอดในแท็บตั้งค่า</span>
			{/if}
		</div>
		<div class="lux"><dt>ค่าใช้จ่ายในช่วงที่เลือก</dt><dd>{baht(total.baht)} <small>บาท</small></dd><span class="note">วันนี้ {baht(today.baht)} · เดือนนี้ {baht(month.baht)}</span></div>
		<div class="lux"><dt>คำถามถึง AI</dt><dd>{num(questions)}</dd><span class="note">{num(rep?.sessions ?? 0)} การสนทนา · ถามต่อ {share(rep?.multi_question_sessions ?? 0, rep?.sessions ?? 0)}</span></div>
		<div class="lux"><dt>ตอบได้</dt><dd>{share(all.answered, all.onTopic)}</dd><span class="note">ไม่นับคำถามนอกเรื่องและต้องห้าม</span></div>
		<div class="lux"><dt>กด "มีประโยชน์"</dt><dd>{share(all.helpful, all.votes)}</dd><span class="note">จาก {num(all.votes)} คนที่กด</span></div>
	</dl>
	{#if low}<p class="error" role="alert">เครดิตเหลือน้อยกว่า 20% ควรตรวจยอดจริงและเติมก่อนหมด</p>{/if}
	{#if failedPaid}<p class="error" role="alert">วันนี้เรียก AI ตัวจ่ายเงินไม่สำเร็จ {num(failedPaid)} ครั้ง อาจใช้ครบโควตาหรือเครดิตหมด</p>{/if}

	<p class="now lux">
		<span>{#if paidAlways}ตอนนี้ใช้ <b>{modelName(u.paid_model)}</b> ทุกคำถาม{:else if u.free_down}ตัวฟรีหมดโควตาหรือขัดข้อง ตอนนี้ <b>{paidName}</b> ตอบแทนและหักเครดิต {u.free_rests_until ? `จะลองตัวฟรีใหม่ ${u.free_rests_until} น.` : 'คำถามถัดไปจะลองตัวฟรีก่อน'}{:else}ตอนนี้ใช้ตัวฟรี <b>{modelName(u.free_model)}</b> ก่อน หมดแล้วต่อด้วย <b>{paidName}</b>{/if}</span>
		<button type="button" class="btn quiet small" onclick={() => (tab = 'settings')}>เปลี่ยน model</button>
	</p>

	<div class="tabs" role="tablist" aria-label="ส่วนของรายงาน">
		{#each tabs as [id, text] (id)}
			<button type="button" role="tab" id="tab-{id}" aria-selected={tab === id} tabindex={tab === id ? 0 : -1} onkeydown={moveTab} aria-controls="panel" class:active={tab === id} onclick={() => (tab = id)}>{text}</button>
		{/each}
	</div>

	<div id="panel" role="tabpanel" aria-labelledby="tab-{tab}">
		{#if tab !== 'settings' && tab !== 'files'}
			<Status loading={report.loading && !rep} error={report.error} code={report.code} retry={report.reload} />
		{/if}
		{#if tab === 'overview'}
			<section class="panel lux">
				<h2>คำถามต่อวัน</h2>
				<Trend rows={daily} name="จำนวนคำถามรายวัน" empty="ไม่มีคำถามในช่วงนี้" />
			</section>
			<div class="cols">
				<section class="panel lux"><h2>ค่าใช้จ่ายแยกตาม model (บาท)</h2><Bars rows={byModel.filter((m) => m.baht > 0).sort((a, b) => b.baht - a.baht).map((m) => ({ key: m.model, count: m.baht }))} label={modelName} value={baht} /></section>
				<section class="panel lux"><h2>เวลาที่คนถาม</h2>
					{#if questions}
						<div class="hours" role="img" aria-label="จำนวนคำถามแยกตามชั่วโมง">
							{#each hours as h (h.key)}<span title="{h.key}:00–{h.key}:59 น. {num(h.count)} คำถาม"><i style:height="{(h.count / Math.max(1, ...hours.map((x) => x.count))) * 100}%"></i></span>{/each}
						</div>
						<p class="axis"><span>00:00</span><span>06:00</span><span>12:00</span><span>18:00</span><span>24:00</span></p>
					{:else}<p class="muted small">—</p>{/if}
				</section>
			</div>
			<section class="panel lux">
				<h2>การใช้แยกตาม model</h2>
				{#if shown.length}
		<div class="scroll">
			<table class="data">
				<thead><tr><th>model</th><th class="n">ครั้ง</th><th class="n">ไม่สำเร็จ</th><th class="n">token</th><th class="n">บาท</th></tr></thead>
				<tbody>
					{#each byModel as m (m.model)}
						<tr><td>{modelName(m.model)}</td><td class="n">{num(m.calls)}</td><td class="n">{num(m.failed)}</td><td class="n">{num(m.tokens)}</td><td class="n">{baht(m.baht)}</td></tr>
					{/each}
					<tr class="sum"><td>รวม</td><td class="n">{num(total.calls)}</td><td class="n">{num(total.failed)}</td><td class="n">{num(total.tokens)}</td><td class="n">{baht(total.baht)}</td></tr>
				</tbody>
			</table>
		</div>
		{#if saved > 0}<p class="small">ตัวฟรีช่วยประหยัดราว {baht(saved)} บาทในช่วงนี้</p>{/if}
				{:else}<p class="muted">ยังไม่มีการเรียก AI ในช่วงนี้</p>{/if}
			</section>
			<section class="panel lux">
				<h2>การใช้แยกตามงาน</h2>
				<div class="scroll">
					<table class="data">
						<thead><tr><th>ใช้ทำอะไร</th><th class="n">ครั้ง</th><th class="n">ไม่สำเร็จ</th><th class="n">token</th><th class="n">บาท</th></tr></thead>
						<tbody>
							{#each byKind as k (k.kind)}
								<tr><td>{kinds[k.kind]}</td><td class="n">{num(k.calls)}</td><td class="n">{num(k.failed)}</td><td class="n">{num(k.tokens)}</td><td class="n">{baht(k.baht)}</td></tr>
							{/each}
						</tbody>
					</table>
				</div>
			</section>
	{#if unpriced.length}<p class="error">ไม่มีราคาของ {unpriced.join(', ')} ในระบบ ค่าใช้จ่ายส่วนนี้จึงยังไม่รวม</p>{/if}
	<p class="small muted">
		{#if u.first_day}เริ่มนับ {thaiDate(u.first_day)} · {/if}จำกัดคำตอบทั้งเว็บ {num(u.daily_cap)} ครั้งต่อวัน · token ของการค้นหาเป็นค่าประมาณ
	</p>
		{:else if tab === 'quality' && rep}
			{#if questions}
				{@render outcomeBars('แยกตาม model', rep.by_model, modelName)}
				{@render outcomeBars('แยกตามภาษา', rep.by_lang, (k) => langs[k] ?? k)}
				{@render outcomeBars('แยกตามหมวดคำถาม', rep.by_category, catName)}
				{#if rep.by_prompt.length > 1}{@render outcomeBars('แยกตามรุ่นของคำสั่งที่ให้ AI (ล่าสุดก่อน)', rep.by_prompt, (k) => k)}{/if}
			{:else}
				<p class="panel lux muted">ยังไม่มีคำถามที่เก็บรายละเอียดในช่วงนี้</p>
			{/if}
			{#if rep.older_questions}<p class="small muted">มีอีก {num(rep.older_questions)} คำถามที่ถามก่อนเริ่มเก็บรายละเอียด จึงไม่รวมในส่วนนี้</p>{/if}
			{#if speedRows.length}
				<section class="panel lux">
					<h2>ความเร็วของบริการ AI</h2>
			<div class="scroll">
				<table class="data">
					<thead><tr><th>งาน</th><th>model</th><th class="n">สำเร็จ (ครั้ง)</th><th class="n">เวลากลาง (วินาที)</th><th class="n">ช้าสุด 5% (วินาที)</th></tr></thead>
					<tbody>
						{#each speedRows as c (c.kind + c.model)}
							<tr><td>{kinds[c.kind] ?? c.kind}</td><td>{modelName(c.model)}</td><td class="n">{num(c.calls)}</td><td class="n">{secs(c.median_ms)}</td><td class="n">{secs(c.p95_ms)}</td></tr>
						{/each}
					</tbody>
				</table>
			</div>
				</section>
			{/if}
		{:else if tab === 'gaps' && rep}
			<section class="panel lux">
				<h2>คำถามล่าสุดที่บทความยังตอบไม่ได้</h2>
				<p class="small muted">ใช้ดูว่าควรเขียนบทความหรือคำถามที่พบบ่อยเรื่องอะไรเพิ่ม</p>
				{#if rep.unanswered.length}
			<div class="scroll">
				<table class="data">
					<thead><tr><th>เวลา</th><th>ภาษา</th><th>คำถาม</th></tr></thead>
					<tbody>
						{#each rep.unanswered as q, i (i)}<tr><td class="when">{thaiDate(q.at.slice(0, 10))} {q.at.slice(11)} น.</td><td>{langs[q.lang] ?? q.lang}</td><td>{q.question}<small class="lack">{q.partial ? 'มีบทความเรื่องนี้ แต่ขาดรายละเอียดที่ถาม' : 'ยังไม่มีบทความเรื่องนี้'}</small></td></tr>{/each}
					</tbody>
				</table>
			</div>
				{:else}<p class="muted">ไม่มี</p>{/if}
			</section>
			<section class="panel lux">
				<h2>ครั้งที่เรียก AI ไม่สำเร็จ</h2>
		{#if problemRows.length}
			<div class="scroll">
				<table class="data">
					<thead><tr><th>สาเหตุ</th><th>ผลที่เกิดขึ้น</th><th>งาน</th><th>model</th><th class="n">ครั้ง</th></tr></thead>
					<tbody>
						{#each problemRows as c (c.kind + c.model + c.error)}
							<tr><td>{problems[c.error] ?? `บริการ AI ผิดพลาด (${c.error})`}</td><td>{outcomeOf(c)}</td><td>{kinds[c.kind] ?? c.kind}</td><td>{modelName(c.model)}</td><td class="n">{num(c.calls)}</td></tr>
						{/each}
					</tbody>
				</table>
			</div>
		{:else}
			<p class="muted">ไม่มี</p>
		{/if}

			</section>
			<section class="panel lux">
				<h2>บทความที่ AI อ้างอิงบ่อย</h2>
				<Bars rows={rep.cited.map((c) => ({ key: c.doc, count: c.count }))} label={(k) => rep.cited.find((c) => c.doc === k)?.title || k} />
			</section>
		{:else if tab === 'settings'}
	<section class="panel box lux">
		<h2>AI ที่ใช้ตอบและแปล</h2>
		<label class="mode" class:off={!u.has_free}>
			<input type="checkbox" role="switch" checked={paidAlways} disabled={switching || !u.has_free} onchange={(e) => setMode({ mode: e.currentTarget.checked ? 'paid' : 'free_first' })} />
			<span><strong>ใช้ตัวจ่ายเงินตลอด</strong><span class="small muted">เปิดเฉพาะตอนทดสอบคุณภาพ AI ปกติให้ปิดไว้</span></span>
		</label>
		{#if u.options.length}
			<div class="fields">
				<label>
					model ตัวฟรี
					<select value={u.free_model} disabled={switching || !u.has_free} onchange={(e) => setMode({ free_model: e.currentTarget.value })}>
						{#each u.options.filter((o) => o.free) as o (o.id)}<option value={o.id}>{o.name} · {o.note}</option>{/each}
					</select>
				</label>
				<label>
					model ตัวจ่ายเงิน
					<select value={u.paid_model} disabled={switching} onchange={(e) => setMode({ paid_model: e.currentTarget.value })}>
						{#each u.options as o (o.id)}<option value={o.id}>{o.name} · ราว {baht(answerCost(o))} บาทต่อคำตอบ · {o.note}</option>{/each}
					</select>
				</label>
			</div>
		{/if}
		{#if u.has_free}
			<p class="small muted">วันนี้ตัวฟรีตอบ {num(u.free_questions)} คำถาม ตัวจ่ายเงินตอบ {num(u.paid_questions)} คำถาม · Google นำข้อความที่ส่งผ่านตัวฟรีไปพัฒนาบริการได้</p>
		{:else}
			<p class="small muted">ตอนนี้ใช้ {modelName(u.paid_model)} ทุกคำถาม ยังไม่มีตัวฟรี ต้องสร้าง API key จาก project ที่ไม่ผูกการชำระเงินใน Google AI Studio แล้วตั้งค่า LLM_FREE_KEY ที่เซิร์ฟเวอร์</p>
		{/if}
		{#if modeMsg}<span class="ok" role="status">{modeMsg}</span>{/if}
		{#if modeErr}<span class="error" role="alert">{modeErr}</span>{/if}
	</section>

	<form class="panel box lux" onsubmit={save} novalidate>
		<h2>ยอดเครดิต</h2>
		<div class="fields">
			<label>ยอดเครดิต (บาท)<input type="number" min="0" step="any" inputmode="decimal" placeholder="เช่น 1000" bind:value={form.baht} /></label>
			<label>ณ วันที่<input type="date" max={u.today} bind:value={form.since} /></label>
			<label>บาทต่อ 1 ดอลลาร์<input type="number" min="1" step="any" inputmode="decimal" bind:value={form.rate} /></label>
			<button class="btn" disabled={busy}>{busy ? 'กำลังบันทึก…' : 'บันทึก'}</button>
		</div>
		<p class="small muted">ดูยอดจริงจาก Google แล้วกรอกพร้อมวันที่ ถ้าเป็นยอดของวันนี้ ระบบเริ่มหักตั้งแต่ตอนกดบันทึก ถ้าเป็นวันก่อนหน้า เริ่มหักตั้งแต่ต้นวันนั้น เติมเงินเพิ่มเมื่อไรให้กรอกยอดใหม่ กดบันทึกยอดและวันที่เดิมซ้ำ ระบบจะหักต่อจากเดิม</p>
		{#if msg}<span class="ok" role="status">{msg}</span>{/if}
		{#if err}<span class="error" role="alert">{err}</span>{/if}
	</form>

		{:else if tab === 'files'}
	<section class="panel box lux">
		<h2>ไฟล์ข้อมูลดิบสำหรับงานวิจัย (CSV)</h2>
		<div class="range">
			<a class="btn quiet small" href={exportUrl('chat')}><Download size={14} /> คำถามและคำตอบ</a>
			<a class="btn quiet small" href={exportUrl('calls')}><Download size={14} /> การเรียก AI ทุกครั้ง</a>
			<a class="btn quiet small" href={exportUrl('dictionary')}><Download size={14} /> คำอธิบายตัวแปร</a>
		</div>
		<p class="small muted">ใช้ช่วงวันที่ด้านบน ไม่มีชื่อหรือ IP ของผู้ถาม แต่ผู้ถามอาจพิมพ์ข้อมูลส่วนตัวไว้ในคำถามเอง ควรตรวจก่อนเผยแพร่ ข้อมูลเก่ากว่า 180 วันถูกลบตามนโยบายความเป็นส่วนตัว ให้ส่งออกเก็บไว้ก่อนครบกำหนด</p>
		{#if rep?.calls_since}<p class="small muted">ไฟล์การเรียก AI เริ่มเก็บ {thaiDate(rep.calls_since.slice(0, 10))} เวลา {rep.calls_since.slice(11)} น. ยอดรวมในภาพรวมนับมาก่อนหน้านั้น ช่วงแรกจึงอาจมากกว่าในไฟล์</p>{/if}
	</section>
		{/if}
	</div>
{/if}

<style>
	h1 {
		font-size: var(--text-h3);
		margin: 0;
	}
	h2 {
		font-size: var(--text-lead);
		margin: 0 0 var(--space-3);
	}
	.head {
		display: flex;
		flex-wrap: wrap;
		justify-content: space-between;
		align-items: flex-end;
		gap: var(--space-3) var(--space-4);
		margin-bottom: var(--space-4);
	}
	.head p {
		margin: 4px 0 0;
	}
	.range {
		display: flex;
		flex-wrap: wrap;
		align-items: flex-end;
		gap: var(--space-2);
	}
	.stats {
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(175px, 1fr));
		gap: var(--space-3);
		margin: 0 0 var(--space-4);
	}
	.stats > div {
		display: grid;
		align-content: start;
		gap: 4px;
		padding: var(--space-3) var(--space-4);
		border-radius: var(--radius-l);
	}
	.stats .low {
		border-color: #b91c1c !important;
	}
	dt,
	.note {
		font-size: 13px;
		color: #4b5563;
	}
	dd {
		margin: 0;
		font-size: clamp(1.35rem, 2.2vw, 1.85rem);
		font-weight: 700;
		line-height: 1.3;
		color: var(--accent-strong);
	}
	dd small {
		font-size: 14px;
		font-weight: 400;
		color: #4b5563;
	}
	.meter {
		height: 6px;
		border-radius: 3px;
		background: #e5e7eb;
		overflow: hidden;
	}
	.meter span {
		display: block;
		height: 100%;
		border-radius: 3px;
		background: var(--accent);
	}
	.now {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		justify-content: space-between;
		gap: 8px 12px;
		max-width: none;
		margin: 0 0 var(--space-4);
		padding: 10px 16px;
		border-radius: var(--radius-l);
	}
	.tabs {
		display: flex;
		flex-wrap: wrap;
		gap: 6px;
		margin-bottom: var(--space-4);
	}
	.tabs button {
		padding: 8px 16px;
		border: 1px solid #d1d5db;
		border-radius: var(--radius-pill);
		background: #ffffff;
		color: #374151;
		font-size: var(--text-small);
		font-weight: 600;
		cursor: pointer;
	}
	.tabs button.active {
		background: #9b1c1c;
		border-color: #9b1c1c;
		color: #ffffff;
	}
	.panel {
		margin: 0 0 var(--space-4);
		padding: var(--space-4) var(--space-5);
		border-radius: var(--radius-l);
		min-width: 0;
	}
	.box {
		display: grid;
		gap: var(--space-3);
	}
	.box h2,
	.box p {
		margin: 0;
	}
	.cols {
		display: grid;
		gap: 0 var(--space-4);
	}
	@media (max-width: 640px) {
		.stats {
			grid-template-columns: 1fr 1fr;
		}
		.stats > div:first-child {
			grid-column: 1 / -1;
		}
		.panel {
			padding: var(--space-4);
		}
	}
	@media (min-width: 1000px) {
		.cols {
			grid-template-columns: 1fr 1fr;
		}
	}
	.hours {
		display: grid;
		grid-template-columns: repeat(24, 1fr);
		gap: 2px;
		height: 120px;
		border-bottom: 1px solid var(--line-strong);
	}
	.hours span {
		display: flex;
		align-items: flex-end;
	}
	.hours i {
		width: 100%;
		border-radius: 4px 4px 0 0;
		background: var(--accent);
	}
	.hours span:hover i {
		background: var(--fg);
	}
	.axis {
		display: flex;
		justify-content: space-between;
		max-width: none;
		margin: 6px 0 0;
		font-size: 13px;
		color: #4b5563;
	}
	.legend,
	.stack {
		list-style: none;
		margin: 0;
		padding: 0;
	}
	.legend {
		display: flex;
		flex-wrap: wrap;
		gap: 4px 18px;
		margin-bottom: var(--space-3);
		font-size: 14px;
	}
	.legend li {
		display: flex;
		align-items: center;
		gap: 6px;
	}
	.legend i {
		width: 12px;
		height: 12px;
		border-radius: 3px;
	}
	.stack {
		display: grid;
		gap: 10px;
	}
	.stack li {
		display: grid;
		grid-template-columns: minmax(130px, 24%) 1fr;
		gap: 12px;
		align-items: center;
	}
	.who {
		display: grid;
		font-size: var(--text-small);
	}
	.who small {
		font-size: 13px;
		color: #4b5563;
	}
	.track {
		display: flex;
		gap: 2px;
		height: 26px;
	}
	.track span {
		display: grid;
		place-items: center;
		flex-basis: 0;
		min-width: 4px;
		border-radius: 4px;
		font-size: 13px;
		font-weight: 600;
		color: #111827;
	}
	.answered {
		background: #257de0;
	}
	.track .answered {
		color: #ffffff;
	}
	.general {
		background: #f47230;
	}
	.no_source {
		background: #00b894;
	}
	.screened {
		background: #f2a600;
	}
	.partial {
		background: #8b6fd6;
	}
	.off_topic {
		background: #b0b7c3;
	}
	details {
		margin-top: var(--space-3);
	}
	summary {
		cursor: pointer;
		font-size: var(--text-small);
		font-weight: 600;
		color: #991b1b;
	}
	.mode {
		display: flex;
		gap: 12px;
		align-items: center;
		cursor: pointer;
	}
	.mode span {
		display: grid;
	}
	.box .mode input[type='checkbox'] {
		appearance: none;
		flex: none;
		position: relative;
		width: 48px;
		height: 28px;
		padding: 0 !important;
		border: 0 !important;
		border-radius: 14px !important;
		background: #9ca3af !important;
		cursor: inherit;
	}
	.box .mode input[type='checkbox']::after {
		content: '';
		position: absolute;
		top: 3px;
		left: 3px;
		width: 22px;
		height: 22px;
		border-radius: 50%;
		background: #ffffff;
		transition: transform 0.15s;
	}
	.box .mode input[type='checkbox']:checked {
		background: #991b1b !important;
	}
	.box .mode input[type='checkbox']:checked::after {
		transform: translateX(20px);
	}
	.mode.off {
		opacity: 0.55;
		cursor: not-allowed;
	}
	.fields {
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(170px, 1fr));
		gap: var(--space-3);
		align-items: end;
	}
	.fields label {
		display: grid;
		gap: 4px;
	}
	.fields input,
	.fields select {
		width: 100%;
	}
	.fields .btn {
		justify-content: center;
	}
	.scroll {
		overflow-x: auto;
	}
	.n {
		text-align: right;
		white-space: nowrap;
	}
	.tight th {
		white-space: normal;
		vertical-align: bottom;
	}
	.tight :is(th, td) {
		padding-inline: 6px;
		font-size: 14px;
	}
	.tight td:first-child {
		min-width: 130px;
	}
	@media (max-width: 640px) {
		.scroll :is(th, td) {
			padding-inline: 5px;
			font-size: 14px;
			white-space: normal;
			overflow-wrap: break-word;
		}
		.scroll .n {
			white-space: nowrap;
		}
		.scroll th.n {
			white-space: normal;
		}
		.scroll td.when {
			white-space: normal;
			width: 76px;
		}
	}
	.lack {
		display: block;
		color: #4b5563;
	}
	.when {
		white-space: nowrap;
	}
	.sum td {
		font-weight: 700;
	}
</style>
