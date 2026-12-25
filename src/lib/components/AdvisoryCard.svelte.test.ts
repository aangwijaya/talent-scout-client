import { createRawSnippet, flushSync, mount, unmount } from 'svelte';
import { afterEach, describe, expect, it, vi } from 'vitest';
import AdvisoryCard from './AdvisoryCard.svelte';

let instance: ReturnType<typeof mount> | undefined;
afterEach(() => {
	if (instance) unmount(instance);
	instance = undefined;
	document.body.innerHTML = '';
});

describe('AdvisoryCard', () => {
	it('starts open at every width: phones have their own Insights tab', () => {
		const matchMedia = vi.fn();
		window.matchMedia = matchMedia as never;
		instance = mount(AdvisoryCard, {
			target: document.body,
			props: {
				id: 'given',
				title: 'How answers were given',
				headingId: 'advisory',
				level: 'Mostly typed',
				children: createRawSnippet(() => ({ render: () => '<p>Body</p>' }))
			}
		});
		flushSync();
		expect(document.querySelector('section#given details')?.hasAttribute('open')).toBe(true);
		expect(document.querySelector('summary')?.textContent).toContain('Mostly typed');
		expect(matchMedia).not.toHaveBeenCalled();
	});
});
