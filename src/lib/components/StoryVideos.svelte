<script lang="ts">
	import Play from '@lucide/svelte/icons/play';
	import Film from '@lucide/svelte/icons/film';
	import ArrowUpRight from '@lucide/svelte/icons/arrow-up-right';
	import BookOpen from '@lucide/svelte/icons/book-open';
	import { i18n, tr } from '#lib/i18n.svelte.ts';
	import LangVideo from './LangVideo.svelte';
	import { langVideo } from '#lib/util.ts';
	import type { Knowledge } from '#lib/types.ts';

	let { stories = [] }: { stories?: Knowledge[] } = $props();

	const featured = {
		src: '/uploads/videos/legend_si_nakhon_tao.mp4',
		poster: '/uploads/videos/legend_poster.jpg',
		duration: '1:48',
		badge: { th: 'สารคดีสั้น · บรรยาย', zh: '短纪录片 · 旁白', en: 'Short Documentary' },
		title: { th: 'ตำนานเจ้าพ่อศรีนครเตา', zh: '西那空涛神明传说', en: 'Legend of Chao Pho Si Nakhon Tao' },
		question: { th: 'ท่านคือใคร และทำไมชาวบ้านเมืองเตาจึงเคารพนับถือ', zh: '他是谁，为何村民世代敬仰', en: 'Who he was and why the community honours him' },
		summary: {
			th: 'เล่าเรื่องเซียงสีพาชาวกุยอพยพมาทุ่งกุลา ช่วยตามช้างเผือก ตีดาบโลหะ 9 ชนิดจนเกิดชื่อ “ดงแสนตอ” และ “หนองเตาเหล็ก” จนได้รับแต่งตั้งเป็นหลวงศรีนครเตาผู้ดูแลเมือง',
			zh: '讲述谢西率领古伊族迁徙至古拉平原、协助寻回白象、铸造九金属神剑并被册封为城主的故事。',
			en: 'Follows Xiang Si leading the Kui people to Thung Kula, helping recover the white elephant, forging the nine-metal sword, and becoming Luang Si Nakhon Tao.'
		}
	};

	// Translated editions are set on the article that carries this film.
	const film = $derived(stories.find((k) => k.video_url === featured.src) ?? { video_url: featured.src });
	const pick = $derived(langVideo(film, i18n.lang));
	const poster = $derived(pick.translated && pick.url.startsWith('/uploads/') ? pick.url.replace(/\.\w+$/, '.jpg') : featured.poster);

	let playing = $state(false);
	const eyebrow = $derived(i18n.lang === 'zh' ? '传说影像' : i18n.lang === 'en' ? 'Story Film' : 'วิดีโอแนะนำศาล');
	const heading = $derived(i18n.lang === 'zh' ? '西那空涛神明传说' : i18n.lang === 'en' ? 'Legend of Chao Pho Si Nakhon Tao' : 'ตำนานเจ้าพ่อศรีนครเตา');
	const playLabel = $derived(i18n.lang === 'zh' ? '播放影片' : i18n.lang === 'en' ? 'Watch film' : 'กดเพื่อรับชม');
	const moreLabel = $derived(
		i18n.lang === 'zh'
			? '查看完整故事与影片《消失的神剑》'
			: i18n.lang === 'en'
				? 'Read & watch “The Lost Sword” in Articles'
				: 'ไปชมนิทาน “ดาบที่หายไป” (3:03) ในบทความ'
	);
</script>

