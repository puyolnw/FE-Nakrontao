<script lang="ts">
	import { tick } from 'svelte';
	import { api, ApiError } from '#lib/api.ts';
	import { thaiError } from '#lib/admin/errors.ts';
	import Status from '#lib/components/Status.svelte';
	import { session } from '#lib/admin/session.svelte.ts';

	interface Run {
		id: number;
		mode: string;
		k: number;
		note: string;
		recall_at_k: number | null;
		mrr: number | null;
		n: number;
		status: string;
		created_at: string;
	}
	interface Result {
		id: number;
		code: string;
		lang: string;
		question: string;
		reference_answer: string;
		relevant_docs: string[];
		retrieved_docs: string[];
		recall: number;
		rr: number;
		answer: string;
		latency_ms: number;
		expert_correct: number | null;
		expert_faithful: number | null;
		expert_note: string;
	}

	const modes = [
		{ v: 'llm_only', l: 'A · LLM อย่างเดียว (baseline)' },
		{ v: 'vector', l: 'B · Standard RAG (ภาษาเดียวกัน)' },
		{ v: 'multilingual', l: 'C · Multilingual RAG' },
		{ v: 'hybrid', l: 'D · Hybrid + Rerank (ระบบจริง)' }
	];

	let runs = $state<Run[]>([]);
	let questions = $state<{ id: number; code: string; lang: string; question: string }[]>([]);
	const qCount = $derived(questions.length);
	let loadCode = $state<number | null>(null);
	let loading = $state(true);
	let mode = $state('hybrid');
	let k = $state(5);
	let note = $state('');
	let withAnswers = $state(false);
	let msg = $state('');
	let msgErr = $state(false);
	let importMsg = $state('');
	let importErr = $state(false);
	let graded = $state<Record<number, string>>({});
	let detail = $state<HTMLElement>();
	let selected = $state<Run | null>(null);
	let results = $state<Result[]>([]);

	async function load() {
		try {
			[runs, questions] = await Promise.all([api.get<Run[]>('/api/v1/admin/eval/runs'), api.get<typeof questions>('/api/v1/admin/eval/questions')]);
			loadCode = null;
		} catch (e) {
			loadCode = e instanceof ApiError ? e.status : 500;
		} finally {
			loading = false;
		}
	}
	async function removeQuestion(q: { id: number; code: string }) {
		if (!confirm(`ลบคำถาม ${q.code} ถาวร? ผลทดสอบเดิมของข้อนี้จะถูกลบด้วย`)) return;
		try {
			await api.del(`/api/v1/admin/eval/questions/${q.id}`);
			importErr = false;
			importMsg = `ลบคำถาม ${q.code} แล้ว`;
			await load();
		} catch (e) {
			importErr = true;
			importMsg = e instanceof ApiError ? e.message : 'ลบไม่สำเร็จ';
		}
	}
	$effect(() => {
		load().catch(() => {});
		const t = setInterval(() => runs.some((r) => r.status === 'running') && load().catch(() => {}), 3000);
		return () => clearInterval(t);
	});

	async function importCsv(e: Event & { currentTarget: HTMLInputElement }) {
		const input = e.currentTarget;
		const f = input.files?.[0];
		if (!f) return;
		importMsg = '';
		try {
			// The file is sent as it is: the server recognises Thai files saved by older Excel.
			const send = (q: string) =>
				fetch(`/api/v1/admin/eval/questions/import${q}`, { method: 'POST', headers: { 'X-Requested-With': 'fetch', 'Content-Type': 'text/csv' }, body: f });
			let res = await send('');
			let d = await res.json().catch(() => ({}));
			if (d.error === 'would_replace') {
				if (!confirm(`มีคำถามรหัสซ้ำกับที่มีอยู่ ${parseInt(d.message)} ข้อ ต้องการเขียนทับหรือไม่`)) return;
				res = await send('?replace=1');
				d = await res.json().catch(() => ({}));
			}
			importErr = !res.ok;
			importMsg = res.ok ? `นำเข้า ${d.imported} ข้อแล้ว${d.replaced ? ` (เขียนทับ ${d.replaced} ข้อ)` : ''}` : `นำเข้าไม่สำเร็จ: ${d.message ? thaiError(d.message, '') : 'ระบบขัดข้อง'}`;
			load();
		} catch {
			importErr = true;
			importMsg = 'เชื่อมต่อระบบไม่ได้ ลองใหม่อีกครั้ง';
		} finally {
			input.value = '';
		}
	}

	async function start(e: SubmitEvent) {
		e.preventDefault();
		msg = '';
		if (withAnswers && !confirm('การสร้างคำตอบจะเรียก LLM API ทุกข้อ (มีค่าใช้จ่าย) ดำเนินการต่อ?')) return;
		try {
			await api.post('/api/v1/admin/eval/runs', { mode, k, note, with_answers: withAnswers });
			msgErr = false;
			msg = 'เริ่มการทดลองแล้ว ผลจะขึ้นในตารางด้านล่าง';
			load();
		} catch (e) {
			msgErr = true;
			msg = e instanceof ApiError ? e.message : 'เริ่มไม่สำเร็จ';
		}
	}

	async function open(r: Run) {
		selected = r;
		results = [];
		try {
			results = await api.get<Result[]>(`/api/v1/admin/eval/runs/${r.id}`);
		} catch (e) {
			selected = null;
			msgErr = true;
			msg = e instanceof ApiError ? e.message : 'โหลดผลไม่สำเร็จ';
			return;
		}
		graded = {};
		await tick();
		detail?.scrollIntoView({ behavior: 'smooth', block: 'start' });
	}

	async function grade(r: Result) {
		if (!r.expert_correct || !r.expert_faithful) {
			graded[r.id] = 'กรอกคะแนนให้ครบทั้งสองช่อง (1–5)';
			return;
		}
		try {
			await api.put(`/api/v1/admin/eval/results/${r.id}`, { correct: r.expert_correct, faithful: r.expert_faithful, note: r.expert_note });
			graded[r.id] = 'บันทึกคะแนนแล้ว ✓';
		} catch (e) {
			graded[r.id] = e instanceof ApiError ? e.message : 'บันทึกไม่สำเร็จ';
		}
	}
	const f3 = (x: number | null) => (x === null ? '—' : x.toFixed(3));
