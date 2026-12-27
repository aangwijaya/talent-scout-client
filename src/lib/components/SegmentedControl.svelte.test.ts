import { flushSync, mount, unmount } from 'svelte';
import { afterEach, describe, expect, it, vi } from 'vitest';
import SegmentedControl from './SegmentedControl.svelte';

const options = [
	{ value: 'a', label: 'Alpha' },
	{ value: 'b', label: 'Beta' },
	{ value: 'c', label: 'Gamma' }
];

let instance: ReturnType<typeof mount> | undefined;

afterEach(() => {
	if (instance) unmount(instance);
	instance = undefined;
	document.body.innerHTML = '';
});

function setup(value: string, invalid = false) {
	const onchange = vi.fn();
	instance = mount(SegmentedControl, {
		target: document.body,
		props: { mode: 'radio', label: 'Pick', options, value, onchange, invalid }
	});
	// `mount` does not run effects; flush so `bind:this` fills the component's button refs.
	flushSync();
	const segments = [...document.body.querySelectorAll<HTMLButtonElement>('button')];
	const selected = () =>
		segments.find((b) => b.getAttribute('aria-checked') === 'true')?.textContent?.trim();
	return { onchange, segments, selected };
}

function press(button: HTMLButtonElement, key: string) {
	button.focus();
	button.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }));
	flushSync();
}

describe('SegmentedControl in the DOM', () => {
	it('selects a clicked segment and calls onchange', () => {
		const { onchange, segments, selected } = setup('a');
		segments[1].click();
		flushSync();
		expect(selected()).toBe('Beta');
		expect(segments[1].tabIndex).toBe(0);
		expect(segments[0].tabIndex).toBe(-1);
		expect(onchange).toHaveBeenCalledExactlyOnceWith('b');
	});

	it('does nothing when the selected segment is clicked', () => {
		const { onchange, segments, selected } = setup('a');
		segments[0].click();
		flushSync();
		expect(selected()).toBe('Alpha');
		expect(onchange).not.toHaveBeenCalled();
	});

	it('marks no segment invalid by default', () => {
		setup('b');
		expect(document.querySelectorAll('[data-invalid]')).toHaveLength(0);
	});

	it('marks the selected segment as the focus target when invalid', () => {
		const { segments } = setup('b', true);
		expect([...document.querySelectorAll('[data-invalid]')]).toEqual([segments[1]]);
	});

	it('marks the first segment, and keeps it tabbable, when invalid with nothing selected', () => {
		const { segments } = setup('z', true);
		expect([...document.querySelectorAll('[data-invalid]')]).toEqual([segments[0]]);
		expect(segments.map((b) => b.tabIndex)).toEqual([0, -1, -1]);
	});

	it.each([undefined, 'colored', 'calm'] as const)(
		'disables an option, describes it, and skips it with the arrow keys (tickets: %s)',
		(tickets) => {
			const onchange = vi.fn();
			instance = mount(SegmentedControl, {
				target: document.body,
				props: {
					mode: 'radio',
					label: 'Pick',
					options: [
						{ value: 'a', label: 'Alpha', disabled: true, describedby: 'why' },
						...options.slice(1)
					],
					value: 'b',
					tickets,
					onchange
				}
			});
			flushSync();
			const segments = [...document.body.querySelectorAll<HTMLButtonElement>('button')];
			expect(segments[0].disabled).toBe(true);
			expect(segments[0].getAttribute('aria-describedby')).toBe('why');
			press(segments[1], 'ArrowLeft');
			expect(onchange).toHaveBeenCalledExactlyOnceWith('c');
			expect(document.activeElement).toBe(segments[2]);
		}
	);

	it.each([
		['ArrowRight', 0, 1],
		['ArrowRight', 2, 0],
		['ArrowLeft', 2, 1],
		['ArrowLeft', 0, 2],
		['Home', 2, 0],
		['End', 0, 2]
	])('%s from segment %i selects and focuses segment %i', (key, from, to) => {
		const { onchange, segments, selected } = setup(options[from].value);
		press(segments[from], key);
		expect(selected()).toBe(options[to].label);
		expect(onchange).toHaveBeenCalledExactlyOnceWith(options[to].value);
		expect(document.activeElement).toBe(segments[to]);
	});

	it('gives the tab stop to the first enabled option when the selected one is disabled', () => {
		instance = mount(SegmentedControl, {
			target: document.body,
			props: {
				mode: 'radio',
				label: 'Pick',
				options: [
					{ value: 'a', label: 'Alpha', disabled: true },
					{ value: 'b', label: 'Beta' },
					{ value: 'c', label: 'Gamma' }
				],
				value: 'a'
			}
		});
		flushSync();
		const segments = [...document.body.querySelectorAll<HTMLButtonElement>('button')];
		expect(segments.map((b) => b.tabIndex)).toEqual([-1, 0, -1]);
	});
});
