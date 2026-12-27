<script lang="ts">
	// Full-page error: 404, 403, 429, 500, 502–504 and "no connection" (code 0).
	import { page } from '$app/state';
	import { i18n, tr } from '#lib/i18n.svelte.ts';
	import { site } from '#lib/settings.svelte.ts';
	import { usePageTitle } from '#lib/chrome.svelte.ts';
	import { faultOf, faultText, faultTitle } from '#lib/fault.ts';

	let { code, retry }: { code: number; retry?: () => void } = $props();

	usePageTitle(() => faultTitle(code));
	const admin = $derived(page.url.pathname.startsWith('/admin'));
	const fault = $derived(faultOf(code));
	const canRetry = $derived(fault !== 'notfound' && fault !== 'forbidden');
	const words = $derived(
		{
			th: { retry: 'ลองใหม่', home: 'กลับหน้าแรก', back: 'ย้อนกลับ', places: 'สถานที่', calendar: 'ปฏิทินพิธี', articles: 'บทความ' },
			zh: { retry: '重试', home: '返回首页', back: '返回上一页', places: '景点', calendar: '祭典日历', articles: '文章' },
			en: { retry: 'Try again', home: 'Back to home', back: 'Go back', places: 'Places', calendar: 'Ceremonies', articles: 'Articles' }
		}[i18n.lang]
	);
	// False when the address was opened directly: going back would leave the site or show a blank page.
	const canGoBack = (window as { navigation?: { canGoBack: boolean } }).navigation?.canGoBack ?? history.length > 2;
	const again = () => (retry ? retry() : location.reload());
	// A connection that comes back needs no click.
	$effect(() => {
		if (fault !== 'offline') return;
		window.addEventListener('online', again);
		return () => window.removeEventListener('online', again);
	});
</script>

<svelte:head>
	<meta name="robots" content="noindex" />
</svelte:head>

<section class="err-page" class:admin>
	<svg class="art" viewBox="0 0 200 120" aria-hidden="true">
		<path class="smoke" d="M100 58c-10-10 10-18 0-28s8-14 2-24" />
		<path class="smoke two" d="M100 58c9-9-8-17 1-26" />
		<path class="stick" d="M100 100V64" />
		<circle class="ember" cx="100" cy="61" r="3" />
		<path class="bowl" d="M62 92h76l-9 22H71z" />
		<path class="rim" d="M56 92h88" />
	</svg>
	{#if code}<p class="code">{code}</p>{/if}
	<h1>{faultTitle(code)}</h1>
	<p class="text">{faultText(code)}</p>
	<div class="acts">
		{#if canRetry}<button type="button" class="btn accent" onclick={again}>{words.retry}</button>{/if}
		<a class="btn" class:accent={!canRetry} class:quiet={canRetry} href={admin ? '/admin' : '/'}>{words.home}</a>
		{#if !canRetry && canGoBack}<button type="button" class="btn quiet" onclick={() => history.back()}>{words.back}</button>{/if}
	</div>
	{#if fault === 'notfound' && !admin}
		<nav class="more">
			<a href="/places">{words.places}</a><a href="/calendar">{words.calendar}</a><a href="/articles">{words.articles}</a>
		</nav>
	{/if}
</section>

<style>
	.err-page {
		min-height: 78svh;
		display: grid;
		justify-items: center;
		align-content: center;
		gap: var(--space-3);
		padding: 120px var(--space-4) var(--space-7, 64px);
		text-align: center;
	}
	/* An unknown /admin address is drawn without the back-office layout, so its colours are set here. */
	.admin {
		--fg: #111827;
		--fg-muted: #4b5563;
		--accent: #9b1c1c;
		min-height: 60svh;
		padding-top: var(--space-5);
	}
	.art {
		width: min(220px, 60vw);
		fill: none;
		stroke-linecap: round;
		stroke-linejoin: round;
	}
	.smoke {
		stroke: var(--fg-muted);
		stroke-width: 2;
		opacity: 0.55;
		animation: drift 5s ease-in-out infinite;
	}
	.two {
		animation-delay: -2.5s;
	}
	.stick {
		stroke: var(--fg-muted);
		stroke-width: 3;
	}
	.ember {
		fill: var(--accent);
	}
	.bowl {
		fill: var(--accent);
		opacity: 0.85;
	}
	.rim {
		stroke: var(--accent);
		stroke-width: 6;
	}
	.code {
		margin: 0;
		font-weight: 700;
		letter-spacing: 0.2em;
		color: var(--fg-muted);
	}
	h1 {
		margin: 0;
		font-size: clamp(1.9rem, 6vw, 3rem);
	}
	.admin h1 {
		font-family: 'IBM Plex Sans Thai', 'Noto Sans Thai', system-ui, sans-serif;
		color: var(--fg);
		background: none;
		-webkit-text-fill-color: currentColor;
		filter: none;
	}
	.admin .btn {
		border: 1px solid #9b1c1c;
		border-radius: 8px;
		box-shadow: none;
		background: #9b1c1c;
		color: #fff;
	}
	.admin .btn.quiet {
		border-color: #d1d5db;
		background: #fff;
		color: #1f2937;
	}
	.text {
		margin: 0;
		max-width: 44ch;
		color: var(--fg-muted);
	}
	.acts {
		display: flex;
		flex-wrap: wrap;
		justify-content: center;
		gap: var(--space-3);
		margin-top: var(--space-3);
	}
	.more {
		display: flex;
		flex-wrap: wrap;
		justify-content: center;
		gap: var(--space-2) var(--space-5);
		margin-top: var(--space-3);
	}
	.more a {
		min-height: 44px;
		display: inline-flex;
		align-items: center;
	}
	@keyframes drift {
		50% {
			transform: translate(3px, -4px);
			opacity: 0.2;
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.smoke {
			animation: none;
		}
	}
</style>
