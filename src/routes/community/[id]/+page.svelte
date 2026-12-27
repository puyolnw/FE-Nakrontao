<script lang="ts">
	import { page } from '$app/state';
	import qrcode from 'qrcode-generator';
	import ArrowLeft from '@lucide/svelte/icons/arrow-left';
	import ChevronRight from '@lucide/svelte/icons/chevron-right';
	import Copy from '@lucide/svelte/icons/copy';
	import Footprints from '@lucide/svelte/icons/footprints';
	import MessageCircle from '@lucide/svelte/icons/message-circle';
	import Phone from '@lucide/svelte/icons/phone';
	import QrCode from '@lucide/svelte/icons/qr-code';
	import Share2 from '@lucide/svelte/icons/share-2';
	import Store from '@lucide/svelte/icons/store';
	import Truck from '@lucide/svelte/icons/truck';
	import Clock from '@lucide/svelte/icons/clock';
	import MapPin from '@lucide/svelte/icons/map-pin';
	import Maximize2 from '@lucide/svelte/icons/maximize-2';
	import { i18n, t, tr } from '#lib/i18n.svelte.ts';
	import { resource } from '#lib/resource.svelte.ts';
	import { site } from '#lib/settings.svelte.ts';
	import { directionsUrl, haversineKm, parseRichBlocks, pickLang, safeUrl, share, trackEvent } from '#lib/util.ts';
	import { iconFor, kindLabel, priceText } from '#lib/shop.ts';
	import PageHead from '#lib/components/PageHead.svelte';
	import Status from '#lib/components/Status.svelte';
	import MapView from '#lib/components/MapView.svelte';
	import RichProse from '#lib/components/RichProse.svelte';
	import Lightbox, { type LightboxItem } from '#lib/components/Lightbox.svelte';
	import type { I18n, Pin, Place, Seller, Shop } from '#lib/types.ts';

	const L = (v: I18n) => tr(v);
	const id = $derived(/^\d+$/.test(page.params.id ?? '') ? page.params.id : null);
	const shop = resource<Shop>(() => `/api/v1/shops/${id ?? 0}`);
	const all = resource<Shop[]>(() => '/api/v1/shops');
	const places = resource<Place[]>(() => '/api/v1/places');

	const shrine = $derived((places.data ?? []).find((p) => p.category === 'sacred'));
	const imgs = $derived((shop.data?.images ?? []).map(safeUrl).filter((u): u is string => !!u));
	let shown = $state(0);
	const current = $derived(imgs[Math.min(shown, imgs.length - 1)]);
	let lbIndex = $state<number | null>(null);
	const lbItems = $derived.by<LightboxItem[]>(() => {
		const s = shop.data;
		if (!s) return [];
		const list: LightboxItem[] = imgs.map((url, idx) => ({
			url,
			caption: `${tr(s.name)} (${idx + 1}/${imgs.length})`
		}));
		const seen = new Set(imgs);
		for (const raw of [tr(s.description), tr(s.story)]) {
			for (const b of parseRichBlocks(raw)) {
				if (b.type === 'photo' && !seen.has(b.url)) {
					seen.add(b.url);
					list.push({ url: b.url, caption: b.caption || tr(s.name) });
				}
			}
		}
		return list;
	});
	function openLb(url: string) {
		const idx = lbItems.findIndex((it) => it.url === url);
		if (idx >= 0) lbIndex = idx;
	}
	const stock = (u: string | undefined) => !!u && /images\.unsplash\.com/.test(u);

	/** The first real phone number in free text; empty when it only holds a LINE name or a page name. */
	const phoneIn = (text: string) => /(?:\+66|0)[\d\s().-]{7,14}\d/.exec(text)?.[0].trim() ?? '';
	// Sellers; a row filled only with the older single contact/location fields counts as one seller.
	const sellers = $derived.by((): Seller[] => {
		const s = shop.data;
		if (!s) return [];
		if (s.sellers?.length) return s.sellers.map((v) => ({ ...v, name: pickLang(v.name, i18n.lang) }));
		if (tr(s.contact) || (s.lat !== null && s.lon !== null))
			return [{ name: tr(s.name), village: '', phone: phoneIn(tr(s.contact)), line: '', wechat: '', hours: null, lat: s.lat, lon: s.lon, note: null }];
		return [];
	});
	// Promise contact only when a seller can actually be called or messaged.
	const sellersLabel = $derived(
		sellers.some((v) => v.phone || v.line || v.wechat)
			? L({ th: 'ติดต่อผู้ขาย', zh: '联系卖家', en: 'Contact a seller' })
			: L({ th: 'ดูผู้ขาย', zh: '查看卖家', en: 'See sellers' })
	);
	const km = (sl: Seller) => (shrine && sl.lat !== null && sl.lon !== null ? haversineKm(shrine.lat, shrine.lon, sl.lat, sl.lon) : null);
	const pins = $derived.by((): Pin[] => {
		const out: Pin[] = sellers.filter((sl) => sl.lat !== null && sl.lon !== null).map((sl) => ({ lat: sl.lat!, lon: sl.lon!, label: sl.name, kind: 'other' }));
		if (out.length && shrine) out.unshift({ lat: shrine.lat, lon: shrine.lon, label: tr(shrine.name), kind: 'sacred' });
		return out;
	});
	const others = $derived((all.data ?? []).filter((x) => String(x.id) !== id).slice(0, 3));

	let sellerQuery = $state('');
	let showAllSellers = $state(false);
	const filteredSellers = $derived.by(() => {
		const q = sellerQuery.trim().toLowerCase();
		if (!q) return sellers;
		return sellers.filter((sl) =>
			`${sl.name} ${sl.village ?? ''} ${tr(sl.note)}`.toLowerCase().includes(q)
		);
	});
	const visibleSellers = $derived(
		showAllSellers || sellerQuery.trim() || filteredSellers.length <= 4
			? filteredSellers
			: filteredSellers.slice(0, 4)
	);

	// Anonymous count of contact clicks, shown on the admin dashboard with page views.
	function track(kind: string) {
		fetch('/api/v1/track', {
			method: 'POST',
			headers: { 'Content-Type': 'application/json' },
			body: JSON.stringify({ path: `/community/${id}/contact/${kind}`, lang: i18n.lang }),
			keepalive: true
		}).catch(() => {});
	}
	const tel = (p: string) => p.replace(/[^\d+]/g, '');
	// LINE: a full URL is used as is; "@shop" is an official account, anything else a personal ID.
	const lineUrl = (v: string) =>
		/^https?:\/\//.test(v) ? v : `https://line.me/R/ti/p/${v.startsWith('@') ? '@' + encodeURIComponent(v.slice(1)) : '~' + encodeURIComponent(v)}`;

	let note = $state('');
	async function copyWechat(v: string) {
		track('wechat');
		try {
			await navigator.clipboard.writeText(v);
			note = L({ th: `คัดลอก WeChat ID “${v}” แล้ว`, zh: `已复制微信号“${v}”`, en: `Copied WeChat ID “${v}”` });
		} catch {
			note = `WeChat: ${v}`;
		}
	}
	async function onShare() {
		const r = await share(location.href, tr(shop.data?.name));
		note = r === 'copied' ? t('common.copied') : '';
	}
	let qrOpen = $state(false);
	const qrSrc = $derived.by(() => {
		if (!qrOpen || !id) return '';
		const qr = qrcode(0, 'M');
		qr.addData(location.href);
		qr.make();
		return qr.createDataURL(32, 4);
	});
	const toSellers = () => document.getElementById('sellers')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
