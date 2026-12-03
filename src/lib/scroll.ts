import type { Attachment } from 'svelte/attachments';

export type ScrollOptions = {
	block?: ScrollLogicalPosition;
	focus?: boolean | HTMLElement | null;
	hash?: boolean;
};

export function scrollToElement(_target: HTMLElement, _options: ScrollOptions = {}): void {}

export function followHashLink(_event: MouseEvent, _options: ScrollOptions = {}): boolean {
	return false;
}

export function hashLink(_options: ScrollOptions = {}): Attachment<HTMLAnchorElement> {
	return () => {};
}
