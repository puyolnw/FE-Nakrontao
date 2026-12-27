<script lang="ts">
	import Plus from '@lucide/svelte/icons/plus';
	import Download from '@lucide/svelte/icons/download';
	import BookOpen from '@lucide/svelte/icons/book-open';
	import MapPin from '@lucide/svelte/icons/map-pin';
	import CalendarDays from '@lucide/svelte/icons/calendar-days';
	import Store from '@lucide/svelte/icons/store';
	import { qs } from '#lib/api.ts';
	import { resource } from '#lib/resource.svelte.ts';
	import { session } from '#lib/admin/session.svelte.ts';
	import Status from '#lib/components/Status.svelte';
	import DateRange from '#lib/admin/DateRange.svelte';
	import Bars from '#lib/admin/Bars.svelte';
	import Trend from '#lib/admin/Trend.svelte';

	interface KV {
		key: string;
		count: number;
	}
	interface Dash {
		from: string;
		to: string;
		totals: { Places: number; Knowledge: number; Events: number; News: number; Shops: number; Chunks: number };
		traffic: { views: number; visitors: number };
		chat: { questions: number; refused: number; helpful: number; unhelpful: number; avg_latency_ms: number };
		events?: { map_click: number; route_open: number };
		daily_views: KV[];
		top_pages: KV[];
		top_places: KV[];
		views_by_lang: KV[];
		chat_by_lang: KV[];
		chat_categories: KV[];
	}

	const iso = (d: Date) => new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10); // local day, not UTC
	let from = $state(iso(new Date(Date.now() - 29 * 864e5)));
	let to = $state(iso(new Date()));
	const isAdmin = $derived(session.user?.role === 'admin');
	const pageNames: Record<string, string> = { '/': 'หน้าแรก', '/history': 'บทความ (ลิงก์เดิม)', '/articles': 'บทความ', '/guide': 'การสักการะ', '/places': 'สถานที่', '/calendar': 'ปฏิทินพิธี', '/community': 'ชุมชนและข่าว', '/plan': 'วางแผนเที่ยว', '/visit': 'เยี่ยมชมศาล', '/wish': 'ขอพร', '/about': 'เกี่ยวกับ', '/settings': 'ตั้งค่า', '/chat': 'ถามผู้ช่วย' };
	const pageName = (k: string) => {
		const base = '/' + (k.split('/')[1] ?? '');
		const name = pageNames[base];
		return name ? (k === base ? name : `${name} ${k.slice(base.length)}`) : k;
	};
	const dash = resource<Dash>(() => `/api/v1/admin/dashboard${qs({ from, to })}`);
	const langName = (k: string) => ({ th: 'ไทย', zh: '中文', en: 'English' })[k] ?? k;
	const catName = (k: string) =>
		({ ritual: 'พิธีกรรม/การสักการะ', history: 'ประวัติ/ตำนาน', event: 'กิจกรรม/เทศกาล', travel: 'การเดินทาง', community: 'ร้านค้า/ที่พัก', other: 'อื่นๆ' })[k] ?? k;
	const pct = (a: number, b: number) => (b ? `${Math.round((a / b) * 100)}%` : '—');
	const exportUrl = (kind: string) => `/api/v1/admin/export/${kind}${qs({ from, to })}`;

	// One line for every figure on this page. Keep in step with Dashboard in insights.go.
	const HOW: [string, string][] = [
		['ช่วงวันที่', 'ตัวเลขและกราฟทุกตัวนับเฉพาะวันที่เลือกด้านบน ตามเวลาไทย ยกเว้น “ปริมาณข้อมูลในระบบ” ที่เป็นจำนวนปัจจุบัน'],
		['ผู้เข้าชม (ไม่ซ้ำ/วัน)', 'นับ 1 ครั้งต่อเครือข่ายอินเทอร์เน็ตต่อวัน คนเดิมมาอีกวันนับใหม่ หลายคนที่ใช้ Wi-Fi เดียวกันนับเป็น 1'],
		['การเปิดหน้า', 'นับทุกครั้งที่เปิดหน้าเว็บ ไม่รวมหน้าหลังบ้านและหน้าตัวอย่างก่อนเผยแพร่'],
		['คำถามถึง AI', 'จำนวนคำถามที่ผู้ช่วยได้รับ รวมคำถามที่ปฏิเสธตอบ'],
		['AI ปฏิเสธตอบ', 'คำถามที่ผู้ช่วยไม่มีข้อมูลหรือห้ามตอบ หารด้วยคำถามทั้งหมด คำถามนอกเรื่องที่ตอบสั้นๆ จากความรู้ทั่วไปไม่นับ'],
		['กด “มีประโยชน์”', 'จำนวนที่กดมีประโยชน์ หารด้วยจำนวนที่กดให้คะแนนทั้งหมด คำตอบที่ไม่มีคนกดไม่นับ'],
		['เวลาตอบเฉลี่ย', 'เวลาเฉลี่ยที่ผู้ช่วยใช้สร้างคำตอบ หน่วยวินาที'],
		['กดนำทางแผนที่', 'จำนวนครั้งที่กดปุ่มนำทางไป Google Maps'],
		['เปิดเส้นทางแนะนำ', 'จำนวนครั้งที่เปิดเส้นทางสำเร็จรูปหรือกดสร้างแผนเที่ยว'],
		['การเปิดหน้ารายวัน', 'จำนวนการเปิดหน้าแยกตามวัน'],
		['หน้าที่เปิดมากที่สุด', '10 หน้าแรกเรียงตามจำนวนการเปิดหน้า'],
		['สถานที่ที่เปิดดูมากที่สุด', '10 สถานที่แรกเรียงตามจำนวนการเปิดหน้ารายละเอียดของสถานที่นั้น'],
		['หมวดคำถามยอดนิยม', 'ระบบจัดหมวดจากคำในคำถามโดยอัตโนมัติ'],
		['ภาษาที่ใช้ (หน้าเว็บ)', 'การเปิดหน้าแยกตามภาษาที่เลือกอยู่ตอนเปิด'],
		['ภาษาที่ใช้ (AI)', 'คำถามแยกตามภาษาที่ผู้ถามพิมพ์'],
		['ปริมาณข้อมูลในระบบ', 'นับรวมรายการที่ยังไม่เผยแพร่ ไม่รวมถังขยะ ชิ้นข้อมูล AI คือข้อความที่แบ่งไว้ให้ผู้ช่วยค้น']
	];

	const quickLinks = [
		{ href: '/admin/c/knowledge/new', label: 'เพิ่มบทความใหม่', sub: 'ใส่รูปหลายภาพ แปล 3 ภาษา', icon: BookOpen },
		{ href: '/admin/c/places/new', label: 'เพิ่มสถานที่', sub: 'พิกัด แผนที่ และแกลเลอรี', icon: MapPin },
		{ href: '/admin/c/events/new', label: 'เพิ่มกิจกรรมปฏิทิน', sub: 'วันเวลา และการเตรียมตัว', icon: CalendarDays },
		{ href: '/admin/c/shops/new', label: 'เพิ่มผลิตภัณฑ์ชุมชน', sub: 'สินค้า เรื่องเล่า ผู้ขาย', icon: Store }
	];
