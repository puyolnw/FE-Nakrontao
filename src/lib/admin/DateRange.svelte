<script lang="ts">
	// Report period. Reports are asked for only once both dates are whole and real, not on every key press.
	let { from = $bindable(), to = $bindable() }: { from: string; to: string } = $props();
	const FIRST = '2025-01-01';
	const today = new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 10);
	let a = $state(from);
	let b = $state(to);
	const ok = (v: string) => /^\d{4}-\d\d-\d\d$/.test(v) && v >= FIRST && v <= today;
	const problem = $derived(!ok(a) || !ok(b) ? 'เลือกวันระหว่าง 1 ม.ค. 2568 ถึงวันนี้' : a > b ? 'วันเริ่มต้นอยู่หลังวันสิ้นสุด กรุณาเลือกใหม่' : '');
	const thai = (v: string) => new Date(v + 'T00:00').toLocaleDateString('th-TH', { day: 'numeric', month: 'short', year: 'numeric' });
	$effect(() => {
		const [x, y] = [a, b];
		if (problem) return;
		const id = setTimeout(() => ((from = x), (to = y)), 500);
		return () => clearTimeout(id);
	});
</script>

<label class="field">ตั้งแต่<input type="date" bind:value={a} min={FIRST} max={today} /></label>
<label class="field">ถึง<input type="date" bind:value={b} min={FIRST} max={today} /></label>
<span class="note" class:bad={problem} role={problem ? 'alert' : undefined}>{problem ? `${problem} ตอนนี้ยังแสดง ${thai(from)} – ${thai(to)}` : `${thai(a)} – ${thai(b)}`}</span>

<style>
	.note {
		align-self: center;
		font-size: 14px;
		color: #4b5563;
	}
	.bad {
		color: #991b1b;
		font-weight: 600;
	}
</style>
