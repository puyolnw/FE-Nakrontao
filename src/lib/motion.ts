// Motion system: GSAP ScrollTrigger on native scrolling, plus Svelte actions
// for the reveal / parallax / text effects used across the site.
// Every effect is skipped when the visitor asks for reduced motion.
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

export const reduced = () => typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches;

// Trigger positions are measured once; content that loads later (API data, images) moves them.
// Re-measure whenever the page height changes so sections reveal when they are actually on screen.
let heightWatch: ResizeObserver | null = null;
function watchHeight() {
	if (heightWatch) return;
	let t: ReturnType<typeof setTimeout>;
	let last = 0;
	heightWatch = new ResizeObserver(() => {
		const h = document.body.scrollHeight;
		if (Math.abs(h - last) < 2) return;
		last = h;
		clearTimeout(t);
		t = setTimeout(() => ScrollTrigger.refresh(), 120);
	});
	heightWatch.observe(document.body);
	addEventListener('load', () => ScrollTrigger.refresh(), { once: true });
}

/** Keeps scroll-linked animations measured against the live page. Scrolling itself stays native. */
export function startSmoothScroll() {
	watchHeight();
	return () => {};
}

let stopSettling: (() => void) | null = null;

/**
 * Holds the page at a scroll position while its data, pictures and trigger measurements settle.
 * `target` returns null while the position cannot be reached yet. Any scroll by the visitor ends it.
 */
export function settleScroll(target: () => number | null, ms = 800) {
	stopSettling?.();
	const patience = performance.now() + 10000;
	let end = 0; // counted from the first moment the position can be reached
	const inputs = ['wheel', 'touchstart', 'pointerdown', 'keydown'] as const;
	let frame = 0;
	const stop = () => {
		cancelAnimationFrame(frame);
		inputs.forEach((n) => removeEventListener(n, stop, true));
		if (stopSettling === stop) stopSettling = null;
	};
	const step = () => {
		const y = target();
		if (y !== null && !end) end = performance.now() + ms;
		if (y !== null && Math.abs(scrollY - y) > 1) window.scrollTo({ top: y, behavior: 'instant' });
		if (performance.now() < (end || patience)) frame = requestAnimationFrame(step);
		else stop();
	};
	inputs.forEach((n) => addEventListener(n, stop, { capture: true, passive: true }));
	stopSettling = stop;
	step();
}

export const scrollTop = () => settleScroll(() => 0);

/** Goes back to where the visitor was, once the page is long enough again. */
export const scrollBack = (y: number) => settleScroll(() => (document.documentElement.scrollHeight - innerHeight >= y - 1 ? y : null), 1000);

/** Keeps a #section in place while the content above it loads. */
export function scrollToHash(hash: string) {
	settleScroll(() => {
		const el = document.getElementById(decodeURIComponent(hash.slice(1)));
		if (!el) return null;
		const y = el.getBoundingClientRect().top + scrollY - (parseFloat(getComputedStyle(el).scrollMarginTop) || 0);
		return Math.max(0, Math.min(y, document.documentElement.scrollHeight - innerHeight));
	}, 2500);
}

export function refreshTriggers() {
	requestAnimationFrame(() => ScrollTrigger.refresh());
}

/**
 * Play `start` once when `el` actually enters the viewport. IntersectionObserver is evaluated by the
 * browser against live layout, so late-loading content, breakpoints and pinned sections can never
 * leave an element waiting off-cue the way pre-measured ScrollTrigger positions can.
 */
function whenVisible(el: Element, start: () => void) {
	const io = new IntersectionObserver(
		(entries) => {
			if (entries.some((e) => e.isIntersecting)) {
				io.disconnect();
				start();
			}
		},
		{ rootMargin: '0px 0px -4% 0px' }
	);
	io.observe(el);
	return () => io.disconnect();
}

/** Headline settles in. Text is never split or hidden for long, so it can be read at once. */
export function splitReveal(el: HTMLElement, opts: { delay?: number; scroll?: boolean } = {}) {
	return reveal(el, { y: 16, delay: opts.delay });
}

