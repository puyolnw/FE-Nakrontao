import { isLight, isPalette, themeVars, type Palette } from './custom-theme.ts';

export type ThemeGroup = 'brief' | 'best' | 'custom';
export type ThemeMode = 'dark' | 'light';

export interface ThemeDef {
	id: string;
	num: number;
	group: ThemeGroup;
	mode: ThemeMode;
	name: string;
	desc: string;
	swatches: [string, string, string];
	themeColor: string;
}

export const THEMES: ThemeDef[] = [
	// 1–6: ตรง Brief ชาวบ้าน — แดง · ทอง · ดำ ("เจ้าพ่อชอบสีแดง")
	{
		id: 'brief-1-night-shrine',
		num: 1,
		group: 'brief',
		mode: 'dark',
		name: 'แดงชาดยามค่ำ (ต้นฉบับ)',
		desc: 'พื้นดำแดงเครื่องเขิน แดงชาด ทองคำเปลว ขลังสงบ',
		swatches: ['#120406', '#c8202c', '#e9be62'],
		themeColor: '#120406'
	},
	{
		id: 'brief-1b-soft-shrine',
		num: 2,
		group: 'brief',
		mode: 'dark',
		name: 'แดงชาดนุ่ม (โทนต้นฉบับละมุน)',
		desc: 'ใกล้เคียงต้นฉบับแต่ลดความสดของสีแดงเป็นแดงก่ำละมุน อ่านสบายตา ขลังสุภาพ',
		swatches: ['#150a0c', '#8a2832', '#e5bd6c'],
		themeColor: '#150a0c'
	},
	{
		id: 'brief-2-imperial-crimson',
		num: 3,
		group: 'brief',
		mode: 'dark',
		name: 'แดงมงคลเจ้าพ่อ',
		desc: 'พื้นแดงมงคลเข้มเด่นเต็มตา ขลิบทองอร่าม ตัดดำเครื่องเขิน',
		swatches: ['#560810', '#d8202c', '#f8dc8c'],
		themeColor: '#4c070e'
	},
	{
		id: 'brief-3-obsidian-vermilion',
		num: 4,
		group: 'brief',
		mode: 'dark',
		name: 'ดำนิลกาฬ ลายรดน้ำ',
		desc: 'ดำสนิทหรูระดับพรีเมียม ตัดแดงชาดสดและทองสุก 24K',
		swatches: ['#0a090b', '#d91e2a', '#f2c354'],
		themeColor: '#0a090b'
	},
	{
		id: 'brief-4-daylight-red-gold',
		num: 5,
		group: 'brief',
		mode: 'light',
		name: 'แดง–ทอง–ดำ สว่างกลางแจ้ง',
		desc: 'พื้นงาช้างอุ่น หมึกดำ แดงชาด–ทอง อ่านชัดกลางแดดที่ศาล',
		swatches: ['#fbf5ec', '#b81422', '#171110'],
		themeColor: '#b81422'
	},
	{
		id: 'brief-5-ember-forge',
		num: 6,
		group: 'brief',
		mode: 'dark',
		name: 'เตาเหล็กแดงเพลิง (หนองเตาเหล็ก)',
		desc: 'ดำถ่านเตาหลอม แดงเพลิง–ทองหลอม สะท้อนตำนานดาบแสนตอ',
		swatches: ['#140908', '#c92a1d', '#f5b84b'],
		themeColor: '#140908'
	},

	// 7–11: โทนธีมสีแนะนำที่ดีที่สุดสำหรับแพลตฟอร์มท่องเที่ยวเชิงศรัทธา
	{
		id: 'best-1-museum-almanac',
		num: 7,
		group: 'best',
		mode: 'light',
		name: 'ปฏิทินศาลเจ้า & พิพิธภัณฑ์',
		desc: 'กระดาษสาอุ่น แดงครั่ง ทองโบราณ เขียวหยก น่าเชื่อถือระดับวิจัย',
		swatches: ['#f5efe4', '#9a241c', '#2f6653'],
		themeColor: '#f5efe4'
	},
	{
		id: 'best-2-siam-ivory',
		num: 8,
		group: 'best',
		mode: 'light',
		name: 'ราชสำนักงาช้าง & ทองคำเปลว',
		desc: 'ขาวงาช้างโปร่งหรู ทองแชมเปญ แต้มแดงทับทิม สไตล์ Luxury Thai',
		swatches: ['#fdfaf4', '#b6862c', '#8e1922'],
		themeColor: '#fdfaf4'
	},
	{
		id: 'best-3-thung-kula',
		num: 9,
		group: 'best',
		mode: 'dark',
		name: 'ทองทุ่งกุลา & ศิลาแลง',
		desc: 'น้ำตาลศิลาแลงเข้ม ดินเผาอีสาน ทองรวงข้าวหอมมะลิ 105',
		swatches: ['#1a110e', '#b8482a', '#eab955'],
		themeColor: '#1a110e'
	},
	{
		id: 'best-4-baisi-jade',
		num: 10,
		group: 'best',
		mode: 'dark',
		name: 'เขียวหยกบายศรี & ทองดาวเรือง',
		desc: 'มรกตใบตองบายศรี ทองพวงมาลัยดาวเรือง แต้มแดงชาด สงบเป็นมงคล',
		swatches: ['#071a16', '#e8bd58', '#c42b33'],
		themeColor: '#071a16'
	},
	{
		id: 'best-5-indigo-silk',
		num: 11,
		group: 'best',
		mode: 'dark',
		name: 'ครามมัดหมี่อีสาน & ทองโบราณ',
		desc: 'ครามไหมมัดหมี่เมืองเตา ทองคำเปลว ทันสมัยสาย Smart Tourism',
		swatches: ['#0b1324', '#e6bc60', '#c2303c'],
		themeColor: '#0b1324'
	}
];

