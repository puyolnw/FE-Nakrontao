<script lang="ts">
	import { i18n, tr } from '#lib/i18n.svelte.ts';
	import type { I18n } from '#lib/types.ts';

	let { compact = false }: { compact?: boolean } = $props();

	interface Keeper {
		name: I18n;
		role: I18n;
		photo: string;
	}

	const keepers: Keeper[] = [
		{
			name: {
				th: 'นายสุรเดช บุราณรมย์ (จ้ำโน่)',
				zh: '苏拉德·布兰隆（占诺）',
				en: 'Suradet Buranrom (Cham No)'
			},
			role: {
				th: 'จ้ำ ผู้ดูแลแบบแผนพิธีกรรมและหัวหน้ากลุ่มนางเทียม',
				zh: '占（世袭仪式主持人）兼纳添群组负责人',
				en: 'Cham (hereditary ritual master) & lead of Nang Thiam'
			},
			photo: '/uploads/08579a7b448871307827005f830e9f7c.png'
		},
		{
			name: {
				th: 'นางสวย รามมะมะ',
				zh: '苏艾·拉玛玛女士',
				en: 'Suai Rammama'
			},
			role: {
				th: 'นางเทียมเจ้าพ่อศรีนครเตาและผู้รู้ด้านพิธีกรรม',
				zh: '西那空涛神纳添（女灵媒）及仪式长老',
				en: 'Nang Thiam (ritual medium) of the main shrine'
			},
			photo: '/uploads/5d7c4f7c4622876587ab95de3527e135.png'
		},
		{
			name: {
				th: 'นางทองล้วน โพธิ์เงิน',
				zh: '通銮·波恩女士',
				en: 'Thongluan Pho-ngoen'
			},
			role: {
				th: 'นางเทียมเจ้าพ่อศรีนครเตาและผู้รู้ด้านพิธีกรรม',
				zh: '西那空涛神纳添（女灵媒）及仪式长老',
				en: 'Nang Thiam (ritual medium) of the main shrine'
			},
			photo: '/uploads/301042398997906da5998bc5fe905a71.png'
		}
	];

	const heading = $derived(
		i18n.lang === 'zh'
			? '主要仪式主持人与纳添（女灵媒）'
			: i18n.lang === 'en'
				? 'Key Ritual Keepers of the Main Shrine'
				: 'ผู้ดูแลพิธีกรรมหลักประจำศาลเจ้าพ่อศรีนครเตา'
	);
	const eyebrow = $derived(
		i18n.lang === 'zh' ? '社区传承人' : i18n.lang === 'en' ? 'Community Keepers' : 'จ้ำและนางเทียม'
	);
</script>

<section class="keepers" class:compact>
	<div class="head">
		<p class="eyebrow">{eyebrow}</p>
		<h3>{heading}</h3>
	</div>
	<ul class="grid-k">
		{#each keepers as k (k.photo)}
			<li class="k-card lux">
				<div class="ring">
					<img src={k.photo} alt={tr(k.name)} loading="lazy" decoding="async" />
				</div>
				<div class="info">
					<strong>{tr(k.name)}</strong>
					<p>{tr(k.role)}</p>
				</div>
			</li>
		{/each}
	</ul>
</section>

<style>
	.keepers {
		margin: var(--space-6) 0;
	}
	.keepers.compact {
		margin: var(--space-5) 0;
	}
	.head {
		margin-bottom: var(--space-4);
	}
	.head .eyebrow {
		margin: 0 0 4px;
	}
	.head h3 {
		margin: 0;
		font-family: var(--font-head);
		font-size: clamp(1.15rem, 2.2vw, 1.4rem);
		color: var(--heading-color);
	}
	.grid-k {
		list-style: none;
		margin: 0;
		padding: 0;
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(210px, 1fr));
		gap: var(--space-3);
	}
	.k-card {
		display: flex;
		flex-direction: column;
		align-items: center;
		text-align: center;
		gap: var(--space-3);
		padding: var(--space-4) var(--space-3);
		border-radius: var(--radius-l);
		background: var(--bg-raised);
		border: 1px solid var(--line);
	}
	.ring {
		width: 96px;
		height: 96px;
		border-radius: 50%;
		padding: 3px;
		background: var(--gold-grad);
		box-shadow: 0 6px 18px rgb(0 0 0 / 0.25);
		flex: none;
	}
	.ring img {
		width: 100%;
		height: 100%;
		border-radius: 50%;
		object-fit: cover;
		object-position: top center;
		display: block;
		background: var(--bg-sunken);
	}
	.info strong {
		display: block;
		font-size: var(--text-body);
		color: var(--fg);
		margin-bottom: 4px;
		line-height: 1.4;
	}
	.info p {
		margin: 0;
		font-size: var(--text-small);
		color: var(--fg-muted);
		line-height: 1.5;
	}
</style>