</script>

{#snippet report(kind: string, label: string, rows: number)}
	{#if rows}
		<a class="btn quiet small" href={exportUrl(kind)}><Download size={14} /> {label}</a>
	{:else}
		<button type="button" class="btn quiet small" disabled title="ยังไม่มีข้อมูลในช่วงวันที่เลือก"><Download size={14} /> {label}</button>
	{/if}
{/snippet}

<div class="head">
	<div>
		<h1>ภาพรวมระบบ</h1>
		<p class="small muted">สรุปสถิติผู้เข้าชม การใช้งานผู้ช่วย AI และทางลัดจัดการเนื้อหา</p>
	</div>
	<div class="range">
		<DateRange bind:from bind:to />
	</div>
</div>

<section class="quick-grid" aria-label="ทางลัดเพิ่มเนื้อหา">
	{#each quickLinks as ql (ql.href)}
		{@const Icon = ql.icon}
		<a class="qcard lux" href={ql.href}>
			<span class="qic"><Icon size={18} /></span>
			<span class="qtxt">
				<strong>{ql.label}</strong>
				<small>{ql.sub}</small>
			</span>
			<Plus size={16} class="qplus" />
		</a>
	{/each}
</section>

<Status loading={dash.loading} error={dash.error} code={dash.code} retry={dash.reload} />
{#if dash.data}
	{@const d = dash.data}
	<dl class="stats">
		<div class="lux"><dt>ผู้เข้าชม (ไม่ซ้ำ/วัน)</dt><dd>{d.traffic.visitors.toLocaleString()}</dd></div>
		<div class="lux"><dt>การเปิดหน้า</dt><dd>{d.traffic.views.toLocaleString()}</dd></div>
		<div class="lux"><dt>คำถามถึง AI</dt><dd>{d.chat.questions.toLocaleString()}</dd></div>
		<div class="lux"><dt>AI ปฏิเสธตอบ</dt><dd>{pct(d.chat.refused, d.chat.questions)}</dd></div>
		<div class="lux"><dt>กด "มีประโยชน์"</dt><dd>{pct(d.chat.helpful, d.chat.helpful + d.chat.unhelpful)}</dd></div>
		<div class="lux"><dt>เวลาตอบเฉลี่ย</dt><dd>{d.chat.questions ? `${(d.chat.avg_latency_ms / 1000).toFixed(1)} วินาที` : '—'}</dd></div>
		<div class="lux"><dt>กดนำทางแผนที่</dt><dd>{(d.events?.map_click ?? 0).toLocaleString()}</dd></div>
		<div class="lux"><dt>เปิดเส้นทางแนะนำ</dt><dd>{(d.events?.route_open ?? 0).toLocaleString()}</dd></div>
	</dl>

	<section class="panel lux">
		<h2>การเปิดหน้ารายวัน</h2>
		<Trend rows={d.daily_views} />
	</section>

	<div class="cols">
		<section class="panel lux"><h2>หน้าที่เปิดมากที่สุด</h2><Bars rows={d.top_pages} label={pageName} /></section>
		<section class="panel lux"><h2>สถานที่ที่เปิดดูมากที่สุด</h2><Bars rows={d.top_places} /></section>
		<section class="panel lux"><h2>หมวดคำถามยอดนิยม</h2><Bars rows={d.chat_categories} label={catName} /></section>
		<section class="panel lux"><h2>ภาษาที่ใช้ (หน้าเว็บ)</h2><Bars rows={d.views_by_lang} label={langName} /></section>
		<section class="panel lux"><h2>ภาษาที่ใช้ (AI)</h2><Bars rows={d.chat_by_lang} label={langName} /></section>
	</div>

	<div class="cols">
		<section class="panel lux">
			<h2>ปริมาณข้อมูลในระบบ</h2>
			<table class="data">
				<tbody>
					<tr><td>สถานที่</td><td class="num-cell">{d.totals.Places}</td></tr>
					<tr><td>บทความ / องค์ความรู้</td><td class="num-cell">{d.totals.Knowledge}</td></tr>
					<tr><td>กิจกรรมในปฏิทิน</td><td class="num-cell">{d.totals.Events}</td></tr>
					<tr><td>ข่าวสาร</td><td class="num-cell">{d.totals.News}</td></tr>
					<tr><td>ร้านค้าและผลิตภัณฑ์</td><td class="num-cell">{d.totals.Shops}</td></tr>
					<tr><td>ชิ้นข้อมูลในฐานความรู้ AI</td><td class="num-cell">{d.totals.Chunks}</td></tr>
				</tbody>
			</table>
		</section>

		<section class="panel lux">
			<h2>ส่งออกรายงาน (CSV / Excel)</h2>
			<p class="small muted">ดาวน์โหลดข้อมูลตามช่วงวันที่ที่เลือกด้านบน</p>
			<div class="exports">
				{@render report('views', 'สถิติการเข้าชม', d.traffic.views)}
				{#if isAdmin}{@render report('chat', 'บันทึกคำถาม AI', d.chat.questions)}{/if}
				{@render report('places', 'สถานที่ยอดนิยม', d.top_places.length)}
				{@render report('events', 'การใช้แผนที่และเส้นทาง', (d.events?.map_click ?? 0) + (d.events?.route_open ?? 0))}
			</div>
			{#if !isAdmin}<p class="small muted">บันทึกคำถาม AI ดาวน์โหลดได้เฉพาะผู้ดูแลระบบ</p>{/if}
		</section>
	</div>

	<section class="panel lux">
		<h2>วิธีนับตัวเลขแต่ละตัว</h2>
		<dl class="how">
			{#each HOW as [name, text] (name)}<div><dt>{name}</dt><dd>{text}</dd></div>{/each}
		</dl>
	</section>
{/if}

<style>
	.head {
		display: flex;
		justify-content: space-between;
		align-items: flex-end;
		flex-wrap: wrap;
		gap: var(--space-4);
		margin-bottom: var(--space-4);
	}
	h1 {
		font-size: var(--text-h3);
		margin: 0;
	}
	.head p {
		margin: 4px 0 0;
	}
	h2 {
		font-size: var(--text-lead);
		margin: 0 0 var(--space-3);
	}
	.range {
		display: flex;
		gap: var(--space-2);
		flex-wrap: wrap;
	}
	.quick-grid {
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(210px, 1fr));
		gap: var(--space-3);
		margin-bottom: var(--space-5);
	}
	.qcard {
		display: grid;
		grid-template-columns: auto 1fr auto;
		align-items: center;
		gap: 12px;
		padding: 14px 16px;
		border-radius: var(--radius-l);
		text-decoration: none;
		border: 1px solid var(--line);
		transition: border-color 180ms ease, transform 180ms ease;
	}
	.qcard:hover {
		border-color: var(--accent);
		transform: translateY(-1px);
	}
	.qic {
		width: 36px;
		height: 36px;
		border-radius: 10px;
		display: grid;
		place-items: center;
		background: var(--accent-soft);
		color: var(--accent-strong);
	}
	.qtxt {
		display: grid;
		gap: 2px;
	}
	.qtxt strong {
		font-size: var(--text-small);
		color: var(--fg);
	}
	.qtxt small {
		font-size: 12px;
		color: var(--fg-muted);
	}
	.qcard :global(.qplus) {
		color: var(--fg-muted);
	}
	.stats {
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(150px, 1fr));
		gap: var(--space-3);
		margin: 0 0 var(--space-5);
	}
	.stats div {
		padding: var(--space-3) var(--space-4);
		border-radius: var(--radius-l);
		border: 1px solid var(--line);
		display: grid;
		gap: 4px;
	}
	.stats dt {
		font-size: 12px;
		color: var(--fg-muted);
	}
	.stats dd {
		margin: 0;
		font-family: var(--font-display);
		line-height: 1.3;
		font-size: clamp(1.35rem, 2.2vw, 1.85rem);
		color: var(--accent-strong);
		font-variant-numeric: tabular-nums;
	}
	.panel {
		padding: var(--space-4) var(--space-5);
		border-radius: var(--radius-l);
		border: 1px solid var(--line);
		margin-bottom: var(--space-4);
	}
	.cols {
		display: grid;
		gap: var(--space-4);
	}
	@media (min-width: 1000px) {
		.cols {
			grid-template-columns: 1fr 1fr;
		}
	}
	.exports {
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(170px, 1fr));
		gap: var(--space-2);
		margin-top: var(--space-3);
	}
	.exports :global(.btn) {
		justify-content: flex-start;
	}
	.how {
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(min(100%, 340px), 1fr));
		gap: 12px var(--space-5);
		margin: 0;
	}
	.how dt {
		font-weight: 600;
		font-size: var(--text-small);
	}
	.how dd {
		margin: 0;
		font-size: var(--text-small);
		line-height: 1.6;
		color: var(--fg-muted);
	}
	@media (max-width: 720px) {
		.head p,
		.qtxt small,
		.qcard :global(.qplus) {
			display: none;
		}
		.head {
			gap: 0;
			margin-bottom: 16px;
		}
		.range {
			display: grid;
			grid-template-columns: 1fr 1fr;
			width: 100%;
		}
		.range :global(input) {
			width: 100%;
			min-width: 0;
			padding-inline: 8px;
			box-sizing: border-box;
		}
		.quick-grid {
			grid-template-columns: 1fr 1fr;
			gap: 10px;
		}
		.qcard {
			grid-template-columns: auto minmax(0, 1fr);
			gap: 10px;
			padding: 12px;
		}
		.stats {
			grid-template-columns: 1fr 1fr;
			gap: 10px;
		}
		.stats dt {
			font-size: 13px;
		}
		.panel {
			padding: 16px;
		}
		.exports :global(.btn) {
			min-height: 44px;
		}
	}
</style>
