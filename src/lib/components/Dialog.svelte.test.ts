import { createRawSnippet, flushSync, mount, unmount } from 'svelte';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import Dialog from './Dialog.svelte';
import { stubDialog } from './dialog-stub';

beforeAll(stubDialog);

let instance: ReturnType<typeof mount> | undefined;
afterEach(() => {
	if (instance) unmount(instance);
	instance = undefined;
	document.body.innerHTML = '';
});

const body = createRawSnippet(() => ({
	render: () => '<div><input aria-label="Field" data-autofocus /></div>'
}));

function setup() {
	const opener = document.createElement('button');
	opener.textContent = 'Open';
	document.body.append(opener);
	const onclose = vi.fn();
	instance = mount(Dialog, {
		target: document.body,
		props: { title: 'Sign in', description: 'Enter the password.', onclose, children: body }
	});
	flushSync();
	const dialog = document.querySelector('dialog')!;
	const showModal = vi.spyOn(dialog, 'showModal');
	opener.focus();
	(instance as { open: () => void }).open();
	flushSync();
	return { opener, onclose, dialog, showModal };
}

describe('Dialog', () => {
	it('opens as a modal named by its title, and moves focus inside', () => {
		const { dialog, showModal } = setup();
		expect(showModal).toHaveBeenCalledOnce();
		expect(dialog.open).toBe(true);
		const title = document.getElementById(dialog.getAttribute('aria-labelledby')!);
		expect(title?.tagName).toBe('H2');
		expect(title?.textContent).toBe('Sign in');
		expect(document.activeElement).toBe(document.querySelector('[aria-label="Field"]'));
	});

	it('labels the close button "Close"', () => {
		setup();
		expect(document.querySelector('dialog button[aria-label="Close"]')).not.toBeNull();
	});

	const closers: [string, (dialog: HTMLDialogElement) => void][] = [
		[
			'Esc',
			(dialog) =>
				dialog
					.querySelector('input')!
					.dispatchEvent(
						new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true })
					)
		],
		['the close button', (dialog) => dialog.querySelector<HTMLButtonElement>('button')!.click()],
		[
			'a click on the backdrop',
			(dialog) => {
				dialog.dispatchEvent(new MouseEvent('mousedown', { bubbles: true }));
				dialog.dispatchEvent(new MouseEvent('click', { bubbles: true }));
			}
		]
	];

	it.each(closers)('closes on %s and returns focus to the opener', (_, act) => {
		const { opener, onclose, dialog } = setup();
		act(dialog);
		flushSync();
		expect(dialog.open).toBe(false);
		expect(onclose).toHaveBeenCalledOnce();
		expect(document.activeElement).toBe(opener);
	});

	it('stays open on a click inside the panel', () => {
		const { dialog } = setup();
		const input = dialog.querySelector('input')!;
		input.dispatchEvent(new MouseEvent('mousedown', { bubbles: true }));
		input.dispatchEvent(new MouseEvent('click', { bubbles: true }));
		flushSync();
		expect(dialog.open).toBe(true);
	});

	// A browser moves focus back at once but sends `close` later, so a key press fits in between.
	it('ignores the late close event of an earlier close once it is open again', () => {
		const { opener, onclose, dialog } = setup();
		vi.spyOn(dialog, 'close').mockImplementation(() => dialog.removeAttribute('open'));
		const { open, close } = instance as { open: () => void; close: () => void };
		close();
		expect(onclose).toHaveBeenCalledOnce();
		expect(document.activeElement).toBe(opener);
		open();
		dialog.dispatchEvent(new Event('close'));
		expect(onclose).toHaveBeenCalledOnce();
		expect(document.activeElement).toBe(document.querySelector('[aria-label="Field"]'));
	});
});
