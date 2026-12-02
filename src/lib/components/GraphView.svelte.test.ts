import { flushSync, mount, unmount } from 'svelte';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { MOCK_RUN_ID } from '$lib/mock';
import { graphRunSnapshot } from '$lib/server/api/fixtures';
import { initialRunState } from '$lib/stores/graph';

vi.mock('@xyflow/svelte/dist/base.css', () => ({}));

const { default: GraphView } = await import('./GraphView.svelte');

// jsdom has no layout: `bind:clientWidth` reads `clientWidth` once on mount, so stub it.
let columnWidth = 0;
beforeAll(() => {
	vi.stubGlobal(
		'ResizeObserver',
		class {
			observe() {}
			unobserve() {}
			disconnect() {}
		}
	);
	vi.stubGlobal('matchMedia', (media: string) => ({
		media,
		matches: false,
		addEventListener() {},
		removeEventListener() {}
	}));
	vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockImplementation(() => columnWidth);
});

let instance: ReturnType<typeof mount> | undefined;
afterEach(() => {
	if (instance) unmount(instance);
	instance = undefined;
	document.body.innerHTML = '';
});

function renderAt(width: number) {
	columnWidth = width;
	const snapshot = graphRunSnapshot(MOCK_RUN_ID);
	if (!snapshot) expect.unreachable();
	instance = mount(GraphView, {
		target: document.body,
		props: { run: initialRunState(snapshot), selectedId: null, onselect: () => {} }
	});
	flushSync();
	const wrapper = document.body.querySelector<HTMLElement>('[role="region"]');
	const canvas = wrapper?.firstElementChild;
	if (!wrapper || !(canvas instanceof HTMLElement)) expect.unreachable('the graph region');
	return { wrapper, canvas };
}

describe('GraphView scale to fit', () => {
	it('scales the 1072px canvas to half in a 536px column, and the wrapper to 296px tall', () => {
		const { wrapper, canvas } = renderAt(536);
		expect(canvas.style.transform).toBe('scale(0.5)');
		expect(wrapper.style.height).toBe('296px');
	});

	it('stays at 100% in a column of 1072px or wider', () => {
		for (const width of [1072, 1400]) {
			const { wrapper, canvas } = renderAt(width);
			expect(canvas.style.transform).toBe('');
			expect(wrapper.style.height).toBe('592px');
			if (instance) unmount(instance);
			instance = undefined;
		}
	});
});