</script>

{#if shop.data}
	{@const s = shop.data}
	{@const Icon = iconFor(s)}
	<PageHead section={L(kindLabel[s.kind] ?? kindLabel.shop)} title={tr(s.name)} lead={tr(s.products)} photo={imgs[0] ?? ''}>
		<div class="hero-actions">
			{#if sellers.length}<button class="btn accent" onclick={toSellers}><Store size={18} /> {sellersLabel}</button>{/if}
			<button class="icon-btn" onclick={onShare} aria-label={t('common.share')} title={t('common.share')}><Share2 size={20} /></button>
			<button class="icon-btn" onclick={() => (qrOpen = !qrOpen)} aria-expanded={qrOpen} aria-label="QR" title="QR"><QrCode size={20} /></button>
		</div>
	</PageHead>

	<div class="wrap section detail">
		<p class="back"><a href="/community"><ArrowLeft size={16} /> {t('community.shops')}</a></p>
		{#if note}<p class="toast" role="status">{note}</p>{/if}
		{#if qrSrc}
			<div class="qrbox">
				<img src={qrSrc} alt="QR" width="180" height="180" />
				<p>{L({ th: 'สแกนเพื่อเปิดหน้านี้ · พิมพ์ติดหน้าร้านหรือแผงขายได้', zh: '扫码打开本页，可打印贴在店铺', en: 'Scan to open this page. Print it for a stall or shop.' })}</p>
				<a class="btn quiet small" href={qrSrc} download="qr-community-{id}.gif">{L({ th: 'ดาวน์โหลด', zh: '下载', en: 'Download' })}</a>
			</div>
		{/if}

		<div class="grid2">
			<!-- Photos (left on wide screens) -->
			<div class="left">
				<figure class="main">
					{#if current}
						<button type="button" class="main-zoom" onclick={() => openLb(current)} aria-label="{tr(s.name)}">
							<img src={current} alt={tr(s.name)} />
							<span class="zoom-pill" aria-hidden="true"><Maximize2 size={15} /></span>
						</button>
						{#if stock(current)}<figcaption>{t('photo.illustrative')}</figcaption>{/if}
					{:else}
						<div class="motif" aria-hidden="true"><span class="ring"><Icon size={56} strokeWidth={1.3} /></span></div>
					{/if}
				</figure>
				{#if imgs.length > 1}
					<div class="thumbs" role="group" aria-label={L({ th: 'ภาพทั้งหมด', zh: '全部照片', en: 'All photos' })}>
						{#each imgs as src, i (src)}
							<button class:on={i === shown} onclick={() => (shown = i)} aria-label="{tr(s.name)} {i + 1}"><img {src} alt="" loading="lazy" /></button>
						{/each}
					</div>
				{/if}
			</div>

			<!-- Right: facts, description, how to buy -->
			<div class="right">
				<div class="facts">
					<div>
						<span>{L({ th: 'ราคา', zh: '价格', en: 'Price' })}</span>
						<strong>{priceText(s) || L({ th: 'สอบถามผู้ขาย', zh: '请咨询卖家', en: 'Ask the seller' })}</strong>
					</div>
					<div>
						<span>{L({ th: 'ผู้ขาย', zh: '卖家', en: 'Sellers' })}</span>
						<strong>{sellers.length ? `${sellers.length} ${{ th: 'ราย', zh: '位', en: '' }[i18n.lang]}` : L({ th: 'รอข้อมูล', zh: '待补充', en: 'Coming soon' })}</strong>
					</div>
					<div>
						<span>{L({ th: 'การส่ง', zh: '邮寄', en: 'Shipping' })}</span>
						<strong>{s.ships ? L({ th: 'ส่งไปรษณีย์ได้', zh: '可邮寄', en: 'Ships by post' }) : L({ th: 'ซื้อที่ชุมชน', zh: '在社区购买', en: 'Buy in the village' })}</strong>
					</div>
				</div>

				{#if tr(s.products) || safeUrl(s.link) || tr(s.contact)}
					<ul class="extra">
						{#if tr(s.products)}<li><b>{L({ th: 'สินค้า/บริการ', zh: '产品与服务', en: 'Products' })}</b> {tr(s.products)}</li>{/if}
						{#if tr(s.contact)}<li><b>{L({ th: 'ติดต่อ', zh: '联系', en: 'Contact' })}</b> {tr(s.contact)}</li>{/if}
						{#if safeUrl(s.link)}<li><a href={safeUrl(s.link)} target="_blank" rel="noopener noreferrer nofollow">{L({ th: 'เปิดเว็บหรือเพจของร้าน', zh: '打开店铺网页', en: 'Visit the shop page' })}</a></li>{/if}
					</ul>
				{/if}

				<div class="prod-prose">
					<RichProse text={tr(s.description)} onPhotoClick={openLb} />
				</div>

				{#if tr(s.how_to_buy)}
					<div class="buy-card">
						<h2 class="h buy-h">{L({ th: 'วิธีซื้อ', zh: '购买方式', en: 'How to buy' })}</h2>
						<RichProse text={tr(s.how_to_buy)} onPhotoClick={openLb} />
					</div>
				{/if}
			</div>
		</div>

		{#if tr(s.story)}
			<section class="story">
				<p class="eyebrow">{L({ th: 'เรื่องเล่าจากผู้ผลิต', zh: '匠人的故事', en: 'From the maker' })}</p>
				<RichProse text={tr(s.story)} onPhotoClick={openLb} />
			</section>
		{/if}

		<section class="makers-band" id="sellers">
			<div class="makers-head">
				<div>
					<h2 class="h">{L({ th: 'ผู้ผลิตและจุดจำหน่ายในชุมชน', zh: '社区匠人与购买地点', en: 'Community makers & sellers' })}{#if sellers.length} <small>({sellers.length})</small>{/if}</h2>
					{#if s.ships}<p class="shipnote"><Truck size={16} /> {L({ th: 'สินค้านี้ส่งทางไปรษณีย์ได้ สอบถามค่าส่งกับผู้ขาย', zh: '此商品可邮寄，运费请咨询卖家', en: 'This can be posted. Ask the seller about delivery.' })}</p>{/if}
				</div>
				{#if sellers.length >= 5}
					<label class="seller-search">
						<span class="sr-only">{L({ th: 'ค้นหาผู้ขาย', zh: '搜索卖家', en: 'Filter sellers' })}</span>
						<input
							type="search"
							bind:value={sellerQuery}
							placeholder={L({ th: 'ค้นหาชื่อผู้ผลิต / หมู่บ้าน...', zh: '搜索匠人或村落...', en: 'Filter by maker or village...' })}
						/>
					</label>
				{/if}
			</div>

			{#if sellers.length}
				{#if filteredSellers.length === 0}
					<p class="small muted">{L({ th: 'ไม่พบผู้ผลิตที่ตรงกับคำค้น', zh: '未找到匹配的卖家', en: 'No matching makers found.' })}</p>
				{:else}
					<ul class="sellers">
						{#each visibleSellers as sl, i (i)}
							{@const d = km(sl)}
							<li>
								<div class="who">
									<span class="av" aria-hidden="true">{sl.name.trim().charAt(0)}</span>
									<div>
										<strong>{sl.name}</strong>
										<p class="meta">
											{#if sl.village}<span><MapPin size={14} /> {Number.parseInt(sl.village) ? `${L({ th: 'หมู่', zh: '村组', en: 'Moo' })} ` : ''}{pickLang(sl.village, i18n.lang)}</span>{/if}
											{#if d !== null}<span>{d.toFixed(1)} {t('place.km')} {L({ th: 'จากศาล', zh: '距神祠', en: 'from the shrine' })}</span>{/if}
											{#if tr(sl.hours)}<span><Clock size={14} /> {tr(sl.hours)}</span>{/if}
										</p>
										{#if tr(sl.note)}<p class="snote">{tr(sl.note)}</p>{/if}
									</div>
								</div>
								{#if sl.phone || sl.line || sl.wechat || (sl.lat !== null && sl.lon !== null)}
									<div class="acts">
										{#if sl.phone}<a class="btn accent small" href="tel:{tel(sl.phone)}" onclick={() => track('call')}><Phone size={16} /> {L({ th: 'โทร', zh: '电话', en: 'Call' })}</a>{/if}
										{#if sl.line}<a class="btn quiet small" href={lineUrl(sl.line)} target="_blank" rel="noopener noreferrer nofollow" onclick={() => track('line')}><MessageCircle size={16} /> LINE</a>{/if}
										{#if sl.wechat}<button class="btn quiet small" onclick={() => copyWechat(sl.wechat)}><Copy size={16} /> WeChat</button>{/if}
										{#if sl.lat !== null && sl.lon !== null}<a class="btn quiet small" href={directionsUrl(sl.lat, sl.lon, 'walking')} target="_blank" rel="noopener noreferrer" onclick={() => trackEvent('map_click', sl.name, i18n.lang)}><Footprints size={16} /> {t('place.walk')}</a>{/if}
									</div>
								{/if}
							</li>
						{/each}
					</ul>
					{#if filteredSellers.length > 4 && !sellerQuery.trim()}
						<div class="sellers-more">
							<button type="button" class="btn quiet small" onclick={() => (showAllSellers = !showAllSellers)}>
								{showAllSellers
									? L({ th: 'ย่อรายชื่อผู้ผลิต', zh: '收起卖家列表', en: 'Show fewer makers' })
									: L({ th: `ดูผู้ผลิตทั้งหมด (${filteredSellers.length} ราย)`, zh: `查看全部 ${filteredSellers.length} 位匠人`, en: `Show all ${filteredSellers.length} makers` })}
							</button>
						</div>
					{/if}
				{/if}
			{:else}
				<div class="empty">
					<span class="dot" aria-hidden="true"></span>
					<div>
						<strong>{L({ th: 'กำลังรวบรวมรายชื่อผู้ขายจากชุมชน', zh: '正在向社区收集卖家信息', en: 'We are collecting sellers from the village' })}</strong>
						<p>{L({ th: 'ถ้าคุณผลิตหรือขายสินค้านี้ในบ้านเมืองเตา ลงข้อมูลบนแพลตฟอร์มได้ฟรี', zh: '如果您在孟涛村制作或销售此产品，可免费登记。', en: 'If you make or sell this in Ban Mueang Tao, you can be listed for free.' })}</p>
						{#if site.value.site?.contact}<p class="contact">{pickLang(site.value.site.contact, i18n.lang)}</p>{:else}<a class="btn quiet small" href="/about">{L({ th: 'ติดต่อโครงการ', zh: '联系项目组', en: 'Contact the project' })}</a>{/if}
					</div>
				</div>
			{/if}

			{#if pins.length}
				<div class="mapwrap">
					<h3 class="h map-h">{L({ th: 'แผนที่จุดจำหน่าย', zh: '购买位置地图', en: 'Location map' })}</h3>
					<MapView {pins} height="300px" />
				</div>
			{/if}
		</section>

		{#if others.length}
			<section class="others">
				<div class="section-head"><div><p class="eyebrow">{t('nav.community')}</p><h2>{L({ th: 'ของดีอื่นในชุมชน', zh: '社区其他特产', en: 'More from the village' })}</h2></div></div>
				<ul>
					{#each others as o (o.id)}
						{@const OIcon = iconFor(o)}
						<li>
							<a href="/community/{o.id}">
								<span class="oimg">{#if safeUrl(o.images[0])}<img src={safeUrl(o.images[0])?.replace(/([?&])w=\d+/, '$1w=360')} alt="" loading="lazy" />{:else}<OIcon size={28} />{/if}</span>
								<span><strong>{tr(o.name)}</strong><small>{priceText(o) || L(kindLabel[o.kind] ?? kindLabel.shop)}</small></span>
								<ChevronRight size={18} />
							</a>
						</li>
					{/each}
				</ul>
			</section>
		{/if}
	</div>

	<Lightbox items={lbItems} bind:index={lbIndex} />
{:else}
	<Status loading={shop.loading} error={shop.error} code={shop.code} retry={shop.reload} full />
{/if}

<style>
	.detail {
		padding-bottom: var(--space-8);
	}
	.extra {
		list-style: none;
		margin: var(--space-4) 0;
		padding: 0;
		display: grid;
		gap: var(--space-2);
	}
	.extra a {
		color: var(--accent);
		text-decoration: underline;
	}
	.back a {
		display: inline-flex;
		align-items: center;
		gap: 6px;
		color: var(--fg-muted);
		text-decoration: none;
	}
	.back a:hover {
		color: var(--accent);
	}
	.toast {
		padding: var(--space-2) var(--space-4);
		border-radius: var(--radius-pill);
		background: var(--accent-soft);
		color: var(--fg);
		width: fit-content;
	}
	.qrbox {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: var(--space-4);
		padding: var(--space-4);
		margin-bottom: var(--space-5);
		border-radius: var(--radius-l);
		background: var(--bg-raised);
		box-shadow: inset 0 0 0 1px var(--line-strong);
	}
	.qrbox img {
		background: #fff;
		border-radius: 8px;
	}
	.qrbox p {
		flex: 1 1 220px;
		margin: 0;
		color: var(--fg-muted);
	}
	.grid2 {
		display: grid;
		gap: var(--space-6);
		align-items: start;
	}
	@media (min-width: 960px) {
		.grid2 {
			grid-template-columns: minmax(0, 1.05fr) minmax(0, 1fr);
			gap: var(--space-7);
		}
		.left {
			position: sticky;
			top: 96px;
		}
	}
	.main {
		position: relative;
		margin: 0;
		aspect-ratio: 4 / 3;
		border-radius: var(--radius-l);
		overflow: hidden;
		background: var(--bg-sunken);
		box-shadow: inset 0 0 0 1px var(--line);
	}
	.main-zoom {
		position: relative;
		display: block;
		width: 100%;
		height: 100%;
		padding: 0;
		border: 0;
		background: none;
		cursor: zoom-in;
	}
	.main-zoom img {
		width: 100%;
		height: 100%;
		object-fit: cover;
		transition: transform 520ms var(--ease-out);
	}
	.main-zoom:hover img {
		transform: scale(1.03);
	}
	.zoom-pill {
		position: absolute;
		right: 12px;
		bottom: 12px;
		display: grid;
		place-items: center;
		width: 32px;
		height: 32px;
		border-radius: 99px;
		background: rgb(16 7 7 / 0.72);
		color: #fff6e6;
		border: 1px solid rgb(241 198 106 / 0.45);
	}
	.main figcaption {
		position: absolute;
		left: var(--space-3);
		bottom: var(--space-3);
		padding: 2px 10px;
		border-radius: var(--radius-pill);
		background: var(--glass-solid);
		font-size: var(--text-caption);
		color: var(--fg-muted);
	}
	.motif {
		position: absolute;
		inset: 0;
		display: grid;
		place-items: center;
		background:
			radial-gradient(circle at 50% 50%, rgb(233 190 98 / 0.16), transparent 60%),
			repeating-radial-gradient(circle at 50% 50%, rgb(233 190 98 / 0.07) 0 1px, transparent 1px 24px),
			var(--bg-sunken);
	}
	.ring {
		display: grid;
		place-items: center;
		width: 132px;
		height: 132px;
		border-radius: 50%;
		color: var(--gold-300);
		background: rgb(18 4 6 / 0.55);
		box-shadow: inset 0 0 0 1px var(--line-strong), 0 0 40px rgb(233 190 98 / 0.18);
	}
	.thumbs {
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(84px, 1fr));
		gap: var(--space-2);
		margin-top: var(--space-2);
	}
	.thumbs button {
		all: unset;
		cursor: pointer;
		aspect-ratio: 4 / 3;
		border-radius: 10px;
		overflow: hidden;
		box-shadow: inset 0 0 0 1px var(--line);
		opacity: 0.65;
	}
	.thumbs button.on,
	.thumbs button:hover {
		opacity: 1;
		box-shadow: 0 0 0 2px var(--gold-300);
	}
	.thumbs button:focus-visible {
		outline: 2px solid var(--focus);
		outline-offset: 2px;
	}
	.thumbs img {
		width: 100%;
		height: 100%;
		object-fit: cover;
	}
	.h {
		font-size: var(--text-title);
		margin: var(--space-6) 0 var(--space-3);
	}
	.h small {
		margin-left: 6px;
		color: var(--fg-muted);
		font-weight: 400;
	}
	.facts {
		display: grid;
		grid-template-columns: repeat(3, minmax(0, 1fr));
		gap: var(--space-2);
		margin-bottom: var(--space-5);
	}
	.facts > div {
		display: grid;
		gap: 2px;
		padding: var(--space-3);
		border-radius: 14px;
		background: var(--bg-raised);
		box-shadow: inset 0 0 0 1px var(--line);
		text-align: center;
	}
	.facts span {
		font-size: var(--text-caption);
		color: var(--fg-muted);
	}
	.facts strong {
		font-size: var(--text-small);
		color: var(--gold-300);
	}
	.prod-prose {
		margin: var(--space-3) 0;
	}
	.buy-card {
		margin-top: var(--space-5);
		padding: var(--space-4) var(--space-5);
		border-radius: var(--radius-l);
		background: var(--bg-raised);
		border: 1px solid var(--line);
	}
	.buy-h {
		margin-top: 0;
	}
	.story {
		margin: var(--space-7) 0 var(--space-6);
		padding: var(--space-5) var(--space-6);
		border-radius: var(--radius-l);
		border-left: 3px solid var(--gold-400);
		background: var(--bg-raised);
		box-shadow: inset 0 0 0 1px var(--line);
		color: var(--fg);
	}
	.story .eyebrow {
		margin-bottom: var(--space-2);
	}
	.makers-band {
		margin-top: var(--space-7);
		padding-top: var(--space-5);
		border-top: 1px solid var(--line);
	}
	.makers-head {
		display: flex;
		flex-wrap: wrap;
		align-items: flex-end;
		justify-content: space-between;
		gap: var(--space-3);
		margin-bottom: var(--space-4);
	}
	.makers-head .h {
		margin: 0;
	}
	.seller-search input {
		min-width: 240px;
		padding: 8px 14px;
		border-radius: var(--radius-pill);
		border: 1px solid var(--line-strong);
		background: var(--bg-sunken);
		color: var(--fg);
		font-size: var(--text-small);
	}
	.sr-only {
		position: absolute;
		width: 1px;
		height: 1px;
		overflow: hidden;
		clip: rect(0, 0, 0, 0);
	}
	.sellers {
		list-style: none;
		margin: 0;
		padding: 0;
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(260px, 1fr));
		gap: var(--space-3);
	}
	.sellers > li {
		display: flex;
		flex-direction: column;
		justify-content: space-between;
		gap: var(--space-3);
		padding: var(--space-4);
		border-radius: var(--radius-l);
		background: var(--bg-raised);
		box-shadow: inset 0 0 0 1px var(--line);
	}
	.sellers-more {
		margin-top: var(--space-4);
		display: flex;
		justify-content: center;
	}
	.mapwrap {
		margin-top: var(--space-5);
	}
	.map-h {
		margin: 0 0 var(--space-3);
	}
	.who {
		display: grid;
		grid-template-columns: 48px 1fr;
		gap: var(--space-3);
		align-items: start;
	}
	.av {
		display: grid;
		place-items: center;
		width: 48px;
		height: 48px;
		border-radius: 50%;
		background: var(--gold-grad);
		color: var(--night-950);
		font-weight: 700;
		font-size: 1.25rem;
	}
	.meta {
		display: flex;
		flex-wrap: wrap;
		gap: 4px var(--space-3);
		margin: 4px 0 0;
		font-size: var(--text-small);
		color: var(--fg-muted);
	}
	.meta span {
		display: inline-flex;
		align-items: center;
		gap: 4px;
	}
	.snote {
		margin: 6px 0 0;
		font-size: var(--text-small);
	}
	.acts {
		display: flex;
		flex-wrap: wrap;
		gap: var(--space-2);
	}
	.empty {
		display: grid;
		grid-template-columns: auto 1fr;
		gap: var(--space-3);
		padding: var(--space-5);
		border-radius: var(--radius-l);
		background: radial-gradient(120% 140% at 0% 0%, rgb(200 32 44 / 0.2), transparent 60%), var(--bg-raised);
		box-shadow: inset 0 0 0 1px var(--line-strong);
	}
	.empty p {
		margin: 6px 0 0;
		color: var(--fg-muted);
	}
	.empty .contact {
		color: var(--fg);
	}
	.empty .btn {
		margin-top: var(--space-3);
	}
	.dot {
		margin-top: 8px;
		width: 10px;
		height: 10px;
		border-radius: 50%;
		background: var(--gold-500);
		box-shadow: 0 0 0 5px rgb(212 163 65 / 0.18);
	}
	.shipnote {
		display: flex;
		align-items: center;
		gap: 8px;
		color: var(--fg-muted);
		margin-top: var(--space-4);
	}
	.others {
		margin-top: var(--space-8);
	}
	.others ul {
		list-style: none;
		margin: 0;
		padding: 0;
		display: grid;
		gap: var(--space-3);
	}
	@media (min-width: 760px) {
		.others ul {
			grid-template-columns: repeat(3, minmax(0, 1fr));
		}
	}
	.others a {
		display: grid;
		grid-template-columns: 64px 1fr auto;
		align-items: center;
		gap: var(--space-3);
		padding: var(--space-3);
		border-radius: var(--radius-l);
		background: var(--bg-raised);
		box-shadow: inset 0 0 0 1px var(--line);
		color: inherit;
		text-decoration: none;
	}
	.others a:hover {
		box-shadow: inset 0 0 0 1px var(--line-strong);
	}
	.oimg {
		display: grid;
		place-items: center;
		width: 64px;
		height: 64px;
		border-radius: 12px;
		overflow: hidden;
		background: var(--bg-sunken);
		color: var(--gold-300);
	}
	.oimg img {
		width: 100%;
		height: 100%;
		object-fit: cover;
	}
	.others small {
		display: block;
		color: var(--fg-muted);
	}
	@media (max-width: 759px) {
		.facts {
			grid-template-columns: 1fr 1fr 1fr;
		}
		.facts strong {
			font-size: var(--text-caption);
		}
	}
</style>
