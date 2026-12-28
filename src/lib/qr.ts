/** A QR code as an image data URL; the default size is over 1,000 px, sharp on a printed sign. Loaded only when needed. */
export async function qrDataUrl(text: string, cell = 32): Promise<string> {
	const { default: qrcode } = await import('qrcode-generator');
	qrcode.stringToBytes = qrcode.stringToBytesFuncs['UTF-8']; // the default keeps one byte per letter and ruins Thai
	const qr = qrcode(0, 'M');
	qr.addData(text, 'Byte');
	qr.make();
	return qr.createDataURL(cell, 4 * cell);
}
