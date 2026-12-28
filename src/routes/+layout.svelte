<script lang="ts">
	import { startThaiWrap } from '#lib/thaiwrap.ts';
	import '#lib/styles/base.css';
	import { onMount } from 'svelte';
	import { page } from '$app/state';
	import { afterNavigate, onNavigate } from '$app/navigation';
	import ArrowUpRight from '@lucide/svelte/icons/arrow-up-right';
	import Header from '#lib/components/Header.svelte';
	import ChatWidget from '#lib/components/ChatWidget.svelte';
	import { openChat } from '#lib/chat.svelte.ts';
	import { i18n, t, tr, type Key } from '#lib/i18n.svelte.ts';
	import { pickLang, safeUrl } from '#lib/util.ts';
	import { qrDataUrl } from '#lib/qr.ts';
	import { logo, loadSettings, site } from '#lib/settings.svelte.ts';
	import Crash from '#lib/components/Crash.svelte';
	import NavProgress from '#lib/components/NavProgress.svelte';
	import { currentDraft, previewing } from '#lib/draft.svelte.ts';
	import { SURVEY } from '#lib/features.ts';
	import { refreshTriggers, scrollBack, scrollToHash, scrollTop, startSmoothScroll } from '#lib/motion.ts';
	import { chrome } from '#lib/chrome.svelte.ts';
	import type { LayoutProps, Snapshot } from './$types';

	let { children }: LayoutProps = $props();
	const isAdmin = $derived(page.url.pathname.startsWith('/admin'));

	// Once per visit.
	onMount(() => {
		const splash = document.getElementById('splash');
		splash?.classList.add('gone');
		setTimeout(() => splash?.remove(), 300);
		loadSettings();
		if ('serviceWorker' in navigator && !import.meta.env.DEV) {
			navigator.serviceWorker.register('/sw.js').catch(() => {});
		}
	});
	$effect(() => {
		document.documentElement.lang = i18n.lang === 'zh' ? 'zh-Hans' : i18n.lang;
	});
	// The editor's preview frame follows the language chosen there, and its links stay put.
	$effect(() => {
		if (!previewing) return;
		const follow = () => (i18n.lang = currentDraft()?.lang ?? i18n.lang);
		const stay = (e: MouseEvent) => {
			const a = (e.target as Element | null)?.closest?.('a');
			if (a && !(a.origin === location.origin && a.pathname === location.pathname && a.hash)) {
				e.preventDefault();
				e.stopPropagation();
			}
		};
		follow();
		window.addEventListener('snt:draft', follow);
		document.addEventListener('click', stay, true);
		return () => {
			window.removeEventListener('snt:draft', follow);
			document.removeEventListener('click', stay, true);
		};
	});
	$effect(() => (isAdmin ? undefined : startSmoothScroll()));

	// Smooth cross-fade between pages where the browser supports View Transitions.
	onNavigate((nav) => {
		if (!document.startViewTransition || nav.from?.url.pathname === nav.to?.url.pathname) return;
		return new Promise((resolve) => {
			document.startViewTransition(async () => {
				resolve();
				await nav.complete;
			});
		});
	});

	// Back, forward and reload return to the place the visitor left, even while the page is still loading.
	export const snapshot: Snapshot<number> = { capture: () => scrollY, restore: (y) => y > 0 && scrollBack(y) };

	afterNavigate(({ from, to, type }) => {
		if (type !== 'popstate') {
			const news = Number(to?.url.searchParams.get('news')); // /community?news=ID opens at that item
			if (to?.url.hash) scrollToHash(to.url.hash);
			else if (news && to?.url.pathname === '/community') scrollToHash(`#news-${news}`);
			else if (type !== 'enter' && from?.url.pathname !== to?.url.pathname) scrollTop();
		}
		refreshTriggers();
		// Anonymous page-view counter for the dashboard (scope 9.4). Admin pages are not counted.
		const path = to?.url.pathname;
		if (!path || path.startsWith('/admin') || previewing) return;
		fetch('/api/v1/track', {
			method: 'POST',
			headers: { 'Content-Type': 'application/json' },
			body: JSON.stringify({ path, lang: i18n.lang }),
			keepalive: true
		}).catch(() => {});
	});

	// The assistant lives in a floating panel on every page, so links to /ask open it in place.
	function interceptAsk(e: MouseEvent) {
		if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
		const a = (e.target as Element | null)?.closest?.('a');
		if (!a || a.target || a.origin !== location.origin || a.pathname !== '/ask') return;
		e.preventDefault();
		openChat(new URL(a.href).searchParams.get('q') ?? '');
	}
	// Capture phase, so this runs before the SvelteKit router's own link handler.
	$effect(() => {
		document.addEventListener('click', interceptAsk, true);
		return () => document.removeEventListener('click', interceptAsk, true);
	});

	const explore: { href: string; key: Key }[] = [
		{ href: '/visit', key: 'nav.visit' },
		{ href: '/wish', key: 'nav.wish' },
		{ href: '/places', key: 'nav.places' },
		{ href: '/calendar', key: 'nav.calendar' },
		{ href: '/plan', key: 'nav.plan' }
	];
	const learn: { href: string; key: Key }[] = [
		{ href: '/articles', key: 'nav.history' },
		{ href: '/guide', key: 'nav.guide' },
		{ href: '/community', key: 'nav.community' },
		...(SURVEY ? [{ href: '/survey', key: 'about.survey' as Key }] : []),
		{ href: '/about', key: 'nav.about' },
		{ href: '/settings', key: 'nav.settings' }
	];
	const links: { href: string; key: Key }[] = [
		{ href: '/visit', key: 'nav.visit' },
		{ href: '/articles', key: 'nav.history' },
		{ href: '/guide', key: 'nav.guide' },
		{ href: '/places', key: 'nav.places' },
		{ href: '/plan', key: 'nav.plan' },
		{ href: '/calendar', key: 'nav.calendar' },
		{ href: '/community', key: 'nav.community' },
		...(SURVEY ? [{ href: '/survey', key: 'about.survey' as Key }] : []),
		{ href: '/about', key: 'nav.about' },
		{ href: '/settings', key: 'nav.settings' }
	];
	const year = $derived(new Date().getFullYear() + (i18n.lang === 'th' ? 543 : 0));
	// The evaluation form set in the back office; nothing shows while it is empty.
	const feedback = $derived(safeUrl(site.value.feedback?.url));
	let feedbackQr = $state('');
	$effect(() => {
		const target = feedback;
		feedbackQr = '';
		if (!target || isAdmin) return;
		let stale = false;
		qrDataUrl(target, 8).then((src) => !stale && (feedbackQr = src)).catch(() => {});
		return () => (stale = true);
	});
	$effect(() => startThaiWrap());