</script>

<h1>ทดสอบและประเมินประสิทธิภาพ AI</h1>
<p class="muted small">
	เปรียบเทียบรูปแบบการค้นคืน A–D ด้วย Recall@K และ MRR บนชุดคำถามอ้างอิง (R1–R5) · ผู้เชี่ยวชาญให้คะแนนความถูกต้องและ faithfulness
	(R6–R7) · ส่งออก CSV (R8)
</p>

<Status {loading} error={loadCode === null ? null : 'error'} code={loadCode ?? 500} retry={load} />

<section>
	<h2>1. ชุดคำถามทดสอบ ({qCount} ข้อ)</h2>
	<p class="small">นำเข้า CSV ตามชีต AI_Test_Set: <code>test_id, lang, question, reference_answer, relevant_doc_ids, category, difficulty, reviewer</code> (หลาย doc คั่นด้วย ;)</p>
	<input type="file" accept=".csv,text/csv" onchange={importCsv} />
	{#if importMsg}<p class={importErr ? 'error' : 'notice small'} role="status">{importMsg}</p>{/if}
	{#if questions.length}
		<details class="qs">
			<summary>ดูคำถามทั้งหมด</summary>
			<p class="small muted">แก้คำถาม: แก้ในไฟล์ CSV โดยใช้รหัสเดิม แล้วนำเข้าใหม่</p>
			<ul>
				{#each questions as q (q.id)}
					<li><span><strong>{q.code}</strong> <span class="tag">{q.lang}</span> {q.question}</span><button type="button" class="btn danger small" onclick={() => removeQuestion(q)}>ลบ</button></li>
				{/each}
			</ul>
		</details>
	{/if}
</section>

<section>
	<h2>2. เริ่มการทดลอง</h2>
	<form class="run" onsubmit={start}>
		<label class="field">รูปแบบ<select bind:value={mode}>{#each modes as m (m.v)}<option value={m.v}>{m.l}</option>{/each}</select></label>
		<label class="field">K<input type="number" min="1" max="20" bind:value={k} /></label>
		<label class="field">บันทึก<input bind:value={note} maxlength="500" /></label>
		<label class="check"><input type="checkbox" bind:checked={withAnswers} /> สร้างคำตอบด้วย LLM ด้วย</label>
		<button class="btn" disabled={session.user?.role !== 'admin'}>เริ่ม</button>
	</form>
	{#if session.user?.role !== 'admin'}<p class="small muted">เฉพาะผู้ดูแลระบบเริ่มการทดลองได้</p>{/if}
	{#if msg}<p class={msgErr ? 'error' : 'notice small'} role="status">{msg}</p>{/if}
</section>

<section>
	<h2>3. ผลการทดลอง</h2>
	<a class="btn quiet small" href="/api/v1/admin/eval/export">ส่งออกผลทั้งหมด CSV</a>
	<div class="scroll">
		<table class="data">
			<thead><tr><th>#</th><th>รูปแบบ</th><th class="num-cell">K</th><th class="num-cell">n</th><th class="num-cell">Recall@K</th><th class="num-cell">MRR</th><th>สถานะ</th><th>บันทึก</th><th></th></tr></thead>
			<tbody>
				{#each runs as r (r.id)}
					<tr>
						<td data-label="#">{r.id}</td><td>{r.mode}</td><td class="num-cell" data-label="K">{r.k}</td><td class="num-cell" data-label="n">{r.n}</td>
						<td class="num-cell" data-label="Recall@K">{f3(r.recall_at_k)}</td><td class="num-cell" data-label="MRR">{f3(r.mrr)}</td>
						<td>{{ done: 'เสร็จแล้ว', running: 'กำลังทำ', failed: 'ไม่สำเร็จ' }[r.status] ?? r.status}</td><td class="small">{r.note}</td>
						<td><button class="btn quiet small" onclick={() => open(r)}>ดู</button></td>
					</tr>
				{/each}
			</tbody>
		</table>
	</div>
</section>

{#if selected}
	<section bind:this={detail}>
		<h2>รายละเอียดรอบ #{selected.id} · {selected.mode}</h2>
		{#if !results.length}<p class="muted">รอบนี้ไม่มีผลรายข้อเก็บไว้</p>{/if}
		{#each results as r (r.id)}
			<article class="res">
				<p><strong>{r.code}</strong> <span class="tag">{r.lang}</span> {r.question}</p>
				<p class="small">ควรพบ: {r.relevant_docs.join(', ')} · พบ: {r.retrieved_docs.join(', ') || '—'} · recall {r.recall.toFixed(2)} · RR {r.rr.toFixed(2)}</p>
				<p class="small muted">คำตอบอ้างอิง: {r.reference_answer}</p>
				{#if r.answer}<p class="small">คำตอบระบบ: {r.answer}</p>{/if}
				<div class="grade">
					<label class="field">ถูกต้อง 1–5<input type="number" min="1" max="5" bind:value={r.expert_correct} /></label>
					<label class="field">Faithful 1–5<input type="number" min="1" max="5" bind:value={r.expert_faithful} /></label>
					<label class="field note">หมายเหตุ<input bind:value={r.expert_note} maxlength="2000" /></label>
					<button class="btn quiet small" onclick={() => grade(r)}>บันทึกคะแนน</button>
					{#if graded[r.id]}<span class="small" role="status">{graded[r.id]}</span>{/if}
				</div>
			</article>
		{/each}
	</section>
{/if}

<style>
	.qs summary {
		min-height: 44px;
		padding: 10px 0;
		cursor: pointer;
		font-weight: 600;
	}
	.qs ul {
		margin: 0;
		padding: 0;
		list-style: none;
		max-height: 420px;
		overflow-y: auto;
	}
	.qs li {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 12px;
		padding: 8px 0;
		border-top: 1px solid var(--line);
	}
	h1 {
		font-size: var(--text-h3);
	}
	h2 {
		font-size: var(--text-lead);
		margin-top: var(--space-6);
	}
	.run {
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(200px, 1fr));
		gap: var(--space-3);
		align-items: end;
	}
	.check {
		display: flex;
		gap: var(--space-2);
		align-items: center;
		min-height: 44px;
	}
	.scroll {
		overflow-x: auto;
		margin-top: var(--space-3);
	}
	.res {
		border-top: var(--hair) solid var(--line);
		padding: var(--space-3) 0;
	}
	.res p {
		margin-bottom: var(--space-1);
	}
	.grade {
		display: grid;
		grid-template-columns: 120px 120px 1fr auto;
		gap: var(--space-2);
		align-items: end;
	}
	@media (max-width: 700px) {
		.grade {
			grid-template-columns: 1fr 1fr;
		}
	}
	code {
		font-family: var(--font-mono);
		font-size: var(--text-caption);
	}
	@media (max-width: 720px) {
		code {
			overflow-wrap: anywhere;
		}
		input[type='file'] {
			width: 100%;
			box-sizing: border-box;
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
			align-items: center;
			gap: 4px 16px;
			padding: 12px;
			border: 1px solid #e5e7eb;
			border-radius: 12px;
			background: #ffffff;
		}
		.scroll td {
			padding: 0;
			border: 0 !important;
		}
		.scroll td[data-label]::before {
			content: attr(data-label) ' ';
			color: #6b7280;
		}
		.scroll td:last-child {
			flex: 1 0 100%;
		}
		section :global(.btn) {
			min-height: 44px;
			justify-content: center;
		}
		.scroll td :global(.btn) {
			width: 100%;
		}
		.grade .note {
			grid-column: 1 / -1;
		}
	}
</style>
