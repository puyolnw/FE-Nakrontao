// Chinese lunar dates for the calendar page.
// Browsers can format them too, but place some new moons close to midnight on the wrong day (New Year 2027 comes
// out as 7 February), so the months are listed here: New Year's Day, the leap month (0 = none), and one digit per
// month, 1 for 30 days and 0 for 29. Worked out from new-moon times in Beijing.
const YEARS: [string, number, string][] = [
	['2026-02-17', 0, '101001001110'],
	['2027-02-06', 0, '110100100110'],
	['2028-01-26', 5, '1110100100110'],
	['2029-02-13', 0, '110101010011'],
	['2030-02-03', 0, '010110101010'],
	['2031-01-23', 3, '0110101101010'],
	['2032-02-11', 0, '100101101101'],
	['2033-01-31', 11, '0100101011101'],
	['2034-02-19', 0, '010010101101'],
	['2035-02-08', 0, '101001001101'],
	['2036-01-28', 6, '1101001001011'],
	['2037-02-15', 0, '110100100101']
];
const MONTHS = ['正', '二', '三', '四', '五', '六', '七', '八', '九', '十', '冬', '腊'];
const DIGITS = ['十', '一', '二', '三', '四', '五', '六', '七', '八', '九'];

export interface LunarDate {
	month: string; // 二月
	day: string; // 十五
	first: boolean;
	ganzhi: string; // 丁未
	animal: number; // 0 = rat … 11 = pig
}

/** Lunar date of a YYYY-MM-DD day, or null outside the listed years. */
export function chineseLunar(date: string): LunarDate | null {
	const at = Date.parse(date);
	const y = YEARS.findLast(([start]) => Date.parse(start) <= at);
	if (!y) return null;
	const [start, leap, sizes] = y;
	let n = Math.round((at - Date.parse(start)) / 864e5);
	for (let i = 0; i < sizes.length; i++) {
		const size = 29 + Number(sizes[i]);
		if (n >= size) {
			n -= size;
			continue;
		}
		const d = n + 1;
		const month = leap && i >= leap ? i - 1 : i;
		const sign = Number(start.slice(0, 4)) - 4;
		return {
			month: `${leap && i === leap ? '闰' : ''}${MONTHS[month]}月`,
			day: d === 20 ? '二十' : d === 30 ? '三十' : ['初', '十', '廿'][Math.floor((d - 1) / 10) === 0 ? 0 : Math.floor(d / 10)] + DIGITS[d % 10],
			first: d === 1,
			ganzhi: '甲乙丙丁戊己庚辛壬癸'[sign % 10] + '子丑寅卯辰巳午未申酉戌亥'[sign % 12],
			animal: sign % 12
		};
	}
	return null;
}
