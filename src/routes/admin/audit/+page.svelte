<script lang="ts">
	import { resource } from '#lib/resource.svelte.ts';
	import { schemas } from '#lib/admin/schemas.ts';
	import Status from '#lib/components/Status.svelte';

	interface Row {
		id: number;
		action: string;
		entity: string;
		entity_id: string;
		detail: unknown;
		created_at: string;
		email: string | null;
	}
	const acts: Record<string, string> = { create: 'เพิ่ม', update: 'แก้ไข', delete: 'ลบถาวร', trash: 'ย้ายไปถังขยะ', soft_delete: 'ย้ายไปถังขยะ', restore: 'กู้คืน', export: 'ส่งออกข้อมูล', login: 'เข้าสู่ระบบ', logout: 'ออกจากระบบ', publish: 'เผยแพร่', hide: 'ซ่อนจากหน้าเว็บ', change_password: 'เปลี่ยนรหัสผ่านตัวเอง', reset_password: 'ตั้งรหัสผ่านใหม่ให้ผู้ใช้', import: 'นำเข้า', score: 'ให้คะแนน', reindex: 'สร้างฐานความรู้ใหม่', upload: 'อัปโหลด' };
	const ents: Record<string, [string, string?]> = { knowledge: ['บทความ', 'knowledge'], place: ['สถานที่', 'places'], route: ['เส้นทาง', 'routes'], event: ['กิจกรรม', 'events'], shop: ['ร้านค้า/ผลิตภัณฑ์', 'shops'], news: ['ข่าว', 'news'], faq: ['คำถามที่พบบ่อย', 'faq'], user: ['ผู้ใช้งาน'], 'setting:site': ['ตั้งค่าเว็บ'], 'setting:ai_mode': ['ตัวเลือก AI ฟรี/จ่ายเงิน'], 'setting:ai_credit': ['ยอดเครดิต AI'], 'setting:feedback': ['ลิงก์แบบประเมิน'], 'setting:privacy': ['นโยบายความเป็นส่วนตัว'], 'setting:consent': ['คำขอความยินยอม'], eval_run: ['ข้อมูลที่เลิกใช้แล้ว'], eval_question: ['ข้อมูลที่เลิกใช้แล้ว'], eval_result: ['ข้อมูลที่เลิกใช้แล้ว'], ai: ['ผู้ช่วย AI'], image: ['รูปภาพ'], video: ['วิดีโอ'], survey: ['ข้อมูลที่เลิกใช้แล้ว'], 'survey-summary': ['ข้อมูลที่เลิกใช้แล้ว'], chat: ['คำถาม AI'], 'ai-chat': ['ข้อมูลวิจัย: คำถามและคำตอบ AI'], 'ai-calls': ['ข้อมูลวิจัย: การเรียก AI'], views: ['สถิติการเข้าชม'], events: ['ยอดการใช้งาน'], places: ['สถานที่ยอดนิยม'] };
	const entName = (r: Row) => ents[r.entity]?.[0] ?? r.entity;
	const words: Record<string, string> = { email: 'อีเมล', role: 'บทบาท', active: 'สถานะ', from: 'ตั้งแต่', to: 'ถึง', url: 'ไฟล์', name: 'ชื่อ', fields: 'แก้ช่อง', link: 'ลิงก์', free_model: 'ตัวฟรี', paid_model: 'ตัวจ่ายเงิน', baht: 'ยอด (บาท)', since: 'ณ วันที่', rate: 'บาทต่อดอลลาร์', added: 'เพิ่มใหม่', replaced: 'เขียนทับ', mode: 'รูปแบบ', k: 'K', chunks: 'ชิ้นความรู้', code: 'รหัส' };
	const says: Record<string, string> = { admin: 'ผู้ดูแลระบบ', editor: 'ผู้จัดการเนื้อหา', true: 'ใช้งานอยู่', false: 'ระงับ', free_first: 'ใช้ตัวฟรีก่อน', paid: 'ใช้ตัวจ่ายเงินตลอด' };
	const extra: Record<string, string> = { lat: 'พิกัด', lon: 'พิกัด', status: 'สถานะเผยแพร่', published: 'สถานะเผยแพร่', stage: 'สถานะเผยแพร่', publish_at: 'เวลาเผยแพร่' };
	/** The changed fields by the names the edit form shows. */
	function fieldNames(r: Row, keys: string[]): string {
		const form = schemas[ents[r.entity]?.[1] ?? '']?.fields ?? [];
		return [...new Set(keys.map((k) => extra[k] ?? form.find((f) => f.key === k)?.label.replace(/ \(.*$/, '') ?? k))].join(', ');
	}
	const siteFields: Record<string, string> = { name: 'ชื่อเว็บ', tagline: 'คำโปรย', contact: 'ข้อมูลติดต่อ', hero_url: 'ภาพหน้าแรก', logo_url: 'โลโก้', survey_url: 'ลิงก์แบบสอบถาม', privacy: 'นโยบายความเป็นส่วนตัว' };
	function told(r: Row): string {
		const d = r.detail as Record<string, unknown> | null;
		if (d && 'link' in d) return d.link ? `ตั้งลิงก์เป็น ${d.link}` : 'เอาลิงก์ออก';
		if (d && r.entity === 'setting:site' && Array.isArray(d.fields)) return d.fields.length ? `แก้: ${d.fields.map((k) => siteFields[k] ?? k).join(', ')}` : 'บันทึกโดยไม่ได้เปลี่ยนข้อมูล';
		if (d && 'name' in d && ents[r.entity]?.[1]) return [d.name, Array.isArray(d.fields) ? `แก้: ${fieldNames(r, d.fields)}` : r.action === 'update' ? 'บันทึกโดยไม่ได้เปลี่ยนข้อมูล' : ''].filter(Boolean).join(' · ');
		return detail(d);
	}
	const detail = (d: unknown) =>
		d && typeof d === 'object' ? Object.entries(d).sort(([a], [b]) => Number(b === 'from') - Number(a === 'from')).map(([k, v]) => `${words[k] ?? k}: ${says[String(v)] ?? (/^\d{4}-\d\d-\d\d$/.test(String(v)) ? new Date(`${v}T12:00:00`).toLocaleDateString('th-TH') : String(v))}`).join(' · ') : d ? String(d) : '';
	const when = (r: Row) => new Date(r.created_at).toLocaleString('th-TH');
	let q = $state('');
	const rows = resource<Row[]>(() => '/api/v1/admin/audit');
	const gone = $derived(new Set((rows.data ?? []).filter((r) => r.action === 'delete').map((r) => `${r.entity} ${r.entity_id}`)));
	const shown = $derived(
		(rows.data ?? []).filter((r) => `${r.email ?? ''} ${acts[r.action] ?? r.action} ${entName(r)} #${r.entity_id} ${told(r)} ${when(r)}`.toLowerCase().includes(q.trim().toLowerCase()))
	);
</script>

<h1>ประวัติการแก้ไขข้อมูล</h1>
<p class="small muted">300 รายการล่าสุด</p>
<input class="q" type="search" bind:value={q} placeholder="ค้นหาผู้ใช้ การกระทำ ข้อมูล หรือวันที่" aria-label="ค้นหาประวัติ" />
<Status loading={rows.loading} error={rows.error} code={rows.code} retry={rows.reload} empty={rows.data?.length === 0} />
<div class="scroll">
	<table class="data">
		<thead><tr><th>เวลา</th><th>ผู้ใช้</th><th>การกระทำ</th><th>ข้อมูล</th><th>รายละเอียด</th></tr></thead>
		<tbody>
			{#each shown as r (r.id)}
				<tr>
					<td>{when(r)}</td>
					<td>{r.email ?? '—'}</td>
					<td>{acts[r.action] ?? r.action}</td>
					<td>{#if ents[r.entity]?.[1] && !gone.has(`${r.entity} ${r.entity_id}`)}<a href="/admin/c/{ents[r.entity][1]}/{r.entity_id}">{entName(r)} #{r.entity_id}</a>{:else}{entName(r)}{r.entity_id !== '0' ? ` #${r.entity_id}` : ''}{/if}</td>
					<td class="small told">{told(r)}</td>
				</tr>
			{/each}
		</tbody>
	</table>
</div>
{#if rows.data?.length && !shown.length}<p class="muted" role="status">ไม่พบรายการที่ตรงกับ “{q}”</p>{/if}

<style>
	h1 {
		font-size: var(--text-h3);
	}
	.q {
		max-width: 360px;
		margin-bottom: var(--space-3);
	}
	.scroll {
		overflow-x: auto;
	}
	.told {
		min-width: 220px;
		overflow-wrap: anywhere;
	}
	@media (max-width: 640px) {
		thead {
			display: none;
		}
		tr {
			display: block;
			padding: 8px 0;
			border-bottom: 1px solid var(--line);
		}
		td {
			display: block;
			padding: 2px 0;
			border: 0;
			overflow-wrap: anywhere;
		}
	}
	@media (max-width: 640px) {
		.q {
			max-width: none;
		}
		.scroll table,
		.scroll tbody {
			display: grid;
			gap: 8px;
		}
		.scroll tr {
			display: flex;
			flex-wrap: wrap;
			gap: 2px 12px;
			padding: 12px;
			border: 1px solid #e5e7eb;
			border-radius: 12px;
			background: #ffffff;
		}
		.scroll td {
			padding: 0;
			border: 0 !important;
		}
		.scroll td:nth-child(1) {
			color: #6b7280 !important;
			font-size: 14px;
		}
		.scroll td:nth-child(3) {
			font-weight: 600;
		}
		.scroll td:empty {
			display: none;
		}
	}
</style>
