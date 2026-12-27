<script lang="ts">
	import Eye from '@lucide/svelte/icons/eye';
	import EyeOff from '@lucide/svelte/icons/eye-off';
	import Lock from '@lucide/svelte/icons/lock';
	import { page } from '$app/state';
	import { goto } from '$app/navigation';
	import { api, ApiError } from '#lib/api.ts';
	import { loginMessage, refreshSession, session } from '#lib/admin/session.svelte.ts';

	let email = $state('');
	let password = $state('');
	let showPw = $state(false);
	let err = $state('');
	let busy = $state(false);

	const target = () => {
		const next = page.url.searchParams.get('next') ?? '';
		return /^\/admin(\/[\w/-]*)?$/.test(next) && next !== '/admin/login' ? next : '/admin';
	};
	// Already signed in: there is nothing to do here.
	$effect(() => {
		if (session.checked && session.user && !busy) goto(target(), { replaceState: true });
	});

	async function submit(e: SubmitEvent) {
		e.preventDefault();
		busy = true;
		err = '';
		try {
			await api.post('/api/v1/auth/login', { email: email.trim(), password });
			await refreshSession();
			if (!session.user) throw new ApiError(session.failed ?? 500, 'error', '');
			await goto(target());
		} catch (e) {
			err = loginMessage(e instanceof ApiError ? e : null);
		} finally {
			busy = false;
			password = '';
		}
	}
</script>

<div class="login-wrap">
	<div class="login-card lux">
		<div class="login-head">
			<span class="badge-ic" aria-hidden="true"><Lock size={22} /></span>
			<h1>เข้าสู่ระบบหลังบ้าน</h1>
			<p class="small muted">แพลตฟอร์มเจ้าพ่อศรีนครเตา · บ้านเมืองเตา</p>
		</div>
		<form onsubmit={submit}>
			<label class="field">
				อีเมล
				<input type="email" bind:value={email} autocomplete="username" placeholder="name@sinakhontao.local" required />
			</label>
			<label class="field">
				รหัสผ่าน
				<div class="pw-row">
					<input
						type={showPw ? 'text' : 'password'}
						bind:value={password}
						autocomplete="current-password"
						placeholder="กรอกรหัสผ่าน"
						required
					/>
					<button
						type="button"
						class="pw-toggle"
						aria-label={showPw ? 'ซ่อนรหัสผ่าน' : 'แสดงรหัสผ่าน'}
						onclick={() => (showPw = !showPw)}
					>
						{#if showPw}<EyeOff size={18} />{:else}<Eye size={18} />{/if}
					</button>
				</div>
			</label>
			{#if err}<p class="err-box" role="alert">{err}</p>{/if}
			<button class="btn accent big-btn" disabled={busy}>
				{busy ? 'กำลังเข้าสู่ระบบ…' : 'เข้าสู่ระบบ'}
			</button>
		</form>
		<p class="back small"><a href="/">← กลับหน้าเว็บไซต์หลัก</a></p>
	</div>
</div>

<style>
	.login-wrap {
		min-height: calc(100vh - 120px);
		display: grid;
		place-items: center;
		padding: var(--space-5);
	}
	.login-card {
		width: min(420px, 100%);
		padding: var(--space-6);
		border-radius: var(--radius-l);
		background: var(--bg-raised);
		border: 1px solid var(--line-strong);
		box-shadow: var(--shadow-2);
	}
	.login-head {
		text-align: center;
		margin-bottom: var(--space-5);
		display: grid;
		justify-items: center;
		gap: 6px;
	}
	.badge-ic {
		width: 48px;
		height: 48px;
		border-radius: 50%;
		display: grid;
		place-items: center;
		background: #9b1c1c;
		color: #ffffff;
		margin-bottom: 4px;
	}
	h1 {
		font-size: var(--text-h3);
		margin: 0;
	}
	.login-head p {
		margin: 0;
	}
	form {
		display: grid;
		gap: var(--space-4);
	}
	.pw-row {
		position: relative;
		display: flex;
		align-items: center;
	}
	.pw-row input {
		width: 100%;
		padding-right: 50px;
	}
	.pw-toggle {
		position: absolute;
		right: 2px;
		width: 44px;
		height: 44px;
		display: grid;
		place-items: center;
		border: 0;
		border-radius: 8px;
		background: transparent;
		color: var(--fg-muted);
		cursor: pointer;
	}
	.pw-toggle:hover {
		color: var(--fg);
		background: var(--bg-sunken);
	}
	.err-box {
		margin: 0;
		padding: var(--space-3);
		border-radius: 8px;
		background: #fef2f2;
		border: 1px solid #fca5a5;
		color: #991b1b;
		font-size: var(--text-small);
		font-weight: 500;
	}
	.big-btn {
		width: 100%;
		justify-content: center;
		padding: 12px;
	}
	.back {
		text-align: center;
		margin: var(--space-4) 0 0;
	}
	.back a {
		color: var(--fg-muted);
		text-decoration: none;
	}
	.back a:hover {
		color: var(--accent-strong);
	}
</style>
