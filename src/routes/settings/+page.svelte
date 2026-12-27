<script lang="ts">
	// One place for everything a visitor can set or should know: language, privacy, data on this device.
	import Languages from '@lucide/svelte/icons/languages';
	import ShieldCheck from '@lucide/svelte/icons/shield-check';
	import Smartphone from '@lucide/svelte/icons/smartphone';
	import Check from '@lucide/svelte/icons/check';
	import PageHead from '#lib/components/PageHead.svelte';
	import { i18n, setLang, t, tr } from '#lib/i18n.svelte.ts';
	import { site } from '#lib/settings.svelte.ts';
	import { paragraphs } from '#lib/util.ts';
	import type { Lang } from '#lib/types.ts';

	const langs: { code: Lang; name: string }[] = [
		{ code: 'th', name: 'ไทย' },
		{ code: 'zh', name: '中文' },
		{ code: 'en', name: 'English' }
	];
	const w = $derived(
		{
			th: { lang: 'ภาษา', langNote: 'เลือกแล้วทุกหน้าเปลี่ยนตามทันที และจำไว้ในเครื่องนี้', loc: 'ตำแหน่งของคุณ', locNote: 'เว็บขอตำแหน่งเฉพาะตอนที่คุณกดปุ่มใช้ตำแหน่งปัจจุบัน และไม่ส่งไปเก็บที่ระบบ ปิดได้จากการตั้งค่าเว็บไซต์ในเบราว์เซอร์' },
			zh: { lang: '语言', langNote: '选择后所有页面立即切换，并保存在本设备上', loc: '您的位置', locNote: '仅在您点击“使用当前位置”时才会请求位置，且不会保存到系统。可在浏览器的网站设置中关闭。' },
			en: { lang: 'Language', langNote: 'Every page changes at once, and this device remembers your choice', loc: 'Your location', locNote: 'The site asks for your location only when you press “use my location”, and never stores it. You can turn it off in your browser’s site settings.' }
		}[i18n.lang]
	);
</script>

<PageHead title={t('nav.settings')} photo="" />
<div class="wrap section set">
	<section class="lux box">
		<h2><Languages size={24} /> {w.lang}</h2>
		<p>{w.langNote}</p>
		<div class="langs" role="group" aria-label={w.lang}>
			{#each langs as l (l.code)}
				<button class:on={i18n.lang === l.code} aria-pressed={i18n.lang === l.code} lang={l.code} onclick={() => setLang(l.code)}>
					{l.name}{#if i18n.lang === l.code}<Check size={18} />{/if}
				</button>
			{/each}
		</div>
	</section>
	<section class="lux box">
		<h2><Smartphone size={24} /> {w.loc}</h2>
		<p>{w.locNote}</p>
	</section>
	<section class="lux box wide" id="privacy">
		<h2><ShieldCheck size={24} /> {t('about.privacy')}</h2>
		{#each paragraphs(tr(site.value.privacy)) as p, i (i)}<p>{p}</p>{/each}
	</section>
</div>

<style>
	.set {
		display: grid;
		gap: var(--space-4);
	}
	@media (min-width: 900px) {
		.set {
			grid-template-columns: 1fr 1fr;
		}
		.wide {
			grid-column: 1 / -1;
		}
	}
	.box {
		display: grid;
		align-content: start;
		gap: var(--space-3);
		padding: var(--space-5);
		scroll-margin-top: 110px;
	}
	h2 {
		display: flex;
		align-items: center;
		gap: var(--space-3);
		margin: 0;
		font-family: var(--font-head);
		font-size: clamp(1.25rem, 1.8vw, 1.5rem);
		line-height: 1.5;
	}
	h2 :global(svg) {
		flex: none;
		color: var(--gold-300);
	}
	p {
		margin: 0;
	}
	.langs {
		display: grid;
		grid-template-columns: repeat(3, minmax(0, 1fr));
		gap: var(--space-2);
	}
	.langs button {
		display: inline-flex;
		align-items: center;
		justify-content: center;
		gap: 6px;
		min-height: 52px;
		border: 1px solid var(--line-strong);
		border-radius: var(--radius-m, 12px);
		background: transparent;
		color: var(--fg);
		font: inherit;
		font-weight: 600;
		cursor: pointer;
	}
	.langs button.on {
		border-color: var(--accent);
		background: var(--accent-soft);
		color: var(--accent-strong);
	}
</style>