</script>

<svelte:head>
	<title>{chrome.title && !isAdmin ? `${chrome.title} · ` : ''}{tr(site.value.site?.name) || 'เจ้าพ่อศรีนครเตา'}</title>
</svelte:head>

{#snippet page_()}
	<svelte:boundary>
		{@render children()}
		{#snippet failed(error, reset)}<Crash {error} {reset} />{/snippet}
	</svelte:boundary>
{/snippet}

<NavProgress />
{#if isAdmin}
	<div class="admin-host">{@render page_()}</div>
{:else}
	<a class="skip visually-hidden" href="#main">{t('a11y.skip')}</a>
	<Header />
	<main id="main">
		{@render page_()}
	</main>
	{#if !previewing}
		<ChatWidget />
	{/if}
	<footer class="dark">
		<div class="wrap">
			<div class="cta">
				<p class="eyebrow">{page.url.pathname === '/plan' ? t('nav.wish') : t('nav.plan')}</p>
				{#key i18n.lang}
					<h2 class="cta-title">
						{i18n.lang === 'zh' ? '来孟涛村，感受信仰之旅' : i18n.lang === 'en' ? 'Come feel the faith of Mueang Tao' : 'มาเยือนเมืองเตา สัมผัสศรัทธา'}
					</h2>
				{/key}
				<div class="cta-row">
					{#if page.url.pathname === '/plan'}
						<a class="btn accent big" href="/wish">{t('nav.wish')} <ArrowUpRight size={18} /></a>
					{:else}
						<a class="btn accent big" href="/plan">{t('plan.build')} <ArrowUpRight size={18} /></a>
					{/if}
					<button class="btn quiet big" onclick={() => openChat()}>{t('nav.ask')}</button>
				</div>
			</div>
			<div class="cols">
				<div class="fbrand">
					<div class="brand">
						<img src={logo()} alt="" width="44" height="44" style="object-fit:contain" />
						<strong>{tr(site.value.site?.name) || 'เจ้าพ่อศรีนครเตา'}</strong>
					</div>
					<p class="muted">{tr(site.value.site?.tagline)}</p>
				</div>
				<nav class="fexplore" aria-label={t('nav.visit')}>
					<p class="fh">{t('nav.visit')}</p>
					{#each explore as l (l.href)}<a href={l.href}>{t(l.key)}</a>{/each}
				</nav>
				<nav aria-label={t('nav.history')}>
					<p class="fh">{t('nav.more')}</p>
					{#each learn as l (l.href)}<a href={l.href}>{t(l.key)}</a>{/each}
				</nav>
				<div>
					<p class="fh">{t('place.contact')}</p>
					{#if site.value.site?.contact}
						{#each pickLang(site.value.site.contact, i18n.lang).split(/\s*·\s*/) as line (line)}<p class="contact-line">{line.replace(/(\d)-(\d)/g, '$1\u2011$2')}</p>{/each}
					{/if}
					{#if feedback}
						<div class="feedback">
							<p class="fh">{t('footer.feedback')}</p>
							{#if feedbackQr}<img src={feedbackQr} alt={t('footer.feedbackScan')} width="120" height="120" loading="lazy" />{/if}
							<a class="btn quiet" href={feedback} target="_blank" rel="noopener noreferrer">{t('footer.feedbackOpen')} <ArrowUpRight size={16} /></a>
						</div>
					{/if}
				</div>
			</div>
			<div class="bottom">
				<span>© {year} · {tr(site.value.site?.name) || 'เจ้าพ่อศรีนครเตา'}</span>
				<span>{t('photo.credit')}</span>
				<a href="/about#privacy">{t('about.privacy')}</a>
			</div>
		</div>
	</footer>
{/if}

<style>
	main {
		min-height: 60vh;
	}
	.admin-host {
		min-height: 100vh;
		width: 100%;
		display: block;
		background: #f4f5f7;
	}
	footer {
		position: relative;
		overflow: hidden;
		margin-top: var(--space-7);
		padding-top: var(--space-7);
		border-radius: 40px 40px 0 0;
		background: var(--footer-bg);
		color: var(--footer-fg);
	}
	.cta {
		padding-bottom: var(--space-8);
		border-bottom: var(--hair) solid var(--line);
	}
	.cta {
		--eyebrow-color: var(--footer-head);
		--eyebrow-star: var(--footer-head);
		text-align: center;
	}
	.cta-title {
		color: var(--footer-fg);
		font-family: var(--font-display);
		font-size: clamp(1.9rem, 4vw, 3.2rem);
		font-weight: 700;
		line-height: 1.6;
		max-width: none;
		margin-bottom: var(--space-5);
	}
	.cta-row {
		display: flex;
		flex-wrap: wrap;
		justify-content: center;
		gap: var(--space-3);
	}
	.cols {
		display: grid;
		grid-template-columns: 1fr 1fr;
		gap: var(--space-6) var(--space-5);
		padding-block: var(--space-7);
	}
	.fbrand {
		grid-column: 1 / -1;
	}
	@media (min-width: 900px) {
		.cols {
			grid-template-columns: 1.6fr 1fr 1fr 1.2fr;
		}
		.fbrand {
			grid-column: auto;
		}
	}
	.fbrand p {
		text-wrap: balance;
	}
	.fh {
		margin: 0 0 var(--space-2);
		font-weight: 600;
		font-size: var(--text-small);
		color: var(--footer-head);
	}
	.brand {
		display: flex;
		align-items: center;
		gap: var(--space-3);
		margin-bottom: var(--space-3);
	}
	.brand img {
		border-radius: 12px;
	}
	.brand strong {
		font-family: var(--font-head);
		font-size: var(--text-h4);
		font-weight: 600;
	}
	nav {
		display: grid;
		gap: 0;
		align-content: start;
	}
	nav a {
		display: inline-flex;
		align-items: center;
		min-height: 40px;
		font-size: var(--text-body);
		color: var(--footer-link);
	}
	footer :global(.btn.big) {
		min-height: 56px;
		padding-inline: 30px;
		font-size: var(--text-lead);
	}
	nav a:hover {
		color: var(--accent);
	}
	.bottom {
		display: flex;
		flex-wrap: wrap;
		justify-content: space-between;
		align-items: center;
		gap: var(--space-2);
		padding-block: var(--space-4);
		border-top: var(--hair) solid var(--line);
		font-size: var(--text-small);
		color: var(--footer-muted);
		position: relative;
		z-index: 1;
	}
	footer .muted {
		color: var(--footer-muted);
	}
	.skip:focus {
		position: fixed;
		z-index: 2000;
		width: auto;
		height: auto;
		padding: var(--space-2);
		background: var(--bg);
	}
	.bottom a {
		display: inline-flex;
		align-items: center;
		min-height: 44px;
	}
	.fh {
		font-size: var(--text-body) !important;
		letter-spacing: 0.02em;
	}
	nav a {
		font-size: var(--text-small) !important;
	}
	.bottom {
		align-items: center;
		line-height: 1.6;
	}
	.bottom > * {
		display: inline-flex;
		align-items: center;
		min-height: 44px;
	}
	/* Keeps the floating chat button off the last links. */
	@media (min-width: 700px) {
		.bottom {
			padding-right: 200px;
		}
	}
	/* Phones & tablets: the tab bar already offers the main destinations, so the footer
	   keeps only the secondary links, two columns, and a shorter call-out. */
	@media (max-width: 1023px) {
		.fexplore {
			display: none;
		}
		.cols {
			grid-template-columns: 1fr 1fr !important;
			padding-block: var(--space-5) !important;
			gap: var(--space-4) !important;
		}
		.cta {
			padding-bottom: var(--space-5) !important;
		}
		.cta-title {
			font-size: clamp(1.6rem, 6vw, 2.2rem) !important;
			margin-bottom: var(--space-3) !important;
		}
		footer {
			margin-top: var(--space-6) !important;
			padding-top: var(--space-6) !important;
		}
		.bottom {
			flex-direction: column;
			align-items: flex-start;
			gap: 0;
		}
		.bottom > * {
			min-height: 32px;
		}
	}
	@media (max-width: 640px) {
		.cta-row {
			display: grid;
			grid-template-columns: 1fr 1fr;
		}
		.cta-row :global(.btn.big) {
			min-height: 48px;
			padding-inline: 12px;
			font-size: var(--text-body);
			justify-content: center;
		}
	}
	@media (min-width: 720px) and (max-width: 1023px) {
		.cols {
			grid-template-columns: 1.4fr 1fr 1fr !important;
		}
		.fbrand {
			grid-column: auto !important;
		}
		.bottom {
			flex-direction: row !important;
			align-items: center !important;
			gap: var(--space-4) !important;
		}
	}
	@media (max-width: 699px) {
		footer {
			margin-top: 0 !important;
		}
		.fbrand p {
			display: none;
		}
		.cols > nav:not(.fexplore) {
			display: grid;
			grid-template-columns: 1fr 1fr;
			column-gap: var(--space-4);
		}
		.cols > nav .fh {
			grid-column: 1 / -1;
		}
		.cols {
			grid-template-columns: 1fr !important;
			padding-block: var(--space-4) !important;
			gap: var(--space-3) !important;
		}
		.cols > div:last-child p {
			margin: 0;
		}
	}
	@media (min-width: 700px) and (max-width: 1023px) {
		.cols {
			grid-template-columns: 1fr 1fr !important;
		}
		.fbrand {
			grid-column: 1 / -1 !important;
		}
	}
	.feedback {
		display: grid;
		justify-items: start;
		gap: var(--space-2);
		margin-top: var(--space-4);
	}
	.feedback .fh {
		margin: 0;
	}
	.feedback img {
		border-radius: 10px;
		background: #ffffff;
	}
	/* A phone cannot scan its own screen: the button is enough there. */
	@media (max-width: 699px) {
		.feedback img {
			display: none;
		}
	}
	.contact-line {
		margin: 0;
		min-height: 44px;
		display: flex;
		align-items: center;
		font-weight: 600;
		color: var(--footer-fg);
	}
</style>