const STORAGE_KEY = 'snt.theme';
const DEFAULT_ID = 'brief-1-night-shrine';

export const CUSTOM_ID = 'custom';
const CUSTOM_KEY = 'snt.theme.custom';

export const themeState = $state<{ current: string; custom: Palette }>({ current: DEFAULT_ID, custom: ['#120406', '#c8202c', '#e9be62'] });

const customTheme = (): ThemeDef => ({
	id: CUSTOM_ID,
	num: 0,
	group: 'custom',
	mode: isLight(themeState.custom[0]) ? 'light' : 'dark',
	name: 'ธีมของฉัน',
	desc: 'สีที่เลือกเอง',
	swatches: [...themeState.custom],
	themeColor: themeState.custom[0]
});

export function activeTheme(): ThemeDef {
	if (themeState.current === CUSTOM_ID) return customTheme();
	return THEMES.find((t) => t.id === themeState.current) ?? THEMES[0];
}

let applied: string[] = []; // inline properties set by the custom theme

function applyTheme(theme: ThemeDef) {
	if (typeof document === 'undefined') return;
	const root = document.documentElement;
	for (const k of applied) root.style.removeProperty(k);
	applied = [];
	if (theme.id === CUSTOM_ID) {
		root.dataset.theme = theme.mode === 'light' ? 'custom-light' : 'custom-dark';
		const vars = themeVars(themeState.custom);
		for (const [k, v] of Object.entries(vars)) root.style.setProperty(k, v);
		applied = Object.keys(vars);
	} else {
		root.dataset.theme = theme.id;
	}
	document.querySelectorAll('meta[name="theme-color"]').forEach((m) => {
		m.setAttribute('content', theme.themeColor);
	});
}

export function setTheme(id: string) {
	const found = THEMES.find((t) => t.id === id) ?? THEMES[0];
	themeState.current = found.id;
	applyTheme(found);
	try {
		localStorage.setItem(STORAGE_KEY, found.id);
	} catch {
		// ignore storage restrictions
	}
}

/** Sets one of the three colours and switches to the custom theme. */
export function setCustomColor(slot: 0 | 1 | 2, color: string) {
	const next = [...themeState.custom] as Palette;
	next[slot] = color.toLowerCase();
	setCustom(next);
}

export function setCustom(colors: Palette) {
	if (!isPalette(colors)) return;
	themeState.custom = colors;
	themeState.current = CUSTOM_ID;
	applyTheme(customTheme());
	try {
		localStorage.setItem(STORAGE_KEY, CUSTOM_ID);
		localStorage.setItem(CUSTOM_KEY, JSON.stringify(colors));
	} catch {
		// ignore storage restrictions
	}
}

export function stepTheme(delta: number) {
	const idx = THEMES.findIndex((t) => t.id === themeState.current);
	const cur = idx >= 0 ? idx : delta > 0 ? -1 : 0; // from the custom theme: first or last
	const next = (cur + delta + THEMES.length) % THEMES.length;
	setTheme(THEMES[next].id);
}

export function initTheme() {
	let id = DEFAULT_ID;
	try {
		const saved = localStorage.getItem(STORAGE_KEY);
		const mine: unknown = JSON.parse(localStorage.getItem(CUSTOM_KEY) ?? 'null');
		if (isPalette(mine)) {
			themeState.custom = mine;
			if (saved === CUSTOM_ID) id = CUSTOM_ID;
		}
		if (saved && THEMES.some((t) => t.id === saved)) {
			id = saved;
		}
	} catch {
		// ignore storage restrictions
	}
	themeState.current = id;
	applyTheme(activeTheme());
}
