<script lang="ts">
	import ArrowUpRight from '@lucide/svelte/icons/arrow-up-right';
	import CalendarDays from '@lucide/svelte/icons/calendar-days';
	import Flame from '@lucide/svelte/icons/flame';
	import BookOpen from '@lucide/svelte/icons/book-open';
	import Info from '@lucide/svelte/icons/info';
	import MapPin from '@lucide/svelte/icons/map-pin';
	import { photos } from '#lib/photos.ts';
	import PageHead from '#lib/components/PageHead.svelte';
	import GuideArt, { type GuideArtKind } from '#lib/components/GuideArt.svelte';
	import { i18n, t, tr } from '#lib/i18n.svelte.ts';
	import { resource } from '#lib/resource.svelte.ts';
	import { paragraphs, safeUrl, langVideo } from '#lib/util.ts';
	import { reveal } from '#lib/motion.ts';
	import LangVideo from '#lib/components/LangVideo.svelte';
	import Status from '#lib/components/Status.svelte';
	import type { Knowledge } from '#lib/types.ts';

	// TOR module 5: preparation, offerings, steps, dress and etiquette — separated cleanly per ceremony.
	const ritual = resource<Knowledge[]>(() => '/api/v1/knowledge?kind=ritual');
	const practice = resource<Knowledge[]>(() => '/api/v1/knowledge?kind=practice');
	const articles = resource<Knowledge[]>(() => '/api/v1/knowledge?kind=article');
	const items = $derived([...(practice.data ?? []), ...(ritual.data ?? [])]);

	let selectedId = $state<number | null>(null);
	const current = $derived(items.find((k) => k.id === selectedId) ?? items[0] ?? null);

	// The ceremony's own video, set by staff in the admin. An article with the same video is its full text.
	const film = $derived(current ? langVideo(current, i18n.lang) : null);
	const fullText = $derived(current?.video_url ? articles.data?.find((a) => a.video_url === current.video_url) : undefined);

	const NUMBERED_RE = /^\d+[.)]\s*/;

	function parseCeremony(body: string) {
		const raw = paragraphs(body)
			.map((s) => s.replace(/^\[[^\]]*\]\s*/, '').replace(/\{\{br\}\}/g, ' ').replace(/\{\{[^{}]*\}\}|\{:(?:center|right)\}/g, '').replace(/\*\*([^*]+)\*\*/g, '$1').trim())
			.filter((line) => line && !/^!\[[^\]]*\]\([^)]+\)$/.test(line) && !/^(?:#{1,3}\s+|---+$)/.test(line));
		const numbered = raw.filter((line) => NUMBERED_RE.test(line)).map((line) => line.replace(NUMBERED_RE, '').trim());
		const notes = raw
			.filter((line) => !NUMBERED_RE.test(line))
			.map((line) => line.replace(/^(!tip\b|>|\-|•|\\)\s*/, '').trim())
			// Notes about the article's picture gallery make no sense here: this page has none.
			.filter((line) => line && !/แกลเลอรี|gallery|图库|相册|画廊/i.test(line));
		return { numbered, notes };
	}

	/** Read from the Thai text, so every language shows the same picture for the same step. */
	function artForStep(text: string): GuideArtKind | null {
		if (/แก้บน|สมหวัง|สัมฤทธิ์/.test(text)) return 'vow';
		if (/แต่งกาย|สุภาพ/.test(text)) return 'dress';
		if (/ดอกไม้|เตรียม/.test(text)) return 'offerings';
		if (/จุดธูป|บูชา/.test(text)) return 'incense';
		if (/อธิษฐาน|สงบ|เสียงดัง/.test(text)) return 'pray';
		return null;
	}

	function tipForStep(art: GuideArtKind): string {
		if (i18n.lang === 'zh') {
			const zh: Record<GuideArtKind, string> = {
				dress: '宜着素雅得体服装，展现对圣地的敬意',
				offerings: '鲜花与三炷香烛可在参拜前备妥',
				incense: '点燃香烛后，静心诵念敬礼词',
				pray: '保持神祠周边安静，轻声诚心祈愿',
				vow: '心愿达成后，诚心依约回来还愿',
				rain: '顺应农时祈求风调雨顺、五谷丰登'
			};
			return zh[art];
		}
		if (i18n.lang === 'en') {
			const en: Record<GuideArtKind, string> = {
				dress: 'Modest, respectful attire helps preserve the calm of the shrine',
				offerings: 'Fresh flowers, three incense sticks, and candles can be prepared beforehand',
				incense: 'Light three sticks calmly and recite your words of respect',
				pray: 'Keep voices soft so all visitors can meditate in peace',
				vow: 'When your wish comes true, return thoughtfully as promised',
				rain: 'A seasonal agrarian blessing for plentiful rain and harvest'
			};
			return en[art];
		}
		const th: Record<GuideArtKind, string> = {
			dress: 'เลือกเครื่องแต่งกายที่มิดชิดเรียบร้อย เพื่อสำรวมกายใจก่อนเข้าเขตศาล',
			offerings: 'จัดเตรียมดอกไม้สด ธูป 3 ดอก และเทียนให้พร้อมก่อนเริ่มสักการะ',
			incense: 'จุดธูปเทียนอย่างระมัดระวัง ตั้งจิตให้มั่นก่อนกล่าวคำบูชา',
			pray: 'อธิษฐานในใจอย่างสำรวม และช่วยกันรักษาความสงบภายในบริเวณศาล',
			vow: 'เมื่อคำอธิษฐานสัมฤทธิ์ผล ให้กลับมาสักการะตามที่ได้กล่าวสัจจะไว้',
			rain: 'พิธีกรรมคู่ชุมชนบ้านเมืองเตา เพื่อความเป็นสิริมงคลก่อนเริ่มต้นฤดูกาลเพาะปลูก'
		};
		return th[art];
	}

	const parsed = $derived(current ? parseCeremony(tr(current.body)) : { numbered: [], notes: [] });
	// The drawings and tips belong to paying respect at the shrine; other ceremonies show their own words only.
	const arts = $derived.by(() => {
		const found = current ? parseCeremony(current.body.th ?? '').numbered.map(artForStep) : [];
		return new Set(found.filter(Boolean)).size >= 4 ? found : [];
	});
