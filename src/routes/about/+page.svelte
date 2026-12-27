<script lang="ts">
	import PageHead from '#lib/components/PageHead.svelte';
	import { photos } from '#lib/photos.ts';
	import ShieldCheck from '@lucide/svelte/icons/shield-check';
	import ClipboardList from '@lucide/svelte/icons/clipboard-list';
	import GraduationCap from '@lucide/svelte/icons/graduation-cap';
	import Users from '@lucide/svelte/icons/users';
	import KeeperStrip from '#lib/components/KeeperStrip.svelte';
	import { i18n, t, tr } from '#lib/i18n.svelte.ts';
	import { site } from '#lib/settings.svelte.ts';
	import { SURVEY } from '#lib/features.ts';
	import { paragraphs, safeUrl } from '#lib/util.ts';

	const stats = $derived([
		{ n: '24', label: i18n.lang === 'zh' ? '文化创业者' : i18n.lang === 'en' ? 'Cultural artisans' : 'ผู้ประกอบการวัฒนธรรม' },
		{ n: '19', label: i18n.lang === 'zh' ? '登记民间艺人' : i18n.lang === 'en' ? 'Listed folk artists' : 'ศิลปินพื้นบ้าน (ตามรายชื่อ)' },
		{ n: '20', label: i18n.lang === 'zh' ? '教育机构代表' : i18n.lang === 'en' ? 'Education partners' : 'ตัวแทนสถาบันการศึกษา' },
		{ n: '60', label: i18n.lang === 'zh' ? '青年传承网络' : i18n.lang === 'en' ? 'Youth network' : 'เครือข่ายเยาวชนชุมชน' }
	]);

	// Thai, Chinese, English: spelled as in the place and product pages.
	const ritualNames: [string, string, string][] = [
		['นายสุรเดช บุราณรมย์ (จ้ำโน่)', '苏拉德·布兰隆（占诺）', 'Suradet Buranrom (Cham No)'],
		['นางสวย รามมะมะ', '苏艾·拉玛玛', 'Suai Rammama'],
		['นางทองล้วน โพธิ์เงิน', '通銮·波恩', 'Thongluan Pho-ngoen'],
		['นางสาวแหวน ประทุมทอง', '瓦恩·巴吞通', 'Waen Prathumthong'],
		['นางสว่าง วงค์สมศักดิ์', '萨旺·翁颂萨', 'Sawang Wongsomsak'],
		['นางแต๋ว ไชยสงคราม', '巧·猜颂堪', 'Taew Chaisongkhram'],
		['นางละเอียด ภาบับภา', '拉伊·帕巴帕', 'Laiat Phabappha'],
		['นางอุ่น จันทร์เหลือง', '安·赞良', 'Un Chanlueang'],
		['นางกอง หลักด่าน', '功·乐丹', 'Kong Lakdan'],
		['นางบุญมา บุราณรมย์', '文玛·布兰隆', 'Boonma Buranrom']
	];

	const leaderNames: [string, string, string][] = [
		['นายอุดร แก้วประเสริฐ', '乌隆·胶普拉瑟', 'Udon Kaeoprasoet'],
		['นางพรรณี สิงขรอาจ', '潘妮·辛空阿', 'Phanni Singkhon-at'],
		['นางอรอนงค์ อาษากิจ', '翁阿侬·阿萨吉', 'On-anong Asakit'],
		['นายปัญญา พงษ์หนองพอก', '班雅·蓬农坡', 'Panya Phongnongphok'],
		['นายเข็มชาติ ประทุมทอง', '肯查·巴吞通', 'Khemchat Prathumthong'],
		['นายสุขี ศิริ', '素奇·西里', 'Sukhi Siri'],
		['นางจีระนัน์ แก้วประเสริฐ', '吉拉南·胶普拉瑟', 'Chiranan Kaeoprasoet'],
		['นายมงคล แก้วประเสริฐ', '蒙坤·胶普拉瑟', 'Mongkhon Kaeoprasoet']
	];
	const said = (n: [string, string, string]) => n[i18n.lang === 'zh' ? 1 : i18n.lang === 'en' ? 2 : 0];
