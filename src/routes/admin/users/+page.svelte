<script lang="ts">
	import { tick } from 'svelte';
	import { beforeNavigate } from '$app/navigation';
	import Plus from '@lucide/svelte/icons/plus';
	import Pencil from '@lucide/svelte/icons/pencil';
	import Eye from '@lucide/svelte/icons/eye';
	import EyeOff from '@lucide/svelte/icons/eye-off';
	import { api, ApiError } from '#lib/api.ts';
	import { session } from '#lib/admin/session.svelte.ts';
	import type { User } from '#lib/types.ts';

	let users = $state<User[]>([]);
	let editing = $state<(Partial<User> & { password?: string }) | null>(null);
	let showPw = $state(false);
	let msg = $state('');
	let err = $state('');
	let busy = $state(false);

	const typed = () => {
		if (!editing) return false;
		const u = users.find((x) => x.id === editing?.id);
		return Boolean(editing.password) || editing.name !== (u?.name ?? '') || editing.email !== (u?.email ?? '') || editing.role !== (u?.role ?? 'editor') || (editing.active ?? true) !== (u?.active ?? true);
	};
	/** Opening another form replaces this one, so ask before typed data is lost. */
	const leave = () => !typed() || confirm('มีข้อมูลที่ยังไม่ได้บันทึก เปิดฟอร์มอื่นแล้วข้อมูลจะหาย ต้องการเปิดหรือไม่');
	beforeNavigate((nav) => {
		if (!typed()) return;
		if (nav.willUnload || !confirm('มีข้อมูลที่ยังไม่ได้บันทึก ออกจากหน้านี้แล้วข้อมูลจะหาย ต้องการออกหรือไม่')) nav.cancel();
	});

	const load = async () => (users = await api.get<User[]>('/api/v1/admin/users'));
	/** The form opens below the list and the result shows above it: bring either one into view. */
	const show = async (what: string) => {
		await tick();
		document.querySelector(what)?.scrollIntoView({ block: 'center', behavior: 'smooth' });
	};
	$effect(() => {
		load().catch((e) => (err = e.message));
	});
	$effect(() => {
		const again = () => {
			err = '';
			load().catch((e) => (err = e.message));
		};
		window.addEventListener('snt:signed-in', again);
		return () => window.removeEventListener('snt:signed-in', again);
	});

	async function save(e: SubmitEvent) {
		e.preventDefault();
		if (!editing) return;
		busy = true;
		err = msg = '';
		const body = { email: editing.email, name: editing.name, role: editing.role, active: editing.active ?? true, password: editing.password ?? '' };
		try {
			if (editing.id) await api.put(`/api/v1/admin/users/${editing.id}`, body);
			else await api.post('/api/v1/admin/users', body);
			msg = editing.id ? 'บันทึกการแก้ไขผู้ใช้เรียบร้อยแล้ว' : 'เพิ่มผู้ใช้ใหม่เรียบร้อยแล้ว';
			editing = null;
			showPw = false;
			show('.banner.ok');
			await load();
		} catch (e) {
			err = e instanceof ApiError ? e.message : 'บันทึกไม่สำเร็จ';
		} finally {
			busy = false;
		}
	}
</script>

<div class="head">
	<div>
		<h1>ผู้ใช้งานระบบหลังบ้าน</h1>
		<p class="small muted">ผู้ดูแลระบบ: จัดการผู้ใช้ ตั้งค่า & ภาพหน้าแรก ลิงก์แบบประเมิน และการใช้ AI · ผู้จัดการเนื้อหา: เพิ่ม/แก้ไขเนื้อหาและดูแดชบอร์ด</p>
	</div>
	<button type="button" class="btn accent" disabled={editing !== null && !editing.id} onclick={() => leave() && ((editing = { role: 'editor', active: true, email: '', name: '', password: '' }), (showPw = false), (err = ''), show('form.edit'))}>
		<Plus size={16} /> เพิ่มผู้ใช้
	</button>
</div>

