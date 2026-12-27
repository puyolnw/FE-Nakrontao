<script lang="ts">
	import { eventClock, eventDays, type EventDates } from '#lib/event-date.ts';
	import TriangleAlert from '@lucide/svelte/icons/triangle-alert';
	import { lacking } from '#lib/admin/completeness.ts';
	import Plus from '@lucide/svelte/icons/plus';
	import ExternalLink from '@lucide/svelte/icons/external-link';
	import Pencil from '@lucide/svelte/icons/pencil';
	import Trash2 from '@lucide/svelte/icons/trash-2';
	import RotateCcw from '@lucide/svelte/icons/rotate-ccw';
	import Eye from '@lucide/svelte/icons/eye';
	import EyeOff from '@lucide/svelte/icons/eye-off';
	import ImageOff from '@lucide/svelte/icons/image-off';
	import ChevronLeft from '@lucide/svelte/icons/chevron-left';
	import ChevronRight from '@lucide/svelte/icons/chevron-right';
	import ChevronsLeft from '@lucide/svelte/icons/chevrons-left';
	import ChevronsRight from '@lucide/svelte/icons/chevrons-right';
	import { page } from '$app/state';
	import { api, ApiError, qs } from '#lib/api.ts';
	import { schemas } from '#lib/admin/schemas.ts';
	import { safeUrl } from '#lib/util.ts';
	import ErrorView from '#lib/components/ErrorView.svelte';
	import Status from '#lib/components/Status.svelte';
	import StatusModal from '#lib/admin/StatusModal.svelte';
	import { keepView, recallView, type ListView } from '#lib/admin/list-view.ts';
	import { publicUrl, usedInRoutes } from '#lib/admin/links.ts';
	import type { I18n } from '#lib/types.ts';

	interface PageResult {
		items: Record<string, unknown>[];
		total: number;
		page: number;
		limit: number;
		pages: number;
		counts: Record<string, number>;
	}

	const schema = $derived(schemas[page.params.res ?? '']);
	let lastPath = $state('');
	let filterInput = $state('');
	let searchQ = $state('');
	let statusFilter = $state<ListView['status']>('all');
	let whenFilter = $state<'' | 'upcoming' | 'past'>(''); // events only
	let curPage = $state(1);
	let perPage = $state(20);

	// Rows belong to one menu. After switching menus the old ones must not be drawn with the new columns.
	let loaded = $state<{ path: string; rows: Record<string, unknown>[] }>({ path: '', rows: [] });
	const rows = $derived(loaded.path === schema?.path ? loaded.rows : []);
	let request = 0;
	let total = $state(0);
	let totalPages = $state(1);
	let counts = $state<Record<string, number>>({});
	let loading = $state(false);
	let loadErr = $state('');
	let loadCode = $state(500);

	let busyId = $state<unknown>(null);
	let actionMsg = $state('');
	let actionErr = $state('');
	let modalOpen = $state(false);
	let modalTone = $state<'pub' | 'draft' | 'err'>('pub');
	let modalTitle = $state('');
	let modalMsg = $state('');
	let modalUrl = $state('');

	const DATE_STATUS_TH: Record<string, string> = { confirmed: 'กำหนดแล้ว', estimated: 'คาดการณ์', pending: 'รอประกาศวัน' };
	const ENUM_TH: Record<string, string> = {
		article: 'บทความทั่วไป',
		history: 'ประวัติศาสตร์',
		belief: 'ความเชื่อ',
		ritual: 'พิธีกรรม',
		practice: 'ข้อปฏิบัติ',
		community: 'ชุมชน',
		sacred: 'สถานที่ศักดิ์สิทธิ์',
		culture: 'วัฒนธรรม',
		food: 'อาหารพื้นถิ่น',
		stay: 'ที่พัก',
		product: 'ผลิตภัณฑ์ชุมชน',
		shop: 'ร้านค้า',
		event: 'กิจกรรม',
		travel: 'การเดินทาง',
		other: 'อื่นๆ'
	};

	// Reset filters when switching between admin resources (knowledge <-> places <-> shops ...)
	$effect(() => {
		const p = schema?.path ?? '';
		if (p !== lastPath) {
			lastPath = p;
			const v = recallView(p);
			filterInput = searchQ = v.q;
			statusFilter = v.status;
			whenFilter = v.when;
			curPage = v.page;
			perPage = v.perPage;
			actionMsg = actionErr = '';
		}
	});

	// Debounce search input so server is not hammered on every keystroke
	$effect(() => {
		const val = filterInput.trim();
		const id = setTimeout(() => {
			if (searchQ !== val) {
				searchQ = val;
				curPage = 1;
			}
		}, 250);
		return () => clearTimeout(id);
	});

	async function fetchPage() {
		if (!schema) return;
		const path = schema.path;
		const mine = ++request;
		loading = true;
		loadErr = '';
		try {
			const query = qs({
				page: curPage,
				limit: perPage,
				q: searchQ || undefined,
				when: whenFilter || undefined,
				status: statusFilter === 'all' ? undefined : statusFilter
			});
			const res = await api.get<PageResult>(`/api/v1/admin/${path}${query}`);
			if (mine !== request) return; // a newer request is on its way
			keepView(path, { q: searchQ, status: statusFilter, when: whenFilter, page: res.page ?? 1, perPage });
			loaded = { path, rows: res.items ?? [] };
			total = res.total ?? 0;
			totalPages = Math.max(1, res.pages ?? 1);
			curPage = res.page ?? 1;
			counts = res.counts ?? {};
		} catch (e) {
			if (mine === request) {
				loadErr = e instanceof ApiError ? e.message : 'โหลดข้อมูลไม่สำเร็จ';
				loadCode = e instanceof ApiError ? e.status : 500;
				loaded = { path: '', rows: [] };
			}
		} finally {
			if (mine === request) loading = false;
		}
	}

	$effect(() => {
		if (!schema) return;
		// Track reactive query parameters
		void schema.path;
		void curPage;
		void perPage;
		void searchQ;
		void statusFilter;
		void whenFilter;
		fetchPage();
	});

	$effect(() => {
		const again = () => loadErr && fetchPage();
		window.addEventListener('snt:signed-in', again);
		return () => window.removeEventListener('snt:signed-in', again);
	});

	function isScheduled(row: Record<string, unknown>, path: string): boolean {
		const raw = path === 'news' ? row.published_at : row.publish_at;
		return Boolean(raw) && new Date(String(raw)).getTime() > Date.now();
	}

	function isPublished(path: string, row: Record<string, unknown>): boolean {
		if (path === 'knowledge') return row.status === 'published' && !isScheduled(row, path);
		return Boolean(row.published) && !isScheduled(row, path);
	}

	function thumbOf(row: Record<string, unknown>): string | null {
		if (typeof row.cover_url === 'string' && row.cover_url) return safeUrl(row.cover_url);
		if (Array.isArray(row.images) && typeof row.images[0] === 'string') return safeUrl(row.images[0]);
		return null;
	}

	const schedLabel = (row: Record<string, unknown>, path: string) =>
		`จะแสดง ${new Date(String(path === 'news' ? row.published_at : row.publish_at)).toLocaleString('th-TH', { dateStyle: 'medium', timeStyle: 'short' })}`;

	const TABS = [
		['all', 'ทั้งหมด'],
		['published', 'เผยแพร่'],
		['scheduled', 'ตั้งเวลา'],
		['review', 'รอตรวจสอบ'],
		['draft', 'ฉบับร่าง'],
		['hidden', 'ซ่อน'],
		['ended', 'สิ้นสุดแล้ว'],
		['trash', 'ถังขยะ']
	] as const;

	function statusBadge(path: string, row: Record<string, unknown>): { label: string; tone: 'pub' | 'draft' | 'review' } {
		if (row.deleted_at) return { label: 'อยู่ในถังขยะ', tone: 'draft' };
		if (row.state === 'scheduled') return { label: schedLabel(row, path), tone: 'review' };
		const label = { published: 'เผยแพร่แล้ว', review: 'รอตรวจสอบ', hidden: 'ซ่อนอยู่', ended: 'สิ้นสุดแล้ว' }[String(row.state)] ?? 'ฉบับร่าง';
		return { label, tone: row.state === 'published' ? 'pub' : row.state === 'review' ? 'review' : 'draft' };
	}

	async function togglePublish(row: Record<string, unknown>) {
		if (!schema) return;
		busyId = row.id;
		actionMsg = actionErr = '';
		const nextPub = !isPublished(schema.path, row);
		try {
			// Only the visibility is sent: this list may be older than somebody else's edit.
			await api.put(`/api/v1/admin/${schema.path}/${row.id}/published`, { published: nextPub });
			await fetchPage();
			actionMsg = nextPub ? 'เผยแพร่บนหน้าเว็บแล้ว ✓' : 'ซ่อนจากหน้าเว็บแล้ว';
			modalTone = nextPub ? 'pub' : 'draft';
			modalTitle = nextPub ? 'เผยแพร่เรียบร้อยแล้ว' : 'ซ่อนแล้ว';
			modalMsg = nextPub
				? 'รายการนี้ถูกเผยแพร่และแสดงบนหน้าเว็บไซต์สาธารณะทันทีแล้ว'
				: 'รายการนี้ถูกซ่อนจากหน้าเว็บไซต์สาธารณะแล้ว';
			modalUrl = nextPub ? publicUrl(schema.path, row.id) : '';
			modalOpen = true;
		} catch (e) {
			actionErr = e instanceof ApiError ? e.message : 'อัปเดตสถานะไม่สำเร็จ';
			modalTone = 'err';
			modalTitle = 'อัปเดตสถานะไม่สำเร็จ';
			modalMsg = actionErr;
			modalUrl = '';
			modalOpen = true;
		} finally {
			busyId = null;
		}
	}

	async function quickDelete(row: Record<string, unknown>) {
		if (!schema) return;
		const inTrash = statusFilter === 'trash';
		const msg = inTrash ? 'ยืนยันการลบรายการนี้ถาวร? (ไม่สามารถกู้คืนได้)' : 'ย้ายรายการนี้ไปไว้ในถังขยะ? (สามารถกู้คืนได้ภายหลัง)';
		if (!confirm((await usedInRoutes(schema.path, Number(row.id))) + msg)) return;
		busyId = row.id;
		actionMsg = actionErr = '';
		try {
			await api.del(`/api/v1/admin/${schema.path}/${row.id}${inTrash ? '?permanent=true' : ''}`);
			await fetchPage();
			actionMsg = inTrash ? 'ลบรายการถาวรเรียบร้อยแล้ว' : 'ย้ายไปยังถังขยะแล้ว (กดแท็บ "ถังขยะ" เพื่อกู้คืนได้)';
		} catch (e) {
			actionErr = e instanceof ApiError ? e.message : 'ลบไม่สำเร็จ';
		} finally {
			busyId = null;
		}
	}

	async function restoreItem(row: Record<string, unknown>) {
		if (!schema) return;
		busyId = row.id;
		actionMsg = actionErr = '';
		try {
			await api.post(`/api/v1/admin/${schema.path}/${row.id}/restore`, {});
			const live = isPublished(schema.path, row);
			await fetchPage();
			actionMsg = live ? 'กู้คืนแล้ว รายการนี้กลับไปแสดงบนหน้าเว็บทันที (กด “ซ่อน” ถ้ายังไม่ต้องการ)' : 'กู้คืนรายการเรียบร้อยแล้ว ✓';
		} catch (e) {
			actionErr = e instanceof ApiError ? e.message : 'กู้คืนไม่สำเร็จ';
		} finally {
			busyId = null;
		}
	}

	const hasMediaCol = $derived(
		schema ? schema.fields.some((f) => f.key === 'cover_url' || f.key === 'images') : false
	);
	const isStatusCol = (key: string) => key === 'published' || key === 'status' || key === 'published_at';
	const allCount = $derived(TABS.reduce((n, [k]) => (k === 'all' || k === 'trash' ? n : n + (counts[k] ?? 0)), 0));
	const rangeFrom = $derived(total === 0 ? 0 : (curPage - 1) * perPage + 1);
	const rangeTo = $derived(Math.min(total, curPage * perPage));

	const pageNums = $derived.by(() => {
		const out: (number | '…')[] = [];
		const last = totalPages;
		if (last <= 7) {
			for (let i = 1; i <= last; i++) out.push(i);
			return out;
		}
		out.push(1);
		if (curPage > 3) out.push('…');
		for (let i = Math.max(2, curPage - 1); i <= Math.min(last - 1, curPage + 1); i++) out.push(i);
		if (curPage < last - 2) out.push('…');
		out.push(last);
		return out;
	});

	const cell = (row: Record<string, unknown>, key: string, i18n?: boolean) => {
		const v = row[key];
		if (schema?.path === 'events' && key === 'starts_at') {
			const e = row as unknown as EventDates;
			return `${eventDays(e, 'th')} ${eventClock(e)}${Date.parse(e.ends_at) < Date.now() ? ' (ผ่านไปแล้ว)' : ''}`;
		}
		if (key === 'date_status' && row.cancelled) return 'ยกเลิกแล้ว';
		if (key === 'date_status') return DATE_STATUS_TH[String(v)] ?? '—';
		if (i18n) return (v as I18n)?.th ?? '';
		if (typeof v === 'boolean') return v ? '✓' : '—';
		if (typeof v === 'string' && /^\d{4}-\d{2}-\d{2}T/.test(v)) return new Date(v).toLocaleDateString('th-TH');
		if (v === null || v === undefined || v === '') return '—';
		const s = String(v);
		if (key === 'minutes') return `${s} นาที`;
		if (key === 'kind' || key === 'category') return ENUM_TH[s] ?? s;
		return s;
	};
