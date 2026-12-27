// Builds a full theme from three colours: background, main and accent. Text colours are worked out
// from the background so that any combination stays readable (at least 4.5:1).

export type Palette = [bg: string, main: string, accent: string];
type RGB = [number, number, number];

const HEX = /^#[0-9a-f]{6}$/i;
export const isPalette = (v: unknown): v is Palette => Array.isArray(v) && v.length === 3 && v.every((c) => typeof c === 'string' && HEX.test(c));

const rgb = (hex: string): RGB => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)) as RGB;
const hex = (c: RGB) => '#' + c.map((v) => Math.round(v).toString(16).padStart(2, '0')).join('');
/** `amount` of `b` blended into `a`. */
export const mix = (a: string, b: string, amount: number) => {
	const [x, y] = [rgb(a), rgb(b)];
	return hex(x.map((v, i) => v + (y[i] - v) * amount) as RGB);
};
const alpha = (c: string, a: number) => `rgb(${rgb(c).join(' ')} / ${a})`;

function luminance(c: string): number {
	const [r, g, b] = rgb(c).map((v) => {
		const s = v / 255;
		return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
	});
	return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
export function contrast(a: string, b: string): number {
	const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
	return (hi + 0.05) / (lo + 0.05);
}
const INK = '#160d0c';
const PAPER = '#fffaf2';
/** Near-black or near-white, whichever reads better on `on`. */
export const inkOn = (on: string) => (contrast(on, INK) >= contrast(on, PAPER) ? INK : PAPER);
/** `c`, moved towards the readable end just far enough to reach `ratio` on every given background. */
export function readable(c: string, on: string[], ratio = 4.5): string {
	const ok = (x: string) => on.every((b) => contrast(x, b) >= ratio);
	const end = inkOn(on[0]) === INK ? '#000000' : '#ffffff';
	for (let i = 0; i <= 20; i++) {
		const x = mix(c, end, i / 20);
		if (ok(x)) return x;
	}
	return end;
}

export const isLight = (bg: string) => inkOn(bg) === INK;

export function themeVars([pickedBg, main, accent]: Palette): Record<string, string> {
	const light = isLight(pickedBg);
	// Mid tones leave no room for readable text on raised panels, so the background moves off the middle.
	let bg = pickedBg;
	for (let i = 0; i < 20 && contrast(bg, light ? INK : PAPER) < 9; i++) bg = mix(bg, light ? '#ffffff' : '#000000', 0.08);
	const raised = mix(bg, '#ffffff', light ? 0.6 : 0.05);
	const sunken = light ? mix(bg, '#000000', 0.05) : mix(bg, '#ffffff', 0.09);
	const surfaces = [bg, raised, sunken];
	const fg = light ? INK : PAPER;
	const muted = readable(mix(fg, bg, 0.3), surfaces, 4.6);
	const head = readable(light ? main : accent, surfaces);
	const strong = readable(accent, surfaces);
	const deep = mix(light ? main : bg, '#000000', light ? 0.8 : 0.3); // footer, marquee and ritual panels stay dark
	const onDeep = readable(accent, [deep, mix(deep, '#ffffff', 0.08)], 6.5);
	// The button shades away from its own text, so the darkest or lightest corner never loses contrast.
	const btnFg = contrast(main, '#ffffff') >= contrast(main, '#000000') ? '#ffffff' : '#000000';
	const btnEnd = mix(main, btnFg === '#ffffff' ? '#000000' : '#ffffff', 0.12);
	const btn = `linear-gradient(160deg, ${main} 0%, ${btnEnd} 100%)`;
	const gold = `linear-gradient(180deg, ${mix(head, fg, 0.25)} 0%, ${head} 60%, ${head} 100%)`;
	const onPaper = readable(main, ['#fdf8ee', '#ffffff', '#f6ead2']);
	return {
		'color-scheme': light ? 'light' : 'dark',
		'--night-950': deep,
		'--night-900': mix(deep, '#ffffff', 0.05),
		'--night-800': mix(deep, '#ffffff', 0.1),
		'--night-700': mix(deep, '#ffffff', 0.16),
		'--night-600': mix(deep, '#ffffff', 0.24),
		'--lacquer-600': onPaper,
		'--lacquer-500': light ? onPaper : main,
		'--lacquer-300': readable(main, surfaces),
		'--gold-200': mix(strong, fg, 0.35),
		'--gold-300': strong,
		'--gold-400': strong,
		'--gold-500': mix(strong, bg, 0.15),
		'--gold-text': gold,
		'--hero-gold-text': gold,
		'--gold-grad': `linear-gradient(120deg, ${mix(accent, '#ffffff', 0.3)} 0%, ${accent} 50%, ${mix(accent, '#000000', 0.15)} 100%)`,
		'--lacquer-grad': btn,
		'--bg': bg,
		'--bg-raised': raised,
		'--bg-sunken': sunken,
		'--bg-tint': sunken,
		'--card-bg': raised,
		'--fg': fg,
		'--fg-muted': muted,
		'--fg-faint': mix(bg, fg, 0.18),
		'--line': alpha(strong, 0.2),
		'--line-strong': alpha(strong, 0.44),
		'--brand': head,
		'--brand-strong': mix(head, fg, 0.25),
		'--brand-soft': alpha(head, 0.12),
		'--accent': head,
		'--accent-strong': mix(head, fg, 0.2),
		'--accent-soft': alpha(head, 0.14),
		'--date': readable(main, surfaces),
		'--date-soft': alpha(main, 0.16),
		'--focus': head,
		'--btn-bg': main,
		'--btn-fg': btnFg,
		'--btn-bg-hover': btnEnd,
		'--glass': alpha(raised, 0.8),
		'--glass-solid': alpha(raised, 0.96),
		'--glass-line': alpha(strong, 0.3),
		'--shadow-1': `0 2px 14px rgb(0 0 0 / ${light ? 0.08 : 0.35})`,
		'--shadow-2': `0 18px 46px rgb(0 0 0 / ${light ? 0.15 : 0.55})`,
		'--glow': `0 0 32px ${alpha(accent, 0.2)}`,
		'--body-glow-1': alpha(main, light ? 0.08 : 0.24),
		'--body-glow-2': alpha(accent, 0.07),
		'--hero-fallback-bg': `radial-gradient(80% 70% at 50% 40%, ${mix(bg, main, 0.25)}, ${bg})`,
		'--hero-scrim-radial': `radial-gradient(62% 56% at 50% 50%, ${alpha(bg, light ? 0.88 : 0.35)}, ${alpha(bg, 0.78)} 82%)`,
		'--hero-scrim-linear': `linear-gradient(180deg, ${alpha(bg, light ? 0.72 : 0.42)}, ${alpha(bg, light ? 0.76 : 0.24)} 42%, ${alpha(bg, 0.96)})`,
		'--hero-pool': `radial-gradient(closest-side, ${alpha(bg, light ? 0.92 : 0.8)}, ${alpha(bg, light ? 0.55 : 0.38)} 70%, transparent)`,
		'--ph-scrim-radial': `radial-gradient(80% 70% at 50% 66%, ${alpha(bg, 0.92)}, ${alpha(bg, light ? 0.74 : 0.4)} 85%)`,
		'--ph-scrim-linear': `linear-gradient(180deg, ${alpha(bg, light ? 0.72 : 0.5)}, ${alpha(bg, light ? 0.78 : 0.48)} 42%, ${alpha(bg, 0.98)} 93%)`,
		'--ph-fg': fg,
		'--hero-pill-bg': alpha(raised, 0.92),
		'--hero-pill-border': alpha(strong, 0.4),
		'--hero-kicker-fg': head,
		'--hero-tagline-fg': fg,
		'--hero-text-shadow': `0 1px 12px ${alpha(bg, 0.9)}`,
		'--hero-h1-shadow': `drop-shadow(0 2px 12px ${alpha(bg, 0.9)})`,
		'--hero-input-fg': fg,
		'--hero-input-ph': muted,
		'--tile-scrim': `linear-gradient(180deg, ${alpha(deep, 0.2)} 10%, ${alpha(deep, 0.97)} 75%)`,
		'--wish-fg': btnFg,
		'--wish-muted': btnFg,
		'--marquee-bg': deep,
		'--marquee-fg': onDeep,
		'--marquee-star': onDeep,
		'--heading-color': head,
		'--eyebrow-color': strong,
		'--eyebrow-star': strong,
		'--eyebrow-glow': 'none',
		'--ornament-color': strong,
		'--lede-color': fg,
		'--cta-bg': btn,
		'--cta-fg': btnFg,
		'--cta-shadow': `0 10px 24px -8px ${alpha(main, 0.5)}`,
		'--btn-primary-bg': btn,
		'--btn-primary-fg': btnFg,
		'--btn-quiet-bg': alpha(raised, 0.85),
		'--btn-quiet-hover-bg': sunken,
		'--btn-quiet-fg': fg,
		'--btn-quiet-line': alpha(strong, 0.55),
		'--lux-bg': raised,
		'--lux-border': `linear-gradient(160deg, ${alpha(strong, 0.5)}, ${alpha(strong, 0.12)} 45%, ${alpha(strong, 0.3)})`,
		'--input-bg': light ? '#ffffff' : alpha('#000000', 0.22),
		'--input-border': alpha(fg, 0.26),
		'--orb-grad': btn,
		'--orb-fg': btnFg,
		'--tabbar-bg': alpha(raised, 0.97),
		'--ritual-bg': `linear-gradient(180deg, ${mix(deep, '#ffffff', 0.04)}, ${deep})`,
		'--ritual-card-bg': mix(deep, '#ffffff', 0.08),
		'--ritual-card-border': alpha(onDeep, 0.35),
		'--ritual-title': onDeep,
		'--ritual-accent': onDeep,
		'--ritual-text': PAPER,
		'--ritual-muted': '#d9cbbd',
		'--panel-bg': `linear-gradient(180deg, ${mix(deep, '#ffffff', 0.07)}, ${deep})`,
		'--panel-inset': mix(deep, '#ffffff', 0.03),
		'--panel-border': alpha(onDeep, 0.7),
		'--panel-inner-border': alpha(onDeep, 0.38),
		'--panel-fg': PAPER,
		'--panel-muted': '#d9cbbd',
		'--panel-heading': onDeep,
		'--panel-accent': onDeep,
		'--footer-bg': deep,
		'--footer-fg': PAPER,
		'--footer-muted': '#d6c8bb',
		'--footer-link': '#f1e6da',
		'--footer-head': onDeep,
		'--yantra-1': mix(accent, '#ffffff', 0.5),
		'--yantra-2': strong,
		'--yantra-3': accent,
		'--yantra-glow': alpha(accent, 0.3)
	};
}

export const SLOTS: { label: string; hint: string; suggest: [hex: string, name: string][] }[] = [
	{
		label: 'พื้นหลัง',
		hint: 'สีพื้นทั้งหน้า',
		suggest: [
			['#120406', 'ดำแดงเครื่องเขิน'],
			['#0a090b', 'ดำนิล'],
			['#0b1324', 'คราม'],
			['#071a16', 'เขียวมรกต'],
			['#1a110e', 'ศิลาแลง'],
			['#1d1230', 'ม่วงเปลือกมังคุด'],
			['#faf3e8', 'งาช้าง'],
			['#ffffff', 'ขาว'],
			['#eef4f1', 'เขียวหมอก'],
			['#f6eef0', 'กลีบบัว']
		]
	},
	{
		label: 'สีหลัก',
		hint: 'ปุ่มและวันสำคัญ',
		suggest: [
			['#c8202c', 'แดงชาด'],
			['#8a2832', 'แดงครั่ง'],
			['#b8482a', 'ดินเผา'],
			['#d8761a', 'ส้มจีวร'],
			['#b6862c', 'ทองโบราณ'],
			['#2f6653', 'เขียวหยก'],
			['#1f7a8c', 'เขียวน้ำทะเล'],
			['#2959c4', 'น้ำเงิน'],
			['#6b3fa0', 'ม่วง'],
			['#b13a72', 'บานเย็น']
		]
	},
	{
		label: 'สีเน้น',
		hint: 'หัวข้อ เส้นขอบ ลวดลาย',
		suggest: [
			['#e9be62', 'ทองคำเปลว'],
			['#f8dc8c', 'ทองอ่อน'],
			['#c98a18', 'ทองเข้ม'],
			['#f5a35c', 'ส้มเทียน'],
			['#e8606a', 'ชมพูชาด'],
			['#7fc9a6', 'หยกอ่อน'],
			['#8ab8ff', 'ฟ้า'],
			['#c9a7f0', 'ม่วงอ่อน'],
			['#dcdfe4', 'เงิน'],
			['#171110', 'หมึกดำ']
		]
	}
];