/** Kept for call sites: long statements stay fully legible, so this only does a gentle reveal. */
export function scrubText(el: HTMLElement) {
	return reveal(el, { y: 12 });
}

/** Short fade + lift when the element (or each of its children) enters view. */
export function reveal(el: HTMLElement, opts: { children?: boolean; y?: number; delay?: number } = {}) {
	if (reduced()) return {};
	// Anything already on screen at load is simply shown: the first view must never be empty.
	if (el.getBoundingClientRect().top < innerHeight * 0.9) return {};
	const targets = opts.children ? Array.from(el.children) : [el];
	// Nothing is moved beforehand: if the animation never runs, every element is already in its place.
	const stop = whenVisible(el, () =>
		targets.forEach((x, i) =>
			x.animate([{ transform: `translateY(${opts.y ?? 14}px)` }, { transform: 'none' }], {
				duration: 400,
				easing: 'cubic-bezier(0.22, 1, 0.36, 1)',
				fill: 'backwards',
				delay: Math.min(opts.delay ?? 0, 0.15) * 1000 + i * 40
			})
		)
	);
	return { destroy: stop };
}

/** Image wipes in from a clipped inset. */
export function clipReveal(el: HTMLElement) {
	if (reduced()) return {};
	const tween = gsap.fromTo(
		el,
		{ clipPath: 'inset(18% 18% 18% 18% round 32px)' },
		{ clipPath: 'inset(0% 0% 0% 0% round 24px)', ease: 'power2.out', scrollTrigger: { trigger: el, start: 'top 90%', end: 'top 35%', scrub: true } }
	);
	return { destroy: () => tween.scrollTrigger?.kill() };
}

/** Moves the element at a different speed from the page while scrolling. */
export function parallax(el: HTMLElement, speed = 0.2) {
	if (reduced()) return {};
	const tween = gsap.to(el, {
		yPercent: speed * 100,
		ease: 'none',
		scrollTrigger: { trigger: el.parentElement ?? el, start: 'top top', end: 'bottom top', scrub: true }
	});
	return { destroy: () => tween.scrollTrigger?.kill() };
}

/** Pins a section and scrolls its track sideways (desktop only). */
export function horizontal(el: HTMLElement) {
	if (reduced()) return {};
	const mm = gsap.matchMedia();
	mm.add('(min-width: 900px)', () => {
		const track = el.querySelector<HTMLElement>('[data-track]');
		if (!track) return;
		const distance = () => track.scrollWidth - el.clientWidth + 64;
		gsap.to(track, {
			x: () => -distance(),
			ease: 'none',
			scrollTrigger: { trigger: el, start: 'top top', end: () => `+=${distance()}`, scrub: 0.6, pin: true, invalidateOnRefresh: true }
		});
	});
	return { destroy: () => mm.revert() };
}

/** Card spotlight: a soft glow follows the pointer (reads --mx/--my in CSS). */
export function spotlight(el: HTMLElement) {
	const move = (e: PointerEvent) => {
		const r = el.getBoundingClientRect();
		el.style.setProperty('--mx', `${e.clientX - r.left}px`);
		el.style.setProperty('--my', `${e.clientY - r.top}px`);
	};
	el.addEventListener('pointermove', move);
	return { destroy: () => el.removeEventListener('pointermove', move) };
}

/** Counts up to the element's numeric content when it scrolls into view. */
export function ticker(el: HTMLElement, value: number) {
	if (reduced()) {
		el.textContent = value.toLocaleString();
		return {};
	}
	const obj = { v: 0 };
	const tween = gsap.to(obj, {
		v: value,
		duration: 1.6,
		ease: 'power2.out',
		onUpdate: () => (el.textContent = Math.round(obj.v).toLocaleString()),
		scrollTrigger: { trigger: el, start: 'top 90%' }
	});
	return {
		update(v: number) {
			tween.vars.v = v;
			tween.invalidate().restart();
		},
		destroy: () => tween.scrollTrigger?.kill()
	};
}
