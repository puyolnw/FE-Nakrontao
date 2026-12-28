<script lang="ts">
	import LayoutDashboard from '@lucide/svelte/icons/layout-dashboard';
	import BookOpen from '@lucide/svelte/icons/book-open';
	import MapPin from '@lucide/svelte/icons/map-pin';
	import Route from '@lucide/svelte/icons/route';
	import CalendarDays from '@lucide/svelte/icons/calendar-days';
	import Store from '@lucide/svelte/icons/store';
	import Newspaper from '@lucide/svelte/icons/newspaper';
	import MessageSquareText from '@lucide/svelte/icons/message-square-text';
	import ClipboardList from '@lucide/svelte/icons/clipboard-list';
	import Sparkles from '@lucide/svelte/icons/sparkles';
	import Users from '@lucide/svelte/icons/users';
	import Settings from '@lucide/svelte/icons/settings';
	import History from '@lucide/svelte/icons/history';
	import UserCircle from '@lucide/svelte/icons/user-circle';
	import LogOut from '@lucide/svelte/icons/log-out';
	import ExternalLink from '@lucide/svelte/icons/external-link';
	import Menu from '@lucide/svelte/icons/menu';
	import X from '@lucide/svelte/icons/x';
	import Gauge from '@lucide/svelte/icons/gauge';
	import QrCode from '@lucide/svelte/icons/qr-code';
	import ArrowLeft from '@lucide/svelte/icons/arrow-left';
	import { page } from '$app/state';
	import { goto } from '$app/navigation';
	import { api, ApiError } from '#lib/api.ts';
	import { AI_EVAL, SURVEY } from '#lib/features.ts';
	import ErrorView from '#lib/components/ErrorView.svelte';
	import Status from '#lib/components/Status.svelte';
	import LoginDialog from '#lib/admin/LoginDialog.svelte';
	import { forgetView } from '#lib/admin/list-view.ts';
	import { refreshSession, session } from '#lib/admin/session.svelte.ts';
	import { formLang } from '#lib/admin/form-lang.svelte.ts';
	import type { LayoutProps } from './$types';

	let { children }: LayoutProps = $props();
	const onLogin = $derived(page.url.pathname === '/admin/login');
	let drawerOpen = $state(false);
	let leaving = false; // signed out on purpose: the next person must not land on this page

	$effect(() => {
		if (!session.checked) refreshSession();
	});
	$effect(() => {
		if (session.checked && !session.user && session.failed === null && !onLogin && !leaving) goto(`/admin/login${page.url.pathname === '/admin' ? '' : `?next=${encodeURIComponent(page.url.pathname)}`}`);
	});

	async function logout() {
		try {
			await api.post('/api/v1/auth/logout');
		} catch (e) {
			// Pretending to be signed out would leave the account open on a shared computer.
			if (!(e instanceof ApiError && e.status === 401)) {
				alert('ออกจากระบบไม่สำเร็จ บัญชียังเปิดอยู่ ตรวจอินเทอร์เน็ตแล้วลองอีกครั้ง');
				return;
			}
		}
		leaving = true;
		session.user = null;
		session.expired = false;
		await goto('/admin/login');
		leaving = false;
	}

	$effect(() => {
		const out = () => (session.expired = Boolean(session.user) && !onLogin);
		window.addEventListener('snt:signed-out', out);
		return () => window.removeEventListener('snt:signed-out', out);
	});

	type NavItem = { href: string; label: string; icon: typeof LayoutDashboard; exact?: boolean; admin?: boolean };
	const groups: { title: string; items: NavItem[] }[] = [
		{
			title: 'ภาพรวม',
			items: [{ href: '/admin', label: 'แดชบอร์ด', icon: LayoutDashboard, exact: true }]
		},
		{
			title: 'จัดการเนื้อหา',
			items: [
				{ href: '/admin/c/knowledge', label: 'บทความและองค์ความรู้', icon: BookOpen },
				{ href: '/admin/c/places', label: 'สถานที่', icon: MapPin },
				{ href: '/admin/c/routes', label: 'เส้นทางแนะนำ', icon: Route },
				{ href: '/admin/c/events', label: 'ปฏิทินกิจกรรม', icon: CalendarDays },
				{ href: '/admin/c/shops', label: 'ร้านค้าและผลิตภัณฑ์', icon: Store },
				{ href: '/admin/c/news', label: 'ข่าวสาร', icon: Newspaper },
				{ href: '/admin/c/faq', label: 'คำถามที่พบบ่อย (AI)', icon: MessageSquareText }
			]
		},
		...(SURVEY || AI_EVAL ? [{
			title: 'รายงานและวิจัย',
			items: [
				...(SURVEY ? [{ href: '/admin/survey', label: 'ผลแบบประเมิน', icon: ClipboardList }] : []),
				...(AI_EVAL ? [{ href: '/admin/eval', label: 'ทดสอบ AI (วิจัย)', icon: Sparkles }] : [])
			]
		}] : []),
		{
			title: 'ระบบ',
			items: [
				{ href: '/admin/users', label: 'ผู้ใช้งาน', icon: Users, admin: true },
				{ href: '/admin/feedback', label: 'ลิงก์แบบประเมิน', icon: QrCode, admin: true },
				{ href: '/admin/ai-usage', label: 'การใช้ AI', icon: Gauge, admin: true },
				{ href: '/admin/settings', label: 'ตั้งค่า & ภาพหน้าแรก', icon: Settings, admin: true },
				{ href: '/admin/audit', label: 'ประวัติการแก้ไข', icon: History, admin: true },
				{ href: '/admin/account', label: 'บัญชีของฉัน', icon: UserCircle }
			]
		}
	];

	function isActive(href: string, exact = false): boolean {
		const p = page.url.pathname;
		return exact ? p === href : p === href || p.startsWith(href + '/');
	}
	// ---- phone: the top bar names the page, and on a form it holds "back" and the language switch.
	const res = $derived(page.params.res ?? '');
	const onForm = $derived(Boolean(page.params.res && page.params.id));
	const current = $derived(groups.flatMap((g) => g.items).find((n) => isActive(n.href, n.exact))?.label ?? 'ระบบหลังบ้าน');
	const barTitle = $derived(onForm ? `${page.params.id === 'new' ? 'เพิ่ม' : 'แก้ไข'}${current.split(' (')[0]}` : current);
	const hasLangs = $derived(onForm || page.url.pathname === '/admin/settings');
	const tabs = [
		{ href: '/admin', label: 'ภาพรวม', icon: LayoutDashboard, exact: true },
		{ href: '/admin/c/events', label: 'ปฏิทิน', icon: CalendarDays },
		{ href: '/admin/c/knowledge', label: 'บทความ', icon: BookOpen },
		{ href: '/admin/c/shops', label: 'ร้านค้า', icon: Store }
	];
	$effect(() => {
		void page.url.pathname;
		formLang.code = 'th';
	});

	// The API enforces roles; this only spares editors a form they cannot save.
	const blocked = $derived(session.user?.role !== 'admin' && groups.some((g) => g.items.some((n) => n.admin && isActive(n.href))));
