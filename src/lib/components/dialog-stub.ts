import { vi } from 'vitest';

/**
 * jsdom has `<dialog>` but no `showModal()`: a test stand-in that toggles `open` and fires
 * `close` the way a browser does. Tests only; the real modal behavior is checked in e2e.
 */
export function stubDialog() {
	vi.stubGlobal(
		'ResizeObserver',
		class {
			observe() {}
			unobserve() {}
			disconnect() {}
		}
	);
	HTMLDialogElement.prototype.showModal = function (this: HTMLDialogElement) {
		this.setAttribute('open', '');
	};
	HTMLDialogElement.prototype.close = function (this: HTMLDialogElement) {
		if (!this.hasAttribute('open')) return;
		this.removeAttribute('open');
		this.dispatchEvent(new Event('close'));
	};
}
