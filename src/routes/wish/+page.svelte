<script lang="ts">
	import { onDestroy } from 'svelte';
	import ArrowUpRight from '@lucide/svelte/icons/arrow-up-right';
	import Briefcase from '@lucide/svelte/icons/briefcase';
	import Coins from '@lucide/svelte/icons/coins';
	import Flame from '@lucide/svelte/icons/flame';
	import GraduationCap from '@lucide/svelte/icons/graduation-cap';
	import Heart from '@lucide/svelte/icons/heart';
	import HeartPulse from '@lucide/svelte/icons/heart-pulse';
	import House from '@lucide/svelte/icons/house';
	import Lock from '@lucide/svelte/icons/lock';
	import RotateCcw from '@lucide/svelte/icons/rotate-ccw';
	import Sparkles from '@lucide/svelte/icons/sparkles';
	import { i18n, t, tr } from '#lib/i18n.svelte.ts';
	import { photos } from '#lib/photos.ts';
	import { reveal } from '#lib/motion.ts';
	import PageHead from '#lib/components/PageHead.svelte';
	import type { I18n } from '#lib/types.ts';

	// Private symbolic ritual. Wishes stay exclusively in the visitor's browser (blessings only, never predictions).
	const L = (v: I18n) => tr(v);

	const topics = [
		{ id: 'work', icon: Briefcase, label: { th: 'การงาน', zh: '事业', en: 'Work' } },
		{ id: 'wealth', icon: Coins, label: { th: 'โชคลาภ', zh: '财运', en: 'Fortune' } },
		{ id: 'love', icon: Heart, label: { th: 'ความรัก', zh: '爱情', en: 'Love' } },
		{ id: 'health', icon: HeartPulse, label: { th: 'สุขภาพ', zh: '健康', en: 'Health' } },
		{ id: 'study', icon: GraduationCap, label: { th: 'การเรียน', zh: '学业', en: 'Studies' } },
		{ id: 'family', icon: House, label: { th: 'ครอบครัว', zh: '家庭', en: 'Family' } }
	] as const;

	type TopicId = (typeof topics)[number]['id'];

	const generalBlessing: I18n = {
		th: 'ขอบารมีเจ้าพ่อศรีนครเตาคุ้มครองให้ท่านประสบความสุข ความสงบร่มเย็น แคล้วคลาดปลอดภัย และสมหวังในสิ่งที่ปรารถนาโดยชอบธรรม',
		zh: '愿西那空涛神庇佑您心境澄明、出入平安、顺遂吉祥。',
		en: 'May peace, protection, and quiet good fortune accompany your honest intentions.'
	};

	const topicBlessings: Record<TopicId, I18n> = {
		work: {
			th: 'ขอบารมีเจ้าพ่อศรีนครเตาคุ้มครองให้การงานมั่นคง ราบรื่น ไร้อุปสรรค และพบกัลยาณมิตรอุปถัมภ์',
			zh: '愿西那空涛神庇佑您事业稳固顺利，少遇波折，多得贵人相助',
			en: 'May your work be steady, smooth, and supported by good companions.'
		},
		wealth: {
			th: 'ขอบารมีเจ้าพ่อศรีนครเตาอำนวยพรให้ทรัพย์สินงอกเงย คล่องตัว มีโชคมีลาภโดยสุจริต',
			zh: '愿西那空涛神庇佑您财源广进，生活宽裕安康',
			en: 'May honest livelihood, abundance, and quiet good fortune stay with you.'
		},
		love: {
			th: 'ขอบารมีเจ้าพ่อศรีนครเตาบันดาลความเมตตา ความเข้าใจ และความสัมพันธ์ที่อบอุ่นมั่นคง',
			zh: '愿西那空涛神庇佑您情深意笃，彼此体谅，长久和睦',
			en: 'May warmth, kindness, and lasting understanding bless your relationships.'
		},
		health: {
			th: 'ขอบารมีเจ้าพ่อศรีนครเตาคุ้มครองให้กายใจแข็งแรง ปราศจากโรคภัย และฟื้นฟูสู่ความสมบูรณ์พูนสุข',
			zh: '愿西那空涛神庇佑您身心康泰，远离病痛，精力充沛',
			en: 'May strength, calm recovery, and lasting well-being surround you.'
		},
		study: {
			th: 'ขอบารมีเจ้าพ่อศรีนครเตาเปิดปัญญา สมาธิมั่นคง ความจำแจ่มใส และสำเร็จดังความเพียรที่ตั้งใจ',
			zh: '愿西那空涛神护佑您心静神清，学有所成，不负勤勉',
			en: 'May clear focus, wisdom, and steady diligence reward your studies.'
		},
		family: {
			th: 'ขอบารมีเจ้าพ่อศรีนครเตาคุ้มครองทุกชีวิตในเรือนให้อยู่เย็นเป็นสุข ปรองดอง และปลอดภัยทุกการเดินทาง',
			zh: '愿西那空涛神庇佑全家平安和睦，出行顺遂，岁岁安康',
			en: 'May your household live in peace, harmony, and safety wherever you travel.'
		}
	};

	const sampleTh: Record<TopicId, string> = {
		work: 'ข้าพเจ้าขอกราบสักการะบารมีเจ้าพ่อศรีนครเตา ขอให้การงานก้าวหน้า มั่นคง ราบรื่น และสำเร็จลุล่วงด้วยดี',
		wealth: 'ข้าพเจ้าขอกราบสักการะบารมีเจ้าพ่อศรีนครเตา ขอให้การเงินคล่องตัว ทำมาค้าขึ้น และมีโชคลาภโดยสุจริต',
		love: 'ข้าพเจ้าขอกราบสักการะบารมีเจ้าพ่อศรีนครเตา ขอให้ความรักราบรื่น เข้าใจกัน มั่นคง และอบอุ่นใจ',
		health: 'ข้าพเจ้าขอกราบสักการะบารมีเจ้าพ่อศรีนครเตา ขอให้สุขภาพกายและใจแข็งแรง ปราศจากโรคภัยเบียดเบียน',
		study: 'ข้าพเจ้าขอกราบสักการะบารมีเจ้าพ่อศรีนครเตา ขอให้มีสติปัญญาแจ่มใส สมาธิมั่นคง และสำเร็จตามเป้าหมาย',
		family: 'ข้าพเจ้าขอกราบสักการะบารมีเจ้าพ่อศรีนครเตา ขอให้ครอบครัวอยู่เย็นเป็นสุข ปรองดอง และแคล้วคลาดปลอดภัย'
	};

	const sampleEn: Record<TopicId, string> = {
		work: 'I respectfully bow to Chao Pho Si Nakhon Tao and pray for steady progress and clarity in my work.',
		wealth: 'I respectfully bow to Chao Pho Si Nakhon Tao and pray for honest prosperity and ease.',
		love: 'I respectfully bow to Chao Pho Si Nakhon Tao and pray for kindness and harmony in love.',
		health: 'I respectfully bow to Chao Pho Si Nakhon Tao and pray for health, strength, and peace of mind.',
		study: 'I respectfully bow to Chao Pho Si Nakhon Tao and pray for focus and success in my studies.',
		family: 'I respectfully bow to Chao Pho Si Nakhon Tao and pray for warmth and safety for my family.'
	};

	const sampleZh: Record<TopicId, string> = {
		work: '弟子虔诚礼敬西那空涛神，祈愿工作顺利稳步前进，诸事圆满。',
		wealth: '弟子虔诚礼敬西那空涛神，祈愿财运亨通，正财稳健，衣食丰足。',
		love: '弟子虔诚礼敬西那空涛神，祈愿感情和睦顺遂，彼此珍惜。',
		health: '弟子虔诚礼敬西那空涛神，祈愿身心健康平安，远离病痛。',
		study: '弟子虔诚礼敬西那空涛神，祈愿学业精进，专注清明，心想事成。',
		family: '弟子虔诚礼敬西那空涛神，祈愿阖家安康和睦，出入平安。'
	};

	let topic = $state<TopicId | ''>('');
	let wish = $state('');
	let lit = $state(false);
	let done = $state(false);
	let count = $state(0);
	let timer: ReturnType<typeof setTimeout> | undefined;

	$effect(() => {
		try {
			count = Number(localStorage.getItem('wish_count') ?? 0) || 0;
		} catch {
			count = 0;
		}
	});

	onDestroy(() => {
		if (timer) clearTimeout(timer);
	});

	const chosen = $derived(topics.find((x) => x.id === topic));
	const canLight = $derived(Boolean(topic) || wish.trim().length > 0);

	function fillSample() {
		if (i18n.lang === 'zh') {
			wish = topic ? sampleZh[topic] : '弟子虔诚礼敬西那空涛神，祈愿内心安宁，诸事顺遂平安。';
		} else if (i18n.lang === 'en') {
			wish = topic
				? sampleEn[topic]
				: 'I respectfully bow to Chao Pho Si Nakhon Tao and pray for peace, safety, and quiet good fortune.';
		} else {
			wish = topic
				? sampleTh[topic]
				: 'ข้าพเจ้าขอกราบสักการะบารมีเจ้าพ่อศรีนครเตาด้วยความเคารพ ขอความสงบร่มเย็น แคล้วคลาดปลอดภัย และสมหวังดังตั้งใจ';
		}
	}

	function light() {
		if (lit || !canLight) return;
		lit = true;
		timer = setTimeout(() => {
			done = true;
		}, 1800);
		try {
			localStorage.setItem('wish_count', String(++count));
		} catch {
			/* private mode: counter won't persist */
		}
	}

	function again() {
		if (timer) clearTimeout(timer);
		done = false;
		lit = false;
		topic = '';
		wish = '';
	}