</script>

<svelte:head><meta name="robots" content="noindex" /></svelte:head>

{#if onLogin}
	<div class="admin-root login-bg">{@render children()}</div>
{:else if session.user}
	<div class="admin-root shell">
		<header class="m-bar">
			{#if onForm}<a class="m-btn" href="/admin/c/{res}" aria-label="กลับไปหน้ารายการ"><ArrowLeft size={22} /></a>{/if}
			<strong class="m-title">{barTitle}</strong>
			{#if hasLangs}
				<div class="m-langs" role="group" aria-label="ภาษาที่กำลังกรอก">
					{#each [['th', 'ไทย'], ['zh', '中文'], ['en', 'EN']] as const as [code, label] (code)}
						<button type="button" class:on={formLang.code === code} aria-pressed={formLang.code === code} onclick={() => (formLang.code = code)}>{label}</button>
					{/each}
				</div>
			{:else}
				<a class="m-btn" href="/" target="_blank" rel="noopener" aria-label="เปิดหน้าเว็บ"><ExternalLink size={19} /></a>
			{/if}
		</header>

		{#if drawerOpen}
			<button type="button" class="backdrop" aria-label="ปิดเมนู" onclick={() => (drawerOpen = false)}></button>
		{/if}

		<aside class:open={drawerOpen}>
			<div class="brand-box">
				<a class="brand" href="/admin" onclick={() => (drawerOpen = false)}>ระบบหลังบ้าน</a>
				<span class="small muted">เจ้าพ่อศรีนครเตา</span>
				<button type="button" class="m-btn close" aria-label="ปิดเมนู" onclick={() => (drawerOpen = false)}><X size={22} /></button>
			</div>

			<nav aria-label="เมนูหลังบ้าน">
				{#each groups as g (g.title)}
					{@const visible = g.items.filter((n) => !n.admin || session.user?.role === 'admin')}
					{#if visible.length}
						<div class="nav-group">
							<p class="group-title">{g.title}</p>
							{#each visible as n (n.href)}
								{@const Icon = n.icon}
								<a
									href={n.href}
									class:active={isActive(n.href, n.exact)}
									aria-current={isActive(n.href, n.exact) ? 'page' : undefined}
									onclick={() => ((drawerOpen = false), forgetView(n.href.split('/')[3] ?? ''))}
								>
									<Icon size={16} />
									<span>{n.label}</span>
								</a>
							{/each}
						</div>
					{/if}
				{/each}
			</nav>

			<div class="me">
				<div class="me-info">
					<strong>{session.user.name}</strong>
					<span class="role-badge" class:adm={session.user.role === 'admin'}>
						{session.user.role === 'admin' ? 'ผู้ดูแลระบบ' : 'ผู้จัดการเนื้อหา'}
					</span>
				</div>
				<div class="me-acts">
					<a class="btn quiet small" href="/" target="_blank" rel="noopener">
						<ExternalLink size={14} /> เปิดหน้าเว็บ
					</a>
					<button type="button" class="btn quiet small" onclick={logout}>
						<LogOut size={14} /> ออกจากระบบ
					</button>
				</div>
			</div>
		</aside>
		<main class="content" class:on-form={onForm}>
			{#if blocked}
				<p class="error" role="alert">หน้านี้สำหรับผู้ดูแลระบบเท่านั้น</p>
			{:else}
				{@render children()}
			{/if}
		</main>
		{#if !onForm}
			<nav class="m-tabs" aria-label="เมนูลัด">
				{#each tabs as n (n.href)}
					{@const Icon = n.icon}
					<a href={n.href} onclick={() => forgetView(n.href.split('/')[3] ?? '')} class:active={isActive(n.href, n.exact)} aria-current={isActive(n.href, n.exact) ? 'page' : undefined}><Icon size={22} /><span>{n.label}</span></a>
				{/each}
				<button type="button" class:active={!tabs.some((n) => isActive(n.href, n.exact))} aria-expanded={drawerOpen} onclick={() => (drawerOpen = true)}><Menu size={22} /><span>เมนูอื่น</span></button>
			</nav>
		{/if}
	</div>
{:else if session.failed !== null}
	<div class="admin-root"><ErrorView code={session.failed} retry={refreshSession} /></div>
{:else}
	<div class="checking"><Status loading error={null} /></div>
{/if}
{#if session.expired && session.user}<div class="admin-root over"><LoginDialog /></div>{/if}

<style>
	/* Dedicated high-contrast light CMS theme — isolated from the public shrine theme */
	.admin-root {
		color-scheme: light;
		--bg: #f4f5f7;
		--bg-raised: #ffffff;
		--bg-sunken: #eceef2;
		--bg-tint: #f3f4f6;
		--fg: #111827;
		--fg-muted: #4b5563;
		--heading-color: #111827;
		--line: #e5e7eb;
		--line-strong: #d1d5db;
		--accent: #9b1c1c;
		--accent-strong: #7f1d1d;
		--accent-soft: #fef2f2;
		--on-accent: #ffffff;
		--danger: #b91c1c;
		--ok: #15803d;
		--btn-primary-bg: #9b1c1c;
		--btn-primary-fg: #ffffff;
		--btn-quiet-bg: #ffffff;
		--btn-quiet-fg: #1f2937;
		--btn-quiet-line: #d1d5db;
		--font-display: 'IBM Plex Sans Thai', 'Noto Sans Thai', 'Sarabun', 'Segoe UI', system-ui, sans-serif;
		--font-head: 'IBM Plex Sans Thai', 'Noto Sans Thai', 'Sarabun', 'Segoe UI', system-ui, sans-serif;
		--font-body: 'IBM Plex Sans Thai', 'Noto Sans Thai', 'Sarabun', 'Segoe UI', system-ui, sans-serif;
		--shadow-1: 0 1px 2px rgb(0 0 0 / 0.05);
		--shadow-2: 0 6px 20px rgb(0 0 0 / 0.08);
		font-family: var(--font-body);
		color: var(--fg);
		background: var(--bg);
		min-height: 100vh;
	}
	.over {
		min-height: 0;
		background: none;
	}
	.login-bg {
		background: linear-gradient(180deg, #f8fafc 0%, #eef2f6 100%);
	}
	.admin-root :global(h1),
	.admin-root :global(h2),
	.admin-root :global(h3),
	.admin-root :global(h4) {
		font-family: var(--font-head) !important;
		color: #111827 !important;
		letter-spacing: -0.01em;
	}
	.admin-root :global(p),
	.admin-root :global(span),
	.admin-root :global(td),
	.admin-root :global(th),
	.admin-root :global(label),
	.admin-root :global(dt),
	.admin-root :global(dd) {
		font-family: var(--font-body);
	}
	.admin-root :global(.muted) {
		color: #4b5563 !important;
	}
	.admin-root :global(.lux) {
		background: #ffffff !important;
		color: #111827 !important;
		border: 1px solid #e5e7eb !important;
		box-shadow: 0 1px 3px rgb(0 0 0 / 0.04) !important;
		backdrop-filter: none !important;
	}
	.admin-root :global(input),
	.admin-root :global(select),
	.admin-root :global(textarea) {
		background-color: #ffffff !important;
		color: #111827 !important;
		border: 1px solid #d1d5db !important;
		border-radius: 8px !important;
		font-family: var(--font-body) !important;
		padding: 9px 12px;
	}
	.admin-root :global(select) {
		padding-right: 40px;
		background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='16' height='16' viewBox='0 0 24 24' fill='none' stroke='%23374151' stroke-width='2.2' stroke-linecap='round'%3E%3Cpath d='m6 9 6 6 6-6'/%3E%3C/svg%3E") !important;
	}
	.admin-root :global(input[type='checkbox']) {
		width: 20px;
		height: 20px;
		padding: 0;
		flex: none;
		accent-color: #9b1c1c;
	}
	.admin-root :global(.notice) {
		background: #f0fdf4;
		border: 1px solid #86efac;
		color: #166534;
	}
	.admin-root :global(input::placeholder),
	.admin-root :global(textarea::placeholder) {
		color: #9ca3af !important;
	}
	.admin-root :global(input:focus),
	.admin-root :global(select:focus),
	.admin-root :global(textarea:focus) {
		outline: 2px solid #9b1c1c !important;
		outline-offset: 1px;
		border-color: #9b1c1c !important;
	}
	.admin-root :global(.btn) {
		font-family: var(--font-body) !important;
		font-weight: 600 !important;
		border-radius: 8px !important;
		box-shadow: none !important;
	}
	.admin-root :global(.btn.accent),
	.admin-root :global(.btn:not(.quiet):not(.danger)) {
		background: #9b1c1c !important;
		color: #ffffff !important;
		border: 1px solid #9b1c1c !important;
	}
	.admin-root :global(.btn.accent:hover),
	.admin-root :global(.btn:not(.quiet):not(.danger):hover) {
		background: #7f1d1d !important;
	}
	.admin-root :global(.btn.quiet) {
		background: #ffffff !important;
		color: #1f2937 !important;
		border: 1px solid #d1d5db !important;
	}
	.admin-root :global(.btn.quiet:hover) {
		background: #f3f4f6 !important;
		border-color: #9ca3af !important;
	}
	.admin-root :global(.btn.danger) {
		background: #ffffff !important;
		color: #b91c1c !important;
		border: 1px solid #fca5a5 !important;
	}
	.admin-root :global(.btn.danger:hover) {
		background: #fef2f2 !important;
	}
	.admin-root :global(table.data thead th) {
		background: #f9fafb !important;
		color: #374151 !important;
		font-weight: 700 !important;
		font-size: 13px !important;
		border-bottom: 1px solid #e5e7eb !important;
	}
	.admin-root :global(table.data td) {
		color: #111827 !important;
		border-bottom: 1px solid #f3f4f6 !important;
	}
	.admin-root :global(.ok) {
		color: #15803d !important;
		font-weight: 600;
	}
	.admin-root :global(.error) {
		color: #b91c1c !important;
		font-weight: 600;
	}
	.admin-root :global(a) {
		color: #9b1c1c;
	}

	.shell {
		display: grid;
		min-height: 100vh;
		background: var(--bg);
	}
	@media (min-width: 960px) {
		.shell {
			grid-template-columns: 260px minmax(0, 1fr);
		}
		aside {
			position: sticky;
			top: 0;
			height: 100vh;
			overflow-y: auto;
		}
	}
	aside {
		border-right: 1px solid var(--line);
		background: var(--bg-raised);
		padding: var(--space-4);
		display: flex;
		flex-direction: column;
		gap: var(--space-4);
	}
	.brand-box {
		display: grid;
		gap: 2px;
		padding-bottom: var(--space-3);
		border-bottom: 1.5px solid var(--accent);
	}
	.brand {
		font-family: var(--font-display);
		line-height: 1.3;
		font-weight: 700;
		font-size: 1.25rem;
		text-decoration: none;
		color: var(--accent-strong);
	}
	aside nav {
		display: grid;
		gap: var(--space-4);
		flex: 1;
		align-content: start;
	}
	.nav-group {
		display: grid;
		gap: 3px;
	}
	.group-title {
		margin: 0 0 4px;
		padding: 0 10px;
		font-size: 11px;
		font-weight: 700;
		letter-spacing: 0.04em;
		text-transform: uppercase;
		color: var(--fg-muted);
	}
	.shell aside nav a {
		display: flex;
		align-items: center;
		gap: 10px;
		text-decoration: none;
		padding: 8px 10px;
		border-radius: 10px;
		font-size: var(--text-small);
		color: var(--fg-muted);
		border: 1px solid transparent;
		transition: background 150ms ease, color 150ms ease;
	}
	.shell aside nav a:hover {
		background: var(--bg-sunken);
		color: var(--fg);
	}
	.shell aside nav a.active {
		color: var(--accent-strong);
		background: var(--accent-soft);
		border-color: var(--line-strong);
		font-weight: 600;
	}
	/* Stays in view when the menu is taller than the screen, so "sign out" is always reachable. */
	.me {
		position: sticky;
		bottom: 0;
		z-index: 1;
		margin: 0 calc(-1 * var(--space-4)) calc(-1 * var(--space-4));
		padding: var(--space-3) var(--space-4) var(--space-4);
		background: var(--bg-raised);
		border-top: 1px solid var(--line);
		display: grid;
		gap: var(--space-2);
	}
	.me-info {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 8px;
		font-size: var(--text-small);
	}
	.role-badge {
		font-size: 11px;
		font-weight: 700;
		padding: 2px 8px;
		border-radius: var(--radius-pill);
		background: var(--bg-sunken);
		color: var(--fg-muted);
		border: 1px solid var(--line);
		white-space: nowrap;
	}
	.role-badge.adm {
		background: var(--accent-soft);
		color: var(--accent-strong);
		border-color: var(--accent);
	}
	.me-acts {
		display: grid;
		grid-template-columns: 1fr 1fr;
		gap: 6px;
	}
	.me-acts :global(.btn) {
		justify-content: center;
		padding: 6px 8px;
		font-size: 12px;
	}
	.content {
		padding: 24px 32px;
		min-width: 0;
		width: 100%;
		box-sizing: border-box;
	}
	.m-bar,
	.m-tabs,
	.close {
		display: none;
	}
	.backdrop {
		display: none;
	}
	.checking {
		min-height: 100vh;
		display: grid;
		place-items: center;
		background: #f4f5f7;
		color: #4b5563;
	}
	@media (max-width: 959px) {
		.shell {
			grid-template-columns: minmax(0, 1fr);
			grid-template-rows: auto 1fr;
			align-content: start;
		}
		.m-bar {
			display: flex;
			align-items: center;
			gap: 10px;
			position: sticky;
			top: 0;
			z-index: 40;
			min-height: 58px;
			box-sizing: border-box;
			padding: 6px 12px 6px 16px;
			background: #ffffff;
			border-bottom: 1px solid #e5e7eb;
		}
		.shell .m-btn {
			flex: none;
			width: 44px;
			height: 44px;
			display: grid;
			place-items: center;
			border-radius: 10px;
			border: 0;
			background: none;
			color: #111827;
			cursor: pointer;
			text-decoration: none;
		}
		.m-bar a:first-child {
			margin-left: -12px;
		}
		.m-title {
			flex: 1;
			min-width: 0;
			font-size: 18px;
			line-height: 1.5;
			white-space: nowrap;
			overflow: hidden;
			text-overflow: ellipsis;
		}
		.backdrop {
			display: block;
			position: fixed;
			inset: 0;
			z-index: 45;
			border: 0;
			background: rgb(17 24 39 / 0.45);
			cursor: pointer;
		}
		aside {
			position: fixed;
			top: 0;
			left: 0;
			bottom: 0;
			z-index: 50;
			width: min(320px, 88vw);
			box-sizing: border-box;
			visibility: hidden;
			overflow-y: auto;
			transform: translateX(-100%);
			transition: transform 220ms ease, visibility 220ms;
			box-shadow: 0 12px 36px rgb(0 0 0 / 0.22);
		}
		aside.open {
			transform: translateX(0);
			visibility: visible;
		}
		.brand-box {
			position: relative;
			padding-right: 48px;
		}
		.shell .close {
			position: absolute;
			top: 0;
			right: -8px;
		}
		.shell aside nav a {
			min-height: 46px;
			box-sizing: border-box;
			font-size: 16px;
		}
		.group-title {
			font-size: 13px;
		}
		.me-acts :global(.btn) {
			min-height: 44px;
			font-size: 14px;
		}
		.content {
			padding: 16px 16px calc(88px + env(safe-area-inset-bottom));
		}
		.content.on-form {
			padding-bottom: calc(88px + env(safe-area-inset-bottom));
		}
		/* The top bar already says which page this is. */
		.content > :global(h1),
		.content :global(.head h1),
		.content :global(.title-row h1) {
			position: absolute;
			width: 1px;
			height: 1px;
			overflow: hidden;
			clip-path: inset(50%);
			white-space: nowrap;
		}
		.m-tabs {
			position: fixed;
			inset: auto 0 0;
			z-index: 40;
			display: grid;
			grid-template-columns: repeat(5, 1fr);
			padding: 4px 4px calc(4px + env(safe-area-inset-bottom));
			background: #ffffff;
			border-top: 1px solid #e5e7eb;
		}
		.shell .m-tabs a,
		.m-tabs button {
			display: grid;
			justify-items: center;
			align-content: center;
			gap: 2px;
			min-height: 54px;
			padding: 0;
			border: 0;
			border-radius: 10px;
			background: none;
			color: #4b5563;
			font: 500 13px/1.4 var(--font-body);
			text-decoration: none;
			cursor: pointer;
		}
		.shell .m-tabs .active {
			color: #9b1c1c;
			background: #fef2f2;
			font-weight: 700;
		}
		.m-langs {
			display: none;
		}
	}
	@media (max-width: 720px) {
		.m-langs {
			flex: none;
			display: flex;
			padding: 3px;
			border-radius: 10px;
			background: #eceef2;
		}
		.m-langs button {
			min-width: 46px;
			height: 38px;
			padding: 0 6px;
			border: 0;
			border-radius: 8px;
			background: none;
			color: #374151;
			font: 600 14px/1 var(--font-body);
			cursor: pointer;
		}
		.m-langs .on {
			background: #9b1c1c;
			color: #ffffff;
		}
		.admin-root :global(input:not([type='checkbox'], [type='radio'])),
		.admin-root :global(select) {
			min-height: 46px;
			font-size: 16px; /* smaller text makes iPhones zoom the page in */
		}
		.admin-root :global(textarea) {
			font-size: 16px;
		}
	}
</style>