{#if msg}<p class="banner ok" role="status">{msg}</p>{/if}
{#if err && !editing}<p class="banner err" role="alert">{err}</p>{/if}

<div class="table-card lux">
	<table class="data">
		<thead><tr><th>ชื่อ</th><th>อีเมล</th><th>บทบาท</th><th>สถานะ</th><th class="r">จัดการ</th></tr></thead>
		<tbody>
			{#each users as u (u.id)}
				<tr>
					<td><strong>{u.name}</strong></td>
					<td class="muted small">{u.email}</td>
					<td>
						<span class="pill" class:adm={u.role === 'admin'}>
							{u.role === 'admin' ? 'ผู้ดูแลระบบ' : 'ผู้จัดการเนื้อหา'}
						</span>
					</td>
					<td>
						<span class="pill" class:on={u.active}>
							{u.active ? 'ใช้งานอยู่' : 'ระงับแล้ว'}
						</span>
					</td>
					<td class="r">
						<button type="button" class="btn quiet small" disabled={editing?.id === u.id} onclick={() => leave() && ((editing = { ...u, password: '' }), (showPw = false), (err = ''), show('form.edit'))}>
							<Pencil size={14} /> แก้ไข
						</button>
					</td>
				</tr>
			{/each}
		</tbody>
	</table>
</div>

{#if editing}
	<form class="edit lux" onsubmit={save}>
		<h2>{editing.id ? `แก้ไขผู้ใช้: ${editing.name}` : 'เพิ่มผู้ใช้ใหม่'}</h2>
		<label class="field">ชื่อ<input bind:value={editing.name} required maxlength="100" /></label>
		<label class="field">อีเมล<input type="email" bind:value={editing.email} required /></label>
		<label class="field">บทบาท
			<select bind:value={editing.role} disabled={editing.id === session.user?.id}>
				<option value="editor">ผู้จัดการเนื้อหา</option>
				<option value="admin">ผู้ดูแลระบบ</option>
			</select>
		</label>
		{#if editing.id && editing.id !== session.user?.id}
			<label class="check"><input type="checkbox" bind:checked={editing.active} /> เปิดใช้งานบัญชีนี้ (ปิด = ระงับทันที)</label>
		{/if}
		<label class="field">
			{editing.id ? 'ตั้งรหัสผ่านใหม่ (เว้นว่างถ้าไม่เปลี่ยน)' : 'รหัสผ่านเริ่มต้น (อย่างน้อย 10 ตัวอักษร)'}
			<div class="pw-row">
				<input type={showPw ? 'text' : 'password'} bind:value={editing.password} minlength="10" maxlength="128" autocomplete="new-password" required={!editing.id} />
				<button type="button" class="pw-toggle" aria-label={showPw ? 'ซ่อนรหัสผ่าน' : 'แสดงรหัสผ่าน'} onclick={() => (showPw = !showPw)}>
					{#if showPw}<EyeOff size={17} />{:else}<Eye size={17} />{/if}
				</button>
			</div>
		</label>
		{#if err}<p class="banner err" role="alert">{err}</p>{/if}
		<div class="bar">
			<button class="btn accent" disabled={busy}>{busy ? 'กำลังบันทึก…' : 'บันทึก'}</button>
			<button type="button" class="btn quiet" onclick={() => (editing = null)}>ยกเลิก</button>
		</div>
	</form>
{/if}

<style>
	.head {
		display: flex;
		justify-content: space-between;
		align-items: center;
		flex-wrap: wrap;
		gap: var(--space-3);
		margin-bottom: var(--space-4);
	}
	h1 {
		font-size: var(--text-h3);
		margin: 0;
	}
	.head p {
		margin: 4px 0 0;
	}
	.table-card {
		border-radius: var(--radius-l);
		border: 1px solid var(--line);
		overflow: hidden;
	}
	.data {
		width: 100%;
		border-collapse: collapse;
	}
	.data th,
	.data td {
		padding: 12px 14px;
		border-bottom: 1px solid var(--line);
		vertical-align: middle;
	}
	.r {
		text-align: right;
	}
	/* On phones each user becomes a block, so the edit button is always on screen. */
	@media (max-width: 640px) {
		.data thead {
			display: none;
		}
		.data tr {
			display: block;
			padding: 10px 14px;
			border-bottom: 1px solid var(--line);
		}
		.data td {
			display: block;
			padding: 3px 0;
			border: 0;
			overflow-wrap: anywhere;
		}
		.r {
			text-align: left;
		}
	}
	.pill {
		display: inline-block;
		padding: 3px 10px;
		border-radius: var(--radius-pill);
		font-size: 12px;
		font-weight: 700;
		background: var(--bg-sunken);
		color: var(--fg-muted);
		border: 1px solid var(--line-strong);
	}
	.pill.adm {
		background: #fef2f2;
		color: #991b1b;
		border-color: #fca5a5;
	}
	.pill.on {
		background: #dcfce7;
		color: #166534;
		border-color: #86efac;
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
	.edit {
		display: grid;
		gap: var(--space-3);
		max-width: 520px;
		margin-top: var(--space-5);
		padding: var(--space-5);
		border-radius: var(--radius-l);
		border: 1px solid var(--line-strong);
		border-top: 3px solid var(--accent);
	}
	.edit h2 {
		margin: 0;
		font-size: var(--text-lead);
	}
	.check {
		display: flex;
		gap: var(--space-2);
		align-items: center;
		font-size: var(--text-small);
	}
	.pw-row {
		position: relative;
		display: flex;
		align-items: center;
	}
	.pw-row input {
		width: 100%;
		padding-right: 42px;
	}
	.pw-toggle {
		position: absolute;
		right: 6px;
		width: 32px;
		height: 32px;
		border: 0;
		border-radius: 8px;
		background: transparent;
		color: var(--fg-muted);
		display: grid;
		place-items: center;
		cursor: pointer;
	}
	.bar {
		display: flex;
		gap: var(--space-2);
	}
	@media (max-width: 640px) {
		.head :global(.btn),
		.r :global(.btn),
		.bar :global(.btn) {
			min-height: 46px;
			justify-content: center;
		}
		.head :global(.btn),
		.r :global(.btn) {
			width: 100%;
		}
		.data tr {
			display: flex;
			flex-wrap: wrap;
			gap: 4px 8px;
		}
		.data td:nth-child(-n + 2),
		.data .r {
			flex: 1 0 100%;
		}
		.edit {
			padding: 16px;
		}
		.bar :global(.btn) {
			flex: 1;
		}
		.pw-toggle {
			width: 44px;
			height: 44px;
			right: 0;
		}
	}
</style>