</script>

<PageHead section={t('nav.about')} title={t('about.title')} lead={tr(site.value.site?.tagline)} photo="" />
<div class="wrap section about">
	<section class="lux box">
		<h2 class="bh"><GraduationCap size={24} /> {t('about.research')}</h2>
		<p>{t('footer.research')}</p>
		<a class="btn quiet" href="/articles">{t('nav.history')}</a>
	</section>

	<section class="lux box" id="privacy">
		<h2 class="bh"><ShieldCheck size={24} /> {t('about.privacy')}</h2>
		{#each paragraphs(tr(site.value.privacy)) as p, i (i)}<p>{p}</p>{/each}
		<a class="btn quiet" href="/ask">{t('nav.ask')}</a>
	</section>

	{#if SURVEY}
	<section class="lux box">
	<h2 class="bh"><ClipboardList size={24} /> {t('about.survey')}</h2>
	<p>{t('about.surveyText')}</p>
	<p>
		<a class="btn quiet" href="/survey">{t('about.survey')}</a>
		{#if SURVEY && safeUrl(site.value.site?.survey_url)}
			<a class="btn quiet" href={safeUrl(site.value.site?.survey_url)} target="_blank" rel="noopener noreferrer">↗</a>
		{/if}
	</p>
	</section>
	{/if}
</div>

<section class="wrap section network">
	<div class="section-head">
		<div>
			<p class="eyebrow">{i18n.lang === 'zh' ? '社区网络' : i18n.lang === 'en' ? 'Community Network' : 'เครือข่ายชุมชนบ้านเมืองเตา'}</p>
			<h2>
				<Users size={24} class="inline-ic" />
				{i18n.lang === 'zh' ? '社区文化守护者与合作网络' : i18n.lang === 'en' ? 'Knowledge Keepers & Community Network' : 'ผู้รู้และเครือข่ายความร่วมมือชุมชน'}
			</h2>
		</div>
	</div>

	<div class="stat-row">
		{#each stats as st (st.label)}
			<div class="stat-card lux">
				<strong>{st.n}</strong>
				<span>{st.label}</span>
			</div>
		{/each}
	</div>

	<KeeperStrip />

	<div class="roster-grid">
		<div class="lux roster-card">
			<h3>{i18n.lang === 'zh' ? '占与纳添（10 位）' : i18n.lang === 'en' ? 'Cham & Nang Thiam Keepers (10)' : 'จ้ำและนางเทียมประจำ 9 ศาล (10 ท่าน)'}</h3>
			<ul class="names">
				{#each ritualNames as name (name[0])}<li>{said(name)}</li>{/each}
			</ul>
		</div>
		<div class="lux roster-card">
			<h3>{i18n.lang === 'zh' ? '村社负责人与寺院代表' : i18n.lang === 'en' ? 'Village Leaders & Temple Representative' : 'ผู้นำชุมชนและตัวแทนวัด (9 ท่าน)'}</h3>
			<p class="temple"><strong>{i18n.lang === 'zh' ? '寺院代表：' : i18n.lang === 'en' ? 'Temple: ' : 'ตัวแทนวัด/ศาสนา: '}</strong>{i18n.lang === 'zh' ? '帕库·科西吉扎努吉法师，格西里坦寺住持' : i18n.lang === 'en' ? 'Phra Khru Khositkitchanukit, abbot of Wat Ket Siritham' : 'พระครูโฆสิตกิจจานุกิจ เจ้าอาวาสวัดเกตุศิริธรรม'}</p>
			<ul class="names">
				{#each leaderNames as name (name[0])}<li>{said(name)}</li>{/each}
			</ul>
		</div>
	</div>

	<p class="small muted pdpa-note">
		{i18n.lang === 'zh'
			? '注：为保护个人隐私（PDPA），青年网络（60 人）及教育机构代表（20 人）仅展示汇总统计人数。'
			: i18n.lang === 'en'
				? 'Note: To respect personal data privacy (PDPA), youth network (60) and education representatives (20) are presented as aggregate counts.'
				: 'หมายเหตุ: เพื่อคุ้มครองข้อมูลส่วนบุคคล (PDPA) เครือข่ายเยาวชน (60 คน) และตัวแทนสถาบันการศึกษา (20 ท่าน) แสดงเฉพาะตัวเลขรวม'}
	</p>
</section>

<style>
	.about {
		display: grid;
		gap: var(--space-4);
	}
	@media (min-width: 900px) {
		.about {
			grid-template-columns: repeat(3, 1fr);
			align-items: stretch;
		}
	}
	.box {
		display: flex;
		flex-direction: column;
		align-items: flex-start;
		gap: var(--space-2);
		padding: var(--space-5);
		scroll-margin-top: 110px;
	}
	.bh {
		display: flex;
		align-items: center;
		gap: var(--space-3);
		font-family: var(--font-head);
		font-size: var(--text-h4);
		line-height: 1.5;
	}
	.bh :global(svg) {
		color: var(--gold-300);
		flex: none;
	}
	h2 {
		margin-top: var(--space-7);
	}
	.box .bh {
		margin: 0 0 var(--space-1);
	}
	.box p {
		margin: 0;
	}
	.box :global(.btn) {
		margin-top: auto;
	}
	.box > p:last-of-type:not(:has(:global(.btn))) {
		margin-bottom: var(--space-3);
	}
	.box > p:has(:global(.btn)) {
		margin-bottom: 0;
	}
	.box > p:has(:global(.btn)) {
		margin-top: auto;
	}
	@media (min-width: 700px) and (max-width: 1099px) {
		.about {
			grid-template-columns: 1fr;
		}
	}
	@media (min-width: 900px) {
		.about {
			grid-template-columns: repeat(auto-fit, minmax(320px, 1fr)) !important;
			align-items: stretch;
		}
	}
	.box :global(.btn) {
		max-width: 100%;
		white-space: normal;
	}
	.bh {
		min-width: 0;
		overflow-wrap: anywhere;
		font-size: clamp(1.25rem, 1.8vw, 1.5rem) !important;
	}
	@media (min-width: 700px) and (max-width: 899px) {
		.about {
			grid-template-columns: 1fr !important;
			max-width: 640px;
			margin-inline: auto;
		}
	}

	.network {
		padding-top: 0;
	}
	.network :global(.inline-ic) {
		display: inline-block;
		vertical-align: -4px;
		margin-right: 6px;
		color: var(--gold-300);
	}
	.stat-row {
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(150px, 1fr));
		gap: var(--space-3);
		margin: var(--space-4) 0 var(--space-5);
	}
	.stat-card {
		padding: var(--space-4);
		border-radius: var(--radius-l);
		text-align: center;
		display: grid;
		gap: 4px;
	}
	.stat-card strong {
		font-family: var(--font-display);
		font-size: clamp(1.8rem, 3.2vw, 2.35rem);
		color: var(--accent-strong);
		line-height: 1.1;
	}
	.stat-card span {
		font-size: var(--text-small);
		color: var(--fg-muted);
	}
	.roster-grid {
		display: grid;
		gap: var(--space-4);
		margin-top: var(--space-5);
	}
	@media (min-width: 820px) {
		.roster-grid {
			grid-template-columns: repeat(2, minmax(0, 1fr));
		}
	}
	.roster-card {
		padding: var(--space-5);
		border-radius: var(--radius-l);
	}
	.roster-card h3 {
		margin: 0 0 var(--space-3);
		font-family: var(--font-head);
		font-size: var(--text-h4);
		color: var(--heading-color);
	}
	.temple {
		margin: 0 0 var(--space-3);
		padding: var(--space-2) var(--space-3);
		border-radius: 10px;
		background: var(--bg-sunken);
		border: 1px solid var(--line);
		font-size: var(--text-small);
	}
	.names {
		list-style: none;
		margin: 0;
		padding: 0;
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(190px, 1fr));
		gap: 6px var(--space-3);
		font-size: var(--text-small);
		color: var(--fg);
	}
	.names li::before {
		content: '·';
		color: var(--gold-400);
		margin-right: 6px;
		font-weight: 700;
	}
	.pdpa-note {
		margin-top: var(--space-4);
	}
</style>
