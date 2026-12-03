import { flushSync, mount, unmount } from 'svelte';
import { afterEach, describe, expect, it, vi } from 'vitest';
import RunNotices from './RunNotices.svelte';

let instance: ReturnType<typeof mount> | undefined;
afterEach(() => {
	if (instance) unmount(instance);
	instance = undefined;
	document.body.innerHTML = '';
});

describe('Reconnect', () => {
	it('is busy while reconnecting, so a second press does not reconnect again', () => {
		const onreconnect = vi.fn();
		const props = $state({
			connection: 'Connection lost after event #12.',
			reconnecting: false,
			onreconnect,
			runError: null
		});
		instance = mount(RunNotices, { target: document.body, props });
		flushSync();
		const button = () => document.body.querySelector('button');

		button()?.click();
		expect(onreconnect).toHaveBeenCalledTimes(1);

		props.reconnecting = true;
		flushSync();
		expect(button()?.disabled).toBe(true);
		expect(button()?.getAttribute('aria-busy')).toBe('true');
		button()?.click();
		expect(onreconnect).toHaveBeenCalledTimes(1);
	});
});
