<script lang="ts">
	// The session ran out while somebody was working: sign in on top of the page, so nothing typed is lost.
	import { api, ApiError } from '#lib/api.ts';
	import { loginMessage, refreshSession, session } from './session.svelte.ts';
	let password = $state('');
	let err = $state('');
	let busy = $state(false);
	const email = $derived(session.user?.email ?? '');

	async function submit(e: SubmitEvent) {
		e.preventDefault();
		busy = true;
		err = '';
		try {
			await api.post('/api/v1/auth/login', { email, password });
			await refreshSession();
			session.expired = false;
			window.dispatchEvent(new Event('snt:signed-in'));
		} catch (x) {
			err = loginMessage(x instanceof ApiError ? x : null);
		} finally {
			busy = false;
			password = '';
		}
	}
	const focus = (el: HTMLInputElement) => el.focus();
</script>

<div class="bg" role="dialog" aria-modal="true" aria-label="เข้าสู่ระบบอีกครั้ง">
	<form onsubmit={submit}>
		<h2>หมดเวลาเข้าสู่ระบบ</h2>
		<p>ข้อมูลที่กรอกยังอยู่ ใส่รหัสผ่านเพื่อทำต่อ แล้วกดบันทึกอีกครั้ง</p>
		<input type="email" value={email} autocomplete="username" readonly aria-label="อีเมล" />
		<input type="password" bind:value={password} autocomplete="current-password" required placeholder="รหัสผ่าน" aria-label="รหัสผ่าน" use:focus />
		{#if err}<p class="err" role="alert">{err}</p>{/if}
		<button class="btn accent" disabled={busy}>{busy ? 'กำลังเข้าสู่ระบบ…' : 'เข้าสู่ระบบ'}</button>
		<a href="/admin/login" onclick={() => ((session.expired = false), (session.user = null))}>ใช้บัญชีอื่น</a>
	</form>
</div>

<style>
	.bg {
		position: fixed;
		inset: 0;
		z-index: 10001;
		display: grid;
		place-items: center;
		padding: 16px;
		overflow-y: auto;
		background: rgb(17 24 39 / 0.6);
	}
	form {
		width: min(400px, 100%);
		display: grid;
		gap: 14px;
		padding: 24px;
		border-radius: 16px;
		background: #fff;
		color: #111827;
	}
	h2 {
		margin: 0;
		font-size: 1.3rem;
	}
	p {
		margin: 0;
		color: #4b5563;
	}
	.err {
		color: #991b1b;
	}
	input {
		min-height: 46px;
	}
	.btn {
		justify-content: center;
	}
	a {
		justify-self: center;
		padding: 8px;
		color: #4b5563;
	}
</style>