<section class="wrap section video-showcase" aria-labelledby="story-video-heading">
	<div class="section-head">
		<div>
			<p class="eyebrow">{eyebrow}</p>
			<h2 id="story-video-heading" class="gold-text">{heading}</h2>
		</div>
	</div>

	<article class="vfeat lux">
		<div class="vframe">
			{#if playing}
				<LangVideo of={film} title={tr(featured.title)} poster={featured.poster} autoplay />
			{:else}
				<button type="button" class="vposter" onclick={() => (playing = true)} aria-label="{playLabel}: {tr(featured.title)}">
					<img
						src={poster}
						alt={tr(featured.title)}
						loading="lazy"
						onerror={(e) => {
							const img = e.currentTarget as HTMLImageElement;
							if (!img.src.endsWith(featured.poster)) img.src = featured.poster;
						}}
					/>
					<span class="vscrim" aria-hidden="true"></span>
					<span class="vplay" aria-hidden="true">
						<Play size={28} fill="currentColor" />
					</span>
					{#if !pick.translated}<span class="vdur">{featured.duration}</span>{/if}
				</button>
			{/if}
		</div>

		<div class="vbody">
			<div class="vmeta">
				<span class="vbadge"><Film size={13} /> {tr(featured.badge)}</span>
				{#if !pick.translated}<span class="vtime">{featured.duration}</span>{/if}
			</div>
			<h3>{tr(featured.title)}</h3>
			<p class="vquestion">{tr(featured.question)}</p>
			<p class="vsum">{tr(featured.summary)}</p>
			<div class="vlinks">
				{#if stories.some((k) => k.id === 28)}
					<a class="btn quiet small" href="/articles/28">
						<BookOpen size={15} /> {moreLabel} <ArrowUpRight size={15} />
					</a>
				{/if}
			</div>
		</div>
	</article>
</section>

<style>
	.video-showcase {
		display: grid;
		gap: var(--space-5);
	}
	.vfeat {
		border-radius: var(--radius-l);
		overflow: hidden;
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		border: 1px solid var(--line-strong);
	}
	@media (min-width: 900px) {
		.vfeat {
			grid-template-columns: 1.35fr 1fr;
		}
	}
	.vframe {
		position: relative;
		aspect-ratio: 16 / 9;
		background: #0d0506;
	}
	.vframe :global(video),
	.vframe :global(iframe),
	.vposter,
	.vposter img {
		width: 100%;
		height: 100%;
		display: block;
		object-fit: cover;
	}
	.vposter {
		position: relative;
		padding: 0;
		border: 0;
		background: transparent;
		cursor: pointer;
	}
	.vscrim {
		position: absolute;
		inset: 0;
		background: linear-gradient(180deg, rgba(0, 0, 0, 0.08) 0%, rgba(15, 5, 6, 0.5) 100%);
		transition: background 200ms ease;
	}
	.vposter:hover .vscrim {
		background: linear-gradient(180deg, rgba(0, 0, 0, 0.04) 0%, rgba(15, 5, 6, 0.3) 100%);
	}
	.vplay {
		position: absolute;
		top: 50%;
		left: 50%;
		transform: translate(-50%, -50%);
		width: 72px;
		height: 72px;
		border-radius: 50%;
		display: grid;
		place-items: center;
		padding-left: 4px;
		background: linear-gradient(135deg, #fde68a, #d4a341 70%, #a7731f);
		color: #2b090c;
		box-shadow: 0 10px 28px rgba(0, 0, 0, 0.55), 0 0 0 4px rgba(253, 230, 138, 0.25);
		transition: transform 200ms ease;
	}
	.vposter:hover .vplay {
		transform: translate(-50%, -50%) scale(1.08);
	}
	.vdur {
		position: absolute;
		right: 12px;
		bottom: 12px;
		background: rgba(18, 6, 7, 0.86);
		color: #fef3c7;
		font: 600 12.5px/1 var(--font-body);
		padding: 5px 9px;
		border-radius: 999px;
		border: 1px solid rgba(253, 230, 138, 0.35);
	}
	.vbody {
		padding: var(--space-5);
		display: flex;
		flex-direction: column;
		justify-content: center;
		gap: 10px;
	}
	.vmeta {
		display: flex;
		justify-content: space-between;
		align-items: center;
		gap: 8px;
	}
	.vbadge {
		display: inline-flex;
		align-items: center;
		gap: 5px;
		font-size: 12px;
		font-weight: 600;
		padding: 4px 10px;
		border-radius: 999px;
		background: var(--accent-soft);
		color: var(--accent-strong);
		border: 1px solid var(--line-strong);
	}
	.vtime {
		font-size: 12.5px;
		color: var(--fg-muted);
		font-variant-numeric: tabular-nums;
	}
	.vbody h3 {
		font-family: var(--font-head);
		font-size: clamp(1.3rem, 2.2vw, 1.6rem);
		margin: 0;
		color: var(--heading-color);
	}
	.vquestion {
		margin: 0;
		font-weight: 600;
		font-size: var(--text-small);
		color: var(--accent);
	}
	.vsum {
		margin: 0;
		font-size: var(--text-small);
		line-height: 1.65;
		color: var(--fg);
	}
	.vlinks {
		margin-top: 6px;
		display: flex;
		flex-wrap: wrap;
		gap: 8px;
	}
	.vlinks .btn {
		white-space: normal;
		text-align: start;
		height: auto;
		max-width: 100%;
	}
</style>