</script>

<PageHead section={t('nav.guide')} title={t('guide.title')} lead={t('lead.guide')} photo={photos.guide} />

<div class="wrap page">
	<Status loading={ritual.loading || practice.loading} error={ritual.error || practice.error} code={ritual.error ? ritual.code : practice.code} retry={() => (ritual.reload(), practice.reload())} empty={!items.length} />

	{#if items.length > 1}
		<div class="tab-bar-wrap">
			<div class="tab-bar lux" role="tablist" aria-label={t('nav.guide')}>
				{#each items as item (item.id)}
					{@const active = current?.id === item.id}
					<button
						type="button"
						role="tab"
						aria-selected={active}
						class="ritual-tab"
						class:active
						onclick={() => (selectedId = item.id)}
					>
						{tr(item.title)}
					</button>
				{/each}
			</div>
		</div>
	{/if}

	{#if current}
		<section class="ceremony" role="tabpanel">
			<div class="ceremony-head" use:reveal>
				<h2>{t('guide.title').includes(tr(current.title)) ? t('guide.stepsTitle') : tr(current.title)}</h2>
			</div>

			{#if film?.url}
				<div class="guide-video lux">
					<div class="gv-frame">
						<LangVideo of={current} title={tr(current.title)} poster={safeUrl(fullText?.cover_url ?? '')} />
					</div>
					<div class="gv-copy">
						<h3>{i18n.lang === 'th' ? 'ชมวิดีโอสอนการสักการะ' : i18n.lang === 'zh' ? '观看参拜指南视频' : 'Watch the worship guide'}</h3>
						<p>{i18n.lang === 'th' ? 'บรรยายทีละขั้น ฟังก่อนเดินทางหรือเปิดฟังที่ศาลได้' : i18n.lang === 'zh' ? `逐步讲解，出发前或到达后均可收听${film.translated ? '' : '（泰语旁白）'}` : `Narrated step by step, before your trip or at the shrine${film.translated ? '' : ' (Thai narration)'}`}</p>
						{#if fullText}
							<a class="btn quiet" href="/articles/{fullText.id}"><BookOpen size={16} /> {i18n.lang === 'th' ? 'อ่านบทความฉบับเต็ม' : i18n.lang === 'zh' ? '阅读全文' : 'Read the full article'}</a>
						{/if}
					</div>
				</div>
			{/if}

			{#if parsed.numbered.length > 0}
				<!-- Non-numbered advisory note displayed separately from actual worship steps -->
				{#if parsed.notes.length > 0}
					<div class="advisory lux">
						<Info size={18} />
						<div class="advisory-text">
							{#each parsed.notes as note, idx (idx)}
								<p>{note}</p>
							{/each}
						</div>
					</div>
				{/if}

				<!-- Balanced 3 + 2 illustrated step cards -->
				<ol class="step-cards">
					{#each parsed.numbered as step, i (i)}
						{@const art = arts[i]}
						<li class="step-card lux" use:reveal={{ delay: Math.min(i * 0.04, 0.16) }}>
							<div class="card-media" class:plain={!art}>
								{#if art}<GuideArt kind={art} alt={step} />{/if}
								<span class="step-badge">
									{i18n.lang === 'th' ? `ขั้นตอนที่ ${i + 1}` : i18n.lang === 'zh' ? `第 ${i + 1} 步` : `Step ${i + 1}`}
								</span>
							</div>
							<div class="card-body">
								<h3>{step}</h3>
								{#if art}<p>{tipForStep(art)}</p>{/if}
							</div>
						</li>
					{/each}
				</ol>

				<div class="next-strip lux">
					<div class="next-copy">
						<strong>{i18n.lang === 'th' ? 'พร้อมตั้งจิตอธิษฐานหรือเดินทางไปสักการะแล้วหรือยัง' : i18n.lang === 'zh' ? '准备好在线祈福或前往参拜了吗？' : 'Ready to make a prayer or visit in person?'}</strong>
						<p>{i18n.lang === 'th' ? 'สามารถทดลองขอพรออนไลน์แบบส่วนตัว หรือดูเส้นทางไปยังศาลเจ้าพ่อศรีนครเตาได้ทันที' : i18n.lang === 'zh' ? '您可以体验私密在线祈福，或查看前往神祠的路线' : 'Try a private mindful prayer online or view directions to the shrine.'}</p>
					</div>
					<div class="next-btns">
						<a class="btn accent" href="/wish">
							<Flame size={16} /> {t('nav.wish')}
						</a>
						<a class="btn quiet" href="/places">
							<MapPin size={16} /> {t('nav.places')}
						</a>
					</div>
				</div>
			{:else}
				<!-- Single ceremonial narrative (e.g. Rain-making ceremony) -->
				<div class="feature-card lux">
					<div class="feature-art">
						<GuideArt kind="rain" alt={tr(current.title)} />
					</div>
					<div class="feature-body">
						<span class="season-pill">
							<CalendarDays size={14} />
							{i18n.lang === 'th' ? 'พิธีกรรมประจำฤดูกาล' : i18n.lang === 'zh' ? '季节性传统仪式' : 'Seasonal ritual'}
						</span>
						{#each parsed.notes as para, idx (idx)}
							<p>{para}</p>
						{/each}
						<div class="feature-actions">
							<a class="btn accent" href="/calendar">
								<CalendarDays size={16} /> {t('nav.calendar')} <ArrowUpRight size={16} />
							</a>
							<a class="btn quiet" href="/places">
								<MapPin size={16} /> {t('nav.places')}
							</a>
						</div>
					</div>
				</div>
			{/if}
		</section>
	{/if}
</div>

<style>
	.guide-video {
		display: grid;
		overflow: hidden;
		border-radius: var(--radius-l);
		border: 1px solid var(--line-strong);
		margin-bottom: var(--space-5);
	}
	@media (min-width: 900px) {
		.guide-video {
			grid-template-columns: 1.6fr 1fr;
		}
	}
	.gv-frame {
		aspect-ratio: 16 / 9;
		background: #0d0506;
	}
	.gv-frame :global(video),
	.gv-frame :global(iframe) {
		display: block;
		width: 100%;
		height: 100%;
		border: 0;
	}
	.gv-copy {
		padding: var(--space-5);
		display: grid;
		align-content: center;
		justify-items: start;
		gap: var(--space-3);
	}
	.gv-copy h3,
	.gv-copy p {
		margin: 0;
	}
	.tab-bar-wrap {
		display: flex;
		justify-content: center;
		margin-bottom: var(--space-6);
	}
	.tab-bar {
		display: inline-flex;
		flex-wrap: wrap;
		justify-content: center;
		gap: 6px;
		padding: 6px;
		border-radius: 28px; /* the buttons take several rows on a phone */
	}
	.ritual-tab {
		padding: 10px 20px;
		border: 1.5px solid transparent;
		border-radius: var(--radius-pill);
		background: var(--btn-quiet-bg);
		color: var(--btn-quiet-fg);
		font-family: var(--font-head);
		font-size: clamp(0.92rem, 1.5vw, 1rem);
		font-weight: 600;
		cursor: pointer;
		transition: background-color 180ms ease, color 180ms ease, border-color 180ms ease, transform 150ms ease;
	}
	.ritual-tab:hover {
		background: var(--btn-quiet-hover-bg);
		border-color: var(--btn-quiet-line);
	}
	.ritual-tab.active {
		background: var(--btn-primary-bg);
		color: var(--btn-primary-fg);
		border-color: var(--line-strong);
		font-weight: 700;
		box-shadow: 0 6px 18px -8px rgb(0 0 0 / 0.35);
	}

	.ceremony {
		display: grid;
		gap: var(--space-5);
	}
	.ceremony-head {
		text-align: center;
	}
	.ceremony-head h2 {
		margin: 4px 0 0;
		font-size: clamp(1.6rem, 3vw, 2.3rem);
	}

	.advisory {
		display: flex;
		align-items: flex-start;
		gap: var(--space-3);
		max-width: 780px;
		margin: 0 auto;
		padding: var(--space-3) var(--space-4);
		border-radius: 14px;
		background: var(--bg-raised);
		color: var(--fg-muted);
	}
	.advisory :global(svg) {
		color: var(--accent-strong);
		flex: none;
		margin-top: 3px;
	}
	.advisory-text p {
		margin: 0;
		font-size: var(--text-small);
		line-height: 1.65;
	}

	/* Balanced centered flex layout: 3 on top row + 2 centered on second row on desktop */
	.step-cards {
		list-style: none;
		padding: 0;
		margin: var(--space-2) 0 0;
		display: flex;
		flex-wrap: wrap;
		justify-content: center;
		gap: var(--space-5);
	}
	.step-card {
		flex: 0 1 100%;
		display: flex;
		flex-direction: column;
		border-radius: var(--radius-l);
		overflow: hidden;
		transition: transform 240ms var(--ease-out);
	}
	.step-card:hover {
		transform: translateY(-4px);
	}
	@media (min-width: 640px) {
		.step-card {
			flex: 0 1 calc(50% - var(--space-5) / 2);
		}
	}
	@media (min-width: 1024px) {
		.step-card {
			flex: 0 1 calc(33.333% - var(--space-5) * 2 / 3);
			max-width: 390px;
		}
	}

	.card-media {
		position: relative;
		border-bottom: 1px solid var(--line);
	}
	.card-media.plain {
		min-height: 54px;
	}
	.step-badge {
		position: absolute;
		top: 12px;
		left: 12px;
		padding: 4px 12px;
		border-radius: var(--radius-pill);
		background: var(--glass-solid);
		border: 1px solid var(--line-strong);
		color: var(--accent-strong);
		font-family: var(--font-head);
		font-size: 12px;
		font-weight: 700;
		font-variant-numeric: tabular-nums;
		background: var(--glass-solid);
	}

	.card-body {
		padding: var(--space-4) var(--space-5) var(--space-5);
		display: grid;
		gap: var(--space-2);
	}
	.card-body h3 {
		margin: 0;
		font-family: var(--font-head);
		font-size: clamp(1.1rem, 1.8vw, 1.25rem);
		font-weight: 700;
		line-height: 1.4;
		color: var(--heading-color);
	}
	.card-body p {
		margin: 0;
		font-size: var(--text-small);
		line-height: 1.65;
		color: var(--fg-muted);
	}

	/* Bottom action strip */
	.next-strip {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		justify-content: space-between;
		gap: var(--space-4);
		padding: var(--space-5);
		border-radius: var(--radius-l);
		margin-top: var(--space-3);
	}
	.next-copy {
		display: grid;
		gap: 4px;
	}
	.next-copy strong {
		font-family: var(--font-head);
		font-size: 1.1rem;
		color: var(--heading-color);
	}
	.next-copy p {
		margin: 0;
		font-size: var(--text-small);
		color: var(--fg-muted);
	}
	.next-btns {
		display: flex;
		flex-wrap: wrap;
		gap: var(--space-2);
	}

	/* Feature card for non-numbered seasonal ritual */
	.feature-card {
		display: grid;
		grid-template-columns: 1fr;
		border-radius: var(--radius-l);
		overflow: hidden;
		max-width: 960px;
		margin: var(--space-2) auto 0;
	}
	@media (min-width: 820px) {
		.feature-card {
			grid-template-columns: 1.05fr 1fr;
			align-items: center;
		}
	}
	.feature-art {
		height: 100%;
		border-bottom: 1px solid var(--line);
	}
	@media (min-width: 820px) {
		.feature-art {
			border-bottom: 0;
			border-right: 1px solid var(--line);
		}
	}
	.feature-body {
		padding: var(--space-6);
		display: grid;
		gap: var(--space-4);
	}
	.season-pill {
		justify-self: start;
		display: inline-flex;
		align-items: center;
		gap: 6px;
		padding: 5px 12px;
		border-radius: var(--radius-pill);
		background: var(--accent-soft);
		border: 1px solid var(--line-strong);
		color: var(--accent-strong);
		font-size: 12.5px;
		font-weight: 600;
	}
	.feature-body p {
		margin: 0;
		font-size: var(--text-lead);
		line-height: 1.8;
		color: var(--fg);
	}
	.feature-actions {
		display: flex;
		flex-wrap: wrap;
		gap: var(--space-2);
		padding-top: var(--space-2);
	}
</style>
