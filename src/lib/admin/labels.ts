/** Thai names of the question topics (server: rag.Classify). */
export const catName = (k: string) =>
	({ ritual: 'พิธีกรรม/การสักการะ', history: 'ประวัติ/ตำนาน', event: 'กิจกรรม/เทศกาล', travel: 'การเดินทาง', community: 'ร้านค้า/ที่พัก', other: 'อื่นๆ' })[k] ?? k;
