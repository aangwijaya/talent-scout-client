import type { Attachment } from 'svelte/attachments';

export type ScrollOptions = {
	block?: ScrollLogicalPosition;
	/** `true` focuses the target; an element focuses that one instead, such as a form's first input. */
	focus?: boolean | HTMLElement | null;
	/** Set the URL hash to the target's id, replacing the current entry. */
	hash?: boolean;
};

/**
 * Scrolls to an element in the page, smoothly unless the user prefers reduced motion. Use this
 * instead of `scroll-behavior: smooth` on `html`, which would also animate SvelteKit's scroll to
 * the top on every navigation.
 */
export function scrollToElement(target: HTMLElement, options: ScrollOptions = {}): void {
	const { block = 'start', focus = false, hash = false } = options;
	const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
	target.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block });

	const focusTarget = focus === true ? target : focus || null;
	if (focusTarget) {
		// Without a tabindex a section can't take focus, so keyboard users would stay behind.
		if (focusTarget.tabIndex < 0 && !focusTarget.hasAttribute('tabindex')) {
			focusTarget.setAttribute('tabindex', '-1');
		}
		focusTarget.focus({ preventScroll: true });
	}

	if (hash && target.id) history.replaceState(history.state, '', `#${target.id}`);
}

/** A plain left click, which the browser would otherwise follow as a jump. */
export function isPlainClick(event: MouseEvent): boolean {
	return (
		!event.defaultPrevented &&
		event.button === 0 &&
		!event.metaKey &&
		!event.ctrlKey &&
		!event.shiftKey &&
		!event.altKey
	);
}

/**
 * Click handler for a same-page `#id` link: scrolls with `scrollToElement` and returns true.
 * Modified clicks, links to other pages and missing targets go to the browser (returns false).
 */
export function followHashLink(event: MouseEvent, options: ScrollOptions = {}): boolean {
	const link = event.currentTarget;
	if (!(link instanceof HTMLAnchorElement) || !isPlainClick(event)) return false;
	const href = link.getAttribute('href');
	if (!href?.startsWith('#') || href.length < 2) return false;
	const target = document.getElementById(decodeURIComponent(href.slice(1)));
	if (!target) return false;
	event.preventDefault();
	scrollToElement(target, options);
	return true;
}

/**
 * How far past the bottom edge the end may be and still count as "reading the newest". More than the
 * Send row: focusing the answer field scrolls just that field into view, with Send still below it.
 */
const FOLLOW_SLACK_PX = 120;
const FOLLOW_MARGIN_PX = 12;

/**
 * `{@attach followEnd}` on an element that grows, such as a conversation: keeps its end in view
 * whenever it or the window (an opening keyboard) changes size, unless the reader scrolled up.
 */
export const followEnd: Attachment<HTMLElement> = (el) => {
	let following = true;
	const viewport = window.visualViewport;
	const past = () => {
		// The visual viewport is what the keyboard leaves free; when zoomed in it is just a detail.
		const bottom =
			viewport && viewport.scale === 1 ? viewport.offsetTop + viewport.height : window.innerHeight;
		return el.getBoundingClientRect().bottom + FOLLOW_MARGIN_PX - bottom;
	};
	const onscroll = () => (following = past() < FOLLOW_SLACK_PX);
	const follow = () => {
		const top = past();
		if (following && top > 0) window.scrollBy({ top, behavior: 'instant' });
	};
	const resized = new ResizeObserver(follow);
	resized.observe(el);
	window.addEventListener('scroll', onscroll, { passive: true });
	window.addEventListener('resize', follow);
	viewport?.addEventListener('resize', follow);
	return () => {
		resized.disconnect();
		window.removeEventListener('scroll', onscroll);
		window.removeEventListener('resize', follow);
		viewport?.removeEventListener('resize', follow);
	};
};

/** `{@attach hashLink({ focus: true, hash: true })}` on a same-page `#id` link. */
export function hashLink(options: ScrollOptions = {}): Attachment<HTMLAnchorElement> {
	return (link) => {
		const onclick = (event: MouseEvent) => followHashLink(event, options);
		link.addEventListener('click', onclick);
		return () => link.removeEventListener('click', onclick);
	};
}
