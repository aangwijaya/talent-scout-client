import { render } from 'svelte/server';
import { describe, expect, it } from 'vitest';
import SegmentedControl from './SegmentedControl.svelte';
import { keyTarget } from './segmented';

const options = [
	{ value: 'write', label: 'Write' },
	{ value: 'preview', label: 'Preview' }
];

function parts(body: string) {
	return {
		group: body.match(/<div[^>]*role="(tablist|radiogroup)"[^>]*>/)?.[0] ?? '',
		segments: body.match(/<button[^>]*>/g) ?? []
	};
}

describe('SegmentedControl', () => {
	it('is a tablist of tabs with aria-selected and a roving tabindex in tabs mode', () => {
		const body = render(SegmentedControl, {
			props: { mode: 'tabs', label: 'Description', options, value: 'preview' }
		}).body;
		const { group, segments } = parts(body);
		expect(group).toContain('role="tablist"');
		expect(group).toContain('aria-label="Description"');
		const [write, preview] = segments;
		expect(write).toContain('role="tab"');
		expect(write).toContain('aria-selected="false"');
		expect(write).toContain('tabindex="-1"');
		expect(preview).toContain('aria-selected="true"');
		expect(preview).toContain('tabindex="0"');
	});

	it('is a radiogroup of radios with aria-checked in radio mode', () => {
		const body = render(SegmentedControl, {
			props: {
				mode: 'radio',
				label: 'Weight',
				options: [
					{ value: '1', label: 'Low' },
					{ value: '2', label: 'Normal' },
					{ value: '3', label: 'High' }
				],
				value: '2'
			}
		}).body;
		const { group, segments } = parts(body);
		expect(group).toContain('role="radiogroup"');
		const [low, normal] = segments;
		expect(low).toContain('role="radio"');
		expect(low).toContain('aria-checked="false"');
		expect(normal).toContain('aria-checked="true"');
		expect(body).not.toContain('aria-selected');
	});

	it('styles the track and the selected segment per DESIGN.md §3, with a visible focus ring', () => {
		const body = render(SegmentedControl, {
			props: { mode: 'tabs', label: 'Mode', options, value: 'write' }
		}).body;
		const { group, segments } = parts(body);
		expect(group).toContain('bg-subtle');
		expect(group).toContain('p-1');
		expect(group).toContain('rounded-full');
		const [write, preview] = segments;
		expect(write).toContain('bg-card');
		expect(write).toContain('text-ink');
		expect(write).toContain('font-bold');
		expect(write).toContain('shadow-hover');
		expect(preview).toContain('text-muted');
		expect(preview).toContain('font-semibold');
		expect(write).toContain('focus-visible:ring-focus');
	});

	it('links tabs to their panels when given', () => {
		const body = render(SegmentedControl, {
			props: {
				mode: 'tabs',
				label: 'Description',
				options: [{ value: 'write', label: 'Write', controls: 'panel-write' }],
				value: 'write'
			}
		}).body;
		expect(body).toContain('aria-controls="panel-write"');
	});
});

describe('keyTarget (arrow-key navigation)', () => {
	it.each([
		['ArrowRight', 0, 1],
		['ArrowDown', 0, 1],
		['ArrowRight', 2, 0],
		['ArrowLeft', 0, 2],
		['ArrowUp', 1, 0],
		['Home', 2, 0],
		['End', 0, 2]
	])('%s from %i moves to %i of 3', (key, from, to) => {
		expect(keyTarget(key, from, 3)).toBe(to);
	});

	it('ignores other keys', () => {
		expect(keyTarget('Enter', 1, 3)).toBeNull();
		expect(keyTarget('a', 1, 3)).toBeNull();
	});
});