</script>

{#if !schema}
	<ErrorView code={404} />
{:else}
	<div class="head">
		<div>
			<h1>{schema.title}</h1>
			<p class="small muted" class:hidden={loadErr}>ทั้งหมด {allCount.toLocaleString()} รายการ · เผยแพร่ {(counts.published ?? 0).toLocaleString()}</p>
		</div>
		<a class="btn accent" href="/admin/c/{schema.path}/new"><Plus size={18} /> เพิ่มใหม่</a>
	</div>

	<div class="toolbar">
		<div class="status-tabs" role="tablist" aria-label="กรองตามสถานะเผยแพร่">
			{#each TABS as [k, label] (k)}
				<button type="button" role="tab" aria-selected={statusFilter === k} class:active={statusFilter === k} disabled={!loading && !loadErr && statusFilter !== k && !(k === 'all' ? allCount : counts[k])} onclick={() => { statusFilter = k; curPage = 1; }}>
					{label}{loadErr ? '' : ` (${(k === 'all' ? allCount : (counts[k] ?? 0)).toLocaleString()})`}
				</button>
			{/each}
		</div>
		<div class="tool-right">
			<input class="filter" type="search" bind:value={filterInput} placeholder="ค้นหาชื่อหรือรหัส…" />
			{#if schema.path === 'events'}
				<label class="per-page when">
					<span class="small muted">ช่วงเวลา</span>
					<select aria-label="ช่วงเวลา" bind:value={whenFilter} onchange={() => (curPage = 1)}>
						<option value="">ทุกช่วง</option>
						<option value="upcoming">กำลังจะถึง</option>
						<option value="past">ผ่านไปแล้ว</option>
					</select>
				</label>
			{/if}
			<label class="per-page count">
				<span class="small muted">แสดง</span>
				<select bind:value={perPage} onchange={() => (curPage = 1)}>
					<option value={10}>10</option>
					<option value={20}>20</option>
					<option value={50}>50</option>
					<option value={100}>100</option>
				</select>
			</label>
		</div>
	</div>

	{#if !loadErr && (counts.incomplete || statusFilter === 'incomplete')}
		<div class="banner gap" role="status">
			<span><TriangleAlert size={16} /> {counts.incomplete ? `มี ${counts.incomplete.toLocaleString()} รายการที่ข้อมูลหรือคำแปลไม่ครบ` : 'ข้อมูลและคำแปลครบทุกรายการแล้ว'}</span>
			<button type="button" class="btn quiet small" onclick={() => { statusFilter = statusFilter === 'incomplete' ? 'all' : 'incomplete'; curPage = 1; }}>
				{statusFilter === 'incomplete' ? 'กลับไปดูทั้งหมด' : 'ดูเฉพาะที่ไม่ครบ'}
			</button>
		</div>
	{/if}
	{#if actionMsg}<p class="banner ok" role="status">{actionMsg}</p>{/if}
	{#if actionErr}<p class="banner err" role="alert">{actionErr}</p>{/if}

	<Status loading={loading && !rows.length} error={loadErr} code={loadCode} retry={fetchPage} empty={!loading && !loadErr && rows.length === 0 && !searchQ.trim()} />
	{#if !loading && !loadErr && rows.length === 0 && searchQ.trim()}<p class="muted" role="status">ไม่พบรายการที่ตรงกับ “{searchQ.trim()}”</p>{/if}
	{#if rows.length}
		<div class="table-card lux">
			<div class="scroll">
				<table class="data">
					<thead>
						<tr>
							{#if hasMediaCol}<th class="thumb-th">ภาพปก</th>{/if}
							{#each schema.columns as c (c.key)}<th>{c.label}</th>{/each}
							<th class="actions-th">จัดการ</th>
						</tr>
					</thead>
					<tbody>
						{#each rows as r (r.id)}
							{@const badge = statusBadge(schema.path, r)}
							{@const pub = isPublished(schema.path, r)}
							{@const thumb = hasMediaCol ? thumbOf(r) : null}
							<tr>
								{#if hasMediaCol}
									<td class="thumb-td">
										<a href="/admin/c/{schema.path}/{r.id}" class="thumb-link" aria-label="แก้ไขรายการ">
											{#if thumb}
												<img src={thumb} alt="" loading="lazy" />
											{:else}
												<span class="no-img"><ImageOff size={15} /></span>
											{/if}
										</a>
									</td>
								{/if}
								{#each schema.columns as c, idx (c.key)}
									<td class:code-td={c.key === 'doc_code' || c.key === 'code'} class:title-td={c.i18n} class:state-td={isStatusCol(c.key)} data-label={c.label}>
										{#if isStatusCol(c.key)}
											<span class="pill {badge.tone}">{badge.label}</span>
											{#if c.key === 'published_at' && r.published_at && !isScheduled(r, schema.path)}
												<small class="on-date">{new Date(String(r.published_at)).toLocaleDateString('th-TH', { dateStyle: 'medium', timeZone: 'Asia/Bangkok' })}</small>
											{/if}
										{:else if idx === 0 || c.i18n}
											<a class="row-title" href="/admin/c/{schema.path}/{r.id}">{cell(r, c.key, c.i18n) || '—'}</a>
											{#if c.i18n && !r.deleted_at}
												{@const gap = lacking(schema, r)}
												{#if gap.text || gap.zh.length || gap.en.length}
													<span class="gaps">
														{#if gap.text}<span class="gap-tag">ยังไม่มี{gap.text}</span>{/if}
														{#if gap.zh.length}<span class="gap-tag">ยังไม่แปลจีน: {gap.zh.join(', ')}</span>{/if}
														{#if gap.en.length}<span class="gap-tag">ยังไม่แปลอังกฤษ: {gap.en.join(', ')}</span>{/if}
													</span>
												{/if}
											{/if}
										{:else}
											<span class="cell-txt">{cell(r, c.key, c.i18n)}</span>
										{/if}
									</td>
								{/each}
								<td class="actions-td"><div class="acts">
									{#if statusFilter === 'trash'}
										<button
											type="button"
											class="btn quiet small act-btn"
											disabled={busyId === r.id}
											onclick={() => restoreItem(r)}
										>
											<RotateCcw size={14} /> กู้คืน
										</button>
										<button
											type="button"
											class="btn danger small act-btn"
											disabled={busyId === r.id}
											title="ลบถาวร"
											onclick={() => quickDelete(r)}
										>
											<Trash2 size={14} /> ลบถาวร
										</button>
									{:else}
										<button
											type="button"
											class="btn quiet small act-btn"
											disabled={busyId === r.id}
											title={pub ? 'ซ่อนจากหน้าเว็บ' : 'เผยแพร่บนหน้าเว็บ'}
											onclick={() => togglePublish(r)}
										>
											{#if pub}<EyeOff size={14} /> ซ่อน{:else}<Eye size={14} /> เผยแพร่{/if}
										</button>
										<a class="btn quiet small act-btn" href="/admin/c/{schema.path}/{r.id}">
											<Pencil size={14} /> แก้ไข
										</a>
										{#if pub && publicUrl(schema.path, r.id)}
											<a class="btn quiet small icon-only" href={publicUrl(schema.path, r.id)} target="_blank" rel="noopener" title="ดูบนหน้าเว็บ">
												<ExternalLink size={14} />
											</a>
										{/if}
										<button
											type="button"
											class="btn danger small icon-only"
											disabled={busyId === r.id}
											aria-label="ย้ายไปถังขยะ"
											title="ย้ายไปถังขยะ"
											onclick={() => quickDelete(r)}
										>
											<Trash2 size={14} />
										</button>
									{/if}
								</div></td>
							</tr>
						{/each}
					</tbody>
				</table>
			</div>

			<div class="pager" class:single={totalPages === 1} aria-label="การแบ่งหน้า">
				<span class="small muted">แสดง <strong>{rangeFrom.toLocaleString()}–{rangeTo.toLocaleString()}</strong> จาก <strong>{total.toLocaleString()}</strong> รายการ (หน้า {curPage}/{totalPages})</span>
				<div class="pg-btns">
					<button type="button" class="pg num" disabled={curPage <= 1 || loading} aria-label="หน้าแรก" onclick={() => (curPage = 1)}>
						<ChevronsLeft size={15} />
					</button>
					<button type="button" class="pg" disabled={curPage <= 1 || loading} aria-label="หน้าก่อนหน้า" onclick={() => (curPage = Math.max(1, curPage - 1))}>
						<ChevronLeft size={15} />
					</button>
					{#each pageNums as pn, i (i)}
						{#if pn === '…'}
							<span class="pg-ell num">…</span>
						{:else}
							<button type="button" class="pg num" class:current={pn === curPage} disabled={loading} onclick={() => (curPage = pn)}>{pn}</button>
						{/if}
					{/each}
					<button type="button" class="pg" disabled={curPage >= totalPages || loading} aria-label="หน้าถัดไป" onclick={() => (curPage = Math.min(totalPages, curPage + 1))}>
						<ChevronRight size={15} />
					</button>
					<button type="button" class="pg num" disabled={curPage >= totalPages || loading} aria-label="หน้าสุดท้าย" onclick={() => (curPage = totalPages)}>
						<ChevronsRight size={15} />
					</button>
				</div>
			</div>
		</div>
	{/if}
{/if}

<StatusModal bind:open={modalOpen} tone={modalTone} title={modalTitle} message={modalMsg} viewUrl={modalUrl} />

<style>
	.on-date {
		display: block;
		margin-top: 4px;
		color: #5b6470;
		white-space: nowrap;
	}
	.title-td .row-title {
		overflow-wrap: anywhere;
	}
	.hidden {
		visibility: hidden;
	}
	.head {
		display: flex;
		justify-content: space-between;
		align-items: center;
		gap: var(--space-4);
		flex-wrap: wrap;
	}
	h1 {
		font-size: var(--text-h3);
		margin: 0;
	}
	.head p {
		margin: 4px 0 0;
	}
	.toolbar {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		justify-content: space-between;
		gap: var(--space-3);
		margin: var(--space-4) 0;
	}
	.status-tabs {
		display: inline-flex;
		flex-wrap: wrap;
		gap: 6px;
	}
	.status-tabs button {
		padding: 7px 14px;
		border-radius: var(--radius-pill);
		border: 1px solid #d1d5db;
		background: #ffffff;
		color: #374151;
		font-size: var(--text-small);
		font-weight: 600;
		cursor: pointer;
	}
	.status-tabs button.active {
		background: #9b1c1c;
		color: #ffffff;
		border-color: #9b1c1c;
	}
	.status-tabs button:disabled {
		opacity: 0.45;
		cursor: not-allowed;
	}
	.banner.gap {
		display: flex;
		align-items: center;
		justify-content: space-between;
		flex-wrap: wrap;
		gap: 8px 12px;
		background: #fff7e6;
		border: 1px solid #f0c36d;
		color: #7a4a00;
	}
	.banner.gap span {
		display: inline-flex;
		align-items: center;
		gap: 8px;
	}
	.gaps {
		display: flex;
		flex-wrap: wrap;
		gap: 4px;
		margin-top: 4px;
	}
	.gap-tag {
		padding: 1px 8px;
		border-radius: 6px;
		background: #fff1d6;
		color: #7a4a00;
		font-size: 12.5px;
		line-height: 1.6;
	}
	.tool-right {
		display: flex;
		align-items: center;
		gap: 10px;
		flex-wrap: wrap;
	}
	.filter {
		min-width: 240px;
		max-width: 340px;
	}
	.per-page {
		display: inline-flex;
		align-items: center;
		gap: 6px;
	}
	.per-page select {
		width: auto;
		padding: 7px 38px 7px 12px;
	}
	.banner {
		margin: 0 0 var(--space-3);
		padding: 10px 14px;
		border-radius: 8px;
		font-size: var(--text-small);
	}
	.banner.ok {
		background: #f0fdf4;
		border: 1px solid #86efac;
		color: #166534;
		font-weight: 600;
	}
	.banner.err {
		background: #fef2f2;
		border: 1px solid #fca5a5;
		color: #991b1b;
		font-weight: 600;
	}
	.table-card {
		border-radius: 12px;
		border: 1px solid #e5e7eb;
		overflow: hidden;
		background: #ffffff;
	}
	.scroll {
		overflow-x: auto;
	}
	.data {
		width: 100%;
		border-collapse: collapse;
	}
	.data th,
	.data td {
		padding: 12px 14px;
		border-bottom: 1px solid #f3f4f6;
		vertical-align: middle;
	}
	.data tbody tr:hover {
		background: #f9fafb;
	}
	.thumb-th {
		width: 72px;
	}
	.thumb-link {
		display: block;
		width: 56px;
		height: 42px;
		border-radius: 8px;
		overflow: hidden;
		border: 1px solid #e5e7eb;
		background: #f3f4f6;
	}
	.thumb-link img {
		width: 100%;
		height: 100%;
		object-fit: cover;
		display: block;
	}
	.no-img {
		width: 100%;
		height: 100%;
		display: grid;
		place-items: center;
		color: #9ca3af;
	}
	.row-title {
		color: #111827;
		font-weight: 600;
		text-decoration: none;
	}
	.row-title:hover {
		color: #9b1c1c;
		text-decoration: underline;
	}
	.cell-txt {
		font-size: var(--text-small);
		color: #4b5563;
	}
	.pill {
		display: inline-block;
		padding: 3px 10px;
		border-radius: var(--radius-pill);
		font-size: 12px;
		font-weight: 700;
		white-space: nowrap;
	}
	.pill.pub {
		background: #dcfce7;
		color: #166534;
		border: 1px solid #86efac;
	}
	.pill.draft {
		background: #f3f4f6;
		color: #374151;
		border: 1px solid #d1d5db;
	}
	.pill.review {
		background: #fef3c7;
		color: #92400e;
		border: 1px solid #fcd34d;
	}
	.actions-th {
		text-align: right;
	}
	.code-td {
		white-space: nowrap;
	}
	.acts {
		display: flex;
		justify-content: flex-end;
		align-items: center;
		gap: 6px;
		white-space: nowrap;
	}
	.act-btn {
		padding: 6px 10px;
		font-size: 12.5px;
	}
	.icon-only {
		padding: 6px 8px;
	}
	.pager {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		justify-content: space-between;
		gap: 12px;
		padding: 12px 16px;
		background: #f9fafb;
		border-top: 1px solid #e5e7eb;
	}
	.pg-btns {
		display: inline-flex;
		align-items: center;
		gap: 4px;
	}
	.pg {
		min-width: 34px;
		height: 34px;
		padding: 0 8px;
		border-radius: 8px;
		border: 1px solid #d1d5db;
		background: #ffffff;
		color: #1f2937;
		font-size: 13px;
		font-weight: 600;
		display: inline-grid;
		place-items: center;
		cursor: pointer;
	}
	.pg:hover:not(:disabled) {
		background: #f3f4f6;
		border-color: #9ca3af;
	}
	.pg.current {
		background: #9b1c1c;
		color: #ffffff;
		border-color: #9b1c1c;
	}
	.pg:disabled {
		opacity: 0.45;
		cursor: not-allowed;
	}
	.pg-ell {
		padding: 0 4px;
		color: #6b7280;
	}
	/* Phones: each row becomes a card. The title opens it and the buttons are finger-sized. */
	@media (max-width: 720px) {
		.head p,
		.count,
		.when span,
		.data thead,
		.pg.num,
		.pg-ell.num,
		.single .pg-btns {
			display: none;
		}
		.head :global(.btn) {
			position: fixed;
			right: 16px;
			bottom: calc(76px + env(safe-area-inset-bottom));
			z-index: 30;
			min-height: 52px;
			padding: 0 20px;
			border-radius: 26px !important;
			font-size: 16px;
			box-shadow: 0 6px 18px rgb(0 0 0 / 0.28) !important;
		}
		.toolbar {
			display: grid;
			grid-template-columns: minmax(0, 1fr);
			gap: 10px;
			margin: 0 0 12px;
		}
		.tool-right {
			order: -1;
			flex-wrap: nowrap;
		}
		.filter {
			flex: 1;
			width: 0;
			min-width: 0;
			max-width: none;
		}
		.status-tabs {
			flex-wrap: nowrap;
			margin-inline: -16px;
			padding-inline: 16px;
			overflow-x: auto;
			scrollbar-width: none;
		}
		.status-tabs button {
			flex: none;
			min-height: 40px;
		}
		.table-card {
			margin-bottom: 64px; /* room for the add button under the last card */
			border: 0 !important;
			background: none !important;
			box-shadow: none !important;
			overflow: visible;
		}
		.data,
		.data tbody {
			display: grid;
			gap: 10px;
		}
		.data tbody tr {
			display: flex;
			flex-wrap: wrap;
			align-items: center;
			gap: 4px 10px;
			position: relative;
			padding: 12px;
			border: 1px solid #e5e7eb;
			border-radius: 12px;
			background: #ffffff;
		}
		.data td {
			padding: 0;
			border: 0 !important;
		}
		.data tr:has(.thumb-td) {
			padding-left: 84px;
			align-content: flex-start;
		}
		.thumb-td {
			position: absolute;
			top: 12px;
			left: 12px;
		}
		.thumb-link {
			width: 60px;
			height: 60px;
		}
		.data .title-td {
			order: -1;
			flex: 1 0 100%;
			min-width: 0;
		}
		.title-td .row-title {
			display: -webkit-box;
			-webkit-box-orient: vertical;
			-webkit-line-clamp: 2;
			line-clamp: 2;
			overflow: hidden;
			color: #111827;
			font-size: 16px;
			line-height: 1.55;
		}
		.code-td .row-title {
			color: #6b7280;
			font-size: 13px;
			font-weight: 500;
		}
		.data .actions-td {
			flex: 1 0 100%;
			margin-top: 8px;
		}
		.data tr:has(.thumb-td) .actions-td {
			margin-left: -72px;
			flex-basis: calc(100% + 72px);
		}
		.acts {
			gap: 8px;
		}
		.acts :global(.btn) {
			min-height: 44px;
			justify-content: center;
			font-size: 14px;
		}
		.acts :global(.act-btn) {
			flex: 1;
		}
		.acts :global(.icon-only) {
			width: 46px;
			padding: 0;
		}
		.pager {
			padding: 4px 2px;
			border: 0;
			background: none;
		}
		.pg {
			width: 48px;
			height: 44px;
		}
	}
</style>
