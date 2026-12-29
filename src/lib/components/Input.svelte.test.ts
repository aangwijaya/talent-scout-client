import { flushSync, mount, unmount } from 'svelte';
import { fromStore, writable } from 'svelte/store';
import { expect, it } from 'vitest';
import Input from './Input.svelte';

it('keeps the browser edit until the value prop changes', async () => {
	const value = fromStore(writable('Initial'));
	const label = fromStore(writable('Name'));
	const component = mount(Input, {
		target: document.body,
		props: {
			get label() {
				return label.current;
			},
			get value() {
				return value.current;
			}
		}
	});
	try {
		flushSync();
		const input = document.querySelector('input')!;
		expect(input.value).toBe('Initial');
		input.value = 'Typed';
		flushSync(() => (label.current = 'Full name'));
		expect(input.value).toBe('Typed');
		flushSync(() => (value.current = 'Updated'));
		expect(input.value).toBe('Updated');
	} finally {
		await unmount(component);
	}
});