</script>

<PageHead
	n={2}
	section={L({ th: 'ขอพรออนไลน์', zh: '在线祈福', en: 'Online shrine' })}
	title={L({ th: 'ตั้งจิต อธิษฐาน', zh: '静心 · 许愿', en: 'Still your mind, make a wish' })}
	photo={photos.hero}
/>

<div class="wrap page wish-page">
	<!-- Theme-adaptive ceremonial incense urn -->
	<div class="altar" class:lit aria-hidden="true">
		<svg viewBox="0 0 320 148" class="vessel">
			<defs>
				<radialGradient id="altar-aura" cx="50%" cy="46%" r="50%">
					<stop offset="0%" stop-color="var(--accent)" stop-opacity={lit ? 0.34 : 0.14} />
					<stop offset="100%" stop-color="var(--accent)" stop-opacity="0" />
				</radialGradient>
				<radialGradient id="halo-warm">
					<stop offset="0%" stop-color="var(--accent)" stop-opacity="0.65" />
					<stop offset="60%" stop-color="var(--accent)" stop-opacity="0.16" />
					<stop offset="100%" stop-color="var(--accent)" stop-opacity="0" />
				</radialGradient>
			</defs>

			<circle cx="160" cy="72" r="72" fill="url(#altar-aura)" />
			<circle cx="64" cy="112" r="20" fill="url(#halo-warm)" opacity={lit ? 0.95 : 0.4} />
			<circle cx="256" cy="112" r="20" fill="url(#halo-warm)" opacity={lit ? 0.95 : 0.4} />

			<path d="M90 132 C90 78, 118 34, 160 16 C202 34, 230 78, 230 132" stroke="var(--accent)" stroke-width="1.1" stroke-opacity="0.38" fill="none" />
			<path d="M102 132 C102 86, 126 46, 160 28 C194 46, 218 86, 218 132" stroke="var(--accent)" stroke-width="0.8" stroke-opacity="0.22" stroke-dasharray="3 4" fill="none" />

			<g stroke="var(--accent)" fill="none" stroke-linecap="round">
				<path d="M64 110 V134 M54 134 H74" stroke-width="1.6" />
				<path d="M64 96 C60 103, 62 109, 64 110 C66 109, 68 103, 64 96 Z" fill="var(--accent)" fill-opacity="0.45" stroke-width="1.2" />
				<path d="M256 110 V134 M246 134 H266" stroke-width="1.6" />
				<path d="M256 96 C252 103, 254 109, 256 110 C258 109, 260 103, 256 96 Z" fill="var(--accent)" fill-opacity="0.45" stroke-width="1.2" />
			</g>

			{#each [-18, 0, 18] as dx, i (i)}
				<g class="stick" style:--d="{i * 0.2}s">
					<path
						class="smoke-line"
						d="M{160 + dx} 40 C {150 + dx} 26, {170 + dx} 14, {158 + dx} 2 S {166 + dx} -18, {158 + dx} -36"
						fill="none"
					/>
					<line x1={160 + dx * 0.35} y1="96" x2={160 + dx} y2="42" stroke="var(--fg)" stroke-opacity="0.72" stroke-width="2" stroke-linecap="round" />
					<circle class="ember" cx={160 + dx} cy="42" r={lit ? 4.2 : 2.3} fill="var(--accent)" />
				</g>
			{/each}

			<path d="M114 98 H206 C200 118, 184 128, 160 128 C136 128, 120 118, 114 98 Z" fill="var(--bg-sunken)" stroke="var(--accent)" stroke-width="1.7" stroke-linejoin="round" />
			<rect x="108" y="92" width="104" height="8" rx="4" fill="var(--accent)" />
			<path d="M136 128 L128 136 H192 L184 128" fill="var(--bg-raised)" stroke="var(--accent)" stroke-width="1.3" stroke-linejoin="round" />
			<path d="M128 110 Q144 103 160 110 Q176 103 192 110" stroke="var(--accent)" stroke-width="1" stroke-opacity="0.72" fill="none" />
			<circle cx="160" cy="117" r="3.8" stroke="var(--accent)" stroke-width="1" stroke-opacity="0.78" fill="none" />
			<path d="M40 136 H280" stroke="var(--line-strong)" stroke-width="1.2" stroke-linecap="round" />
		</svg>
	</div>

	{#if !done}
		<div class="shrine-card lux" use:reveal={{ y: 14 }}>
			<div class="topic-section">
				<span class="field-label">
					{L({ th: 'เลือกเรื่องที่ขอพร (หรือพิมพ์คำอธิษฐานด้านล่าง)', zh: '选择祈福主题（或直接填写心愿）', en: 'Pick a wish topic (or write below)' })}
				</span>
				<div class="topic-pills" role="group" aria-label={L({ th: 'หมวดหมู่คำอธิษฐาน', zh: '祈福主题', en: 'Wish topics' })}>
					{#each topics as tp (tp.id)}
						{@const Icon = tp.icon}
						{@const active = topic === tp.id}
						<button
							type="button"
							class="topic-pill"
							class:active
							aria-pressed={active}
							disabled={lit}
							onclick={() => (topic = active ? '' : tp.id)}
						>
							<Icon size={16} />
							<span>{L(tp.label)}</span>
						</button>
					{/each}
				</div>
			</div>

			<div class="field-group">
				<div class="label-row">
					<label class="field-label" for="wish">
						{t('wish.label')}
						<span class="opt">({L({ th: 'ไม่บังคับ', zh: '选填', en: 'optional' })})</span>
					</label>
					<div class="label-tools">
						<button type="button" class="sample-btn" disabled={lit} onclick={fillSample}>
							<Sparkles size={13} />
							{L({ th: 'ใส่คำอธิษฐานตัวอย่าง', zh: '填入示例祈愿', en: 'Fill sample wish' })}
						</button>
						<span class="char-count">{wish.length}/300</span>
					</div>
				</div>
				<textarea
					id="wish"
					bind:value={wish}
					maxlength="300"
					rows="3"
					disabled={lit}
					placeholder={L({
						th: 'ตั้งจิตให้สงบ แล้วพิมพ์สิ่งที่ปรารถนาไว้ในใจ…',
						zh: '静心凝神，写下您的祈愿……',
						en: 'Still your mind and write your sincere wish…'
					})}
				></textarea>
			</div>

			{#if lit}
				<div class="lighting-banner" role="status" aria-live="polite">
					<div class="lighting-head">
						<Flame size={18} />
						<span>{L({ th: 'กำลังจุดธูป 3 ดอก… ตั้งจิตให้นิ่งสงบสักครู่', zh: '正在点亮三炷香……请静心片刻', en: 'Lighting three incense sticks… keep your mind still' })}</span>
					</div>
					<div class="lighting-track"><span class="lighting-fill"></span></div>
				</div>
			{:else}
				<button type="button" class="btn accent submit-cta" onclick={light} disabled={!canLight}>
					<Flame size={18} />
					{L({ th: 'จุดธูป 3 ดอก อธิษฐาน', zh: '点燃三炷香祈福', en: 'Light three incense sticks' })}
				</button>
			{/if}

			<p class="privacy-note">
				<Lock size={13} />
				<span>{L({ th: 'คำอธิษฐานเก็บไว้ในเครื่องของคุณเท่านั้น ไม่ถูกส่งเข้าระบบ', zh: '心愿仅保存在当前设备中，绝不上传', en: 'Your wish stays on this device only and is never sent or stored.' })}</span>
			</p>
		</div>
	{:else}
		<div class="shrine-card lux blessing-card" use:reveal={{ y: 14 }}>
			{#if chosen}
				<span class="intent-pill">{L(chosen.label)}</span>
			{/if}
			<h2 class="gold-text bless-title">
				{L({ th: 'ขอให้คำอธิษฐานของท่านสัมฤทธิ์ผล', zh: '愿您所愿皆顺遂圆满', en: 'May your sincere wish be fulfilled' })}
			</h2>
			<p class="blessing-sub">{chosen ? L(topicBlessings[chosen.id]) : L(generalBlessing)}</p>

			{#if wish.trim()}
				<blockquote class="prayer-quote">“{wish.trim()}”</blockquote>
			{/if}

			<p class="device-count">
				{L({ th: 'จุดธูปสักการะไปแล้ว', zh: '本设备已祈福', en: 'Incense offered' })}: {count} {L({ th: 'ครั้งในเครื่องนี้', zh: '次', en: count === 1 ? 'time on this device' : 'times on this device' })}
			</p>

			<div class="action-row">
				<button type="button" class="btn accent" onclick={again}>
					<RotateCcw size={16} />
					{L({ th: 'อธิษฐานอีกครั้ง', zh: '再次祈福', en: 'Wish again' })}
				</button>
				<a class="btn quiet" href="/guide">{t('nav.guide')} <ArrowUpRight size={16} /></a>
				<a class="btn quiet" href="/places">{t('nav.places')}</a>
			</div>
		</div>
	{/if}
</div>

<style>
	.wish-page {
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: var(--space-3);
	}

	/* ---------- Altar Vessel ---------- */
	.altar {
		width: min(290px, 78vw);
		margin-block: 0;
	}
	.vessel {
		display: block;
		width: 100%;
		height: auto;
		overflow: visible;
	}
	.ember {
		transition: r 600ms ease;
	}
	.smoke-line {
		stroke: var(--fg-muted);
		stroke-width: 1.5;
		stroke-linecap: round;
		stroke-dasharray: 90;
		stroke-dashoffset: 40;
		opacity: 0.45;
		transition: opacity 700ms ease, stroke-width 700ms ease;
	}
	.altar.lit .smoke-line {
		opacity: 0.92;
		stroke: var(--accent-strong);
		stroke-width: 2;
		animation: incenseRise 2.2s ease-in-out infinite;
		animation-delay: var(--d);
	}
	@keyframes incenseRise {
		0% {
			stroke-dashoffset: 90;
			opacity: 0.25;
		}
		50% {
			opacity: 0.95;
		}
		100% {
			stroke-dashoffset: -40;
			opacity: 0.3;
		}
	}

	/* ---------- Single Compact Card ---------- */
	.shrine-card {
		width: min(640px, 100%);
		padding: var(--space-5);
		border-radius: var(--radius-l);
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		gap: var(--space-4);
	}
	@media (max-width: 560px) {
		.shrine-card {
			padding: var(--space-4);
		}
	}

	.topic-section {
		display: grid;
		gap: var(--space-2);
	}
	.topic-pills {
		display: flex;
		flex-wrap: wrap;
		gap: 8px;
	}
	.topic-pill {
		display: inline-flex;
		align-items: center;
		gap: 6px;
		padding: 8px 14px;
		border-radius: var(--radius-pill);
		border: 1.5px solid var(--btn-quiet-line);
		background: var(--btn-quiet-bg);
		color: var(--btn-quiet-fg);
		font-family: var(--font-head);
		font-size: 13.5px;
		font-weight: 600;
		cursor: pointer;
		transition: transform 150ms ease, border-color 160ms ease, background-color 160ms ease, color 160ms ease;
	}
	.topic-pill:hover:not(:disabled) {
		transform: translateY(-1px);
		border-color: var(--accent);
		background: var(--btn-quiet-hover-bg);
	}
	.topic-pill.active {
		background: var(--btn-primary-bg);
		color: var(--btn-primary-fg);
		border-color: var(--line-strong);
		font-weight: 700;
		box-shadow: 0 6px 16px -8px rgb(0 0 0 / 0.35);
	}
	.topic-pill:disabled {
		opacity: 0.6;
		cursor: not-allowed;
	}

	.field-group {
		display: grid;
		gap: 8px;
	}
	.label-row {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		justify-content: space-between;
		gap: 8px;
	}
	.field-label {
		font-size: 13.5px;
		font-weight: 600;
		color: var(--fg);
	}
	.opt {
		font-weight: 400;
		color: var(--fg-muted);
	}
	.label-tools {
		display: inline-flex;
		align-items: center;
		gap: 10px;
	}
	.sample-btn {
		display: inline-flex;
		align-items: center;
		gap: 5px;
		padding: 4px 11px;
		border-radius: var(--radius-pill);
		border: 1.5px solid var(--btn-quiet-line);
		background: var(--btn-quiet-bg);
		color: var(--btn-quiet-fg);
		font-size: 12px;
		font-weight: 600;
		cursor: pointer;
		transition: border-color 150ms ease, background-color 150ms ease;
	}
	.sample-btn:hover:not(:disabled) {
		border-color: var(--accent);
		background: var(--btn-quiet-hover-bg);
	}
	.sample-btn:disabled {
		opacity: 0.55;
		cursor: not-allowed;
	}
	.char-count {
		font-size: 12px;
		font-variant-numeric: tabular-nums;
		color: var(--fg-muted);
	}

	.submit-cta {
		width: 100%;
		justify-content: center;
		min-height: 50px;
		font-size: 15.5px;
	}

	.lighting-banner {
		display: grid;
		gap: 10px;
		padding: var(--space-3) var(--space-4);
		border-radius: 14px;
		background: var(--accent-soft);
		border: 1.5px solid var(--accent);
		text-align: center;
	}
	.lighting-head {
		display: inline-flex;
		align-items: center;
		justify-content: center;
		gap: 8px;
		font-family: var(--font-head);
		font-size: 0.98rem;
		font-weight: 700;
		color: var(--accent-strong);
	}
	.lighting-track {
		height: 4px;
		border-radius: 999px;
		background: var(--bg-sunken);
		overflow: hidden;
	}
	.lighting-fill {
		display: block;
		height: 100%;
		width: 0;
		background: var(--btn-primary-bg);
		animation: fillWish 1.75s ease-out forwards;
	}
	@keyframes fillWish {
		to {
			width: 100%;
		}
	}

	.privacy-note {
		margin: -4px 0 0;
		display: flex;
		align-items: center;
		justify-content: center;
		gap: 6px;
		font-size: 12px;
		color: var(--fg-muted);
		text-align: center;
	}
	.privacy-note :global(svg) {
		flex: none;
		color: var(--accent-strong);
	}

	/* ---------- Blessing Card ---------- */
	.blessing-card {
		text-align: center;
	}
	.intent-pill {
		justify-self: center;
		display: inline-flex;
		padding: 3px 12px;
		border-radius: var(--radius-pill);
		background: var(--accent-soft);
		border: 1px solid var(--line-strong);
		color: var(--accent-strong);
		font-size: 12px;
		font-weight: 700;
	}
	.bless-title {
		font-size: clamp(1.5rem, 3.2vw, 2.2rem);
		line-height: 1.5;
		margin: 0;
	}
	.blessing-sub {
		margin: 0 auto;
		max-width: 44ch;
		font-size: var(--text-body);
		line-height: 1.7;
		color: var(--fg);
	}
	.prayer-quote {
		margin: 0;
		padding: var(--space-3) var(--space-4);
		border-radius: 14px;
		background: var(--bg-sunken);
		border-left: 3px solid var(--accent);
		font-family: var(--font-head);
		font-size: 1rem;
		line-height: 1.7;
		color: var(--fg);
		text-align: left;
		overflow-wrap: anywhere;
	}
	.device-count {
		margin: 0;
		font-size: 12.5px;
		font-variant-numeric: tabular-nums;
		color: var(--fg-muted);
	}
	.action-row {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		justify-content: center;
		gap: var(--space-2);
	}
</style>
