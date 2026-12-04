import { render } from 'svelte/server';
import { describe, expect, it } from 'vitest';
import ApplicantSteps from './ApplicantSteps.svelte';

const squash = (s: string) => s.replace(/<!--[^>]*-->/g, '').replace(/\s+/g, ' ');

describe('ApplicantSteps', () => {
	it('renders the desktop stack as three decorative cards', () => {
		const body = squash(render(ApplicantSteps, { props: { layout: 'stack' } }).body);
		expect(body).toMatch(/^<div[^>]*aria-hidden="true"/);
		for (const text of [
			'Your interview link',
			'/s/k7Qm2v',
			'Start interview',
			'Step 2, by voice',
			'06:42',
			'Answering question 3 of 6',
			'Step 3: a person reviews it'
		])
			expect(body, text).toContain(text);
		expect(body.match(/data-wave/g)).toHaveLength(22);
		expect(body).not.toContain('<a ');
		expect(body).not.toContain('<button');
	});

	it('renders the phone strip with the Step 3 tile text', () => {
		const body = squash(render(ApplicantSteps, { props: { layout: 'strip' } }).body);
		expect(body).toMatch(/^<div[^>]*aria-hidden="true"/);
		expect(body).toContain('A person reviews it');
		expect(body).toContain('The AI never shortlists, rejects or emails you.');
		expect(body).toContain('snap-x');
	});

	it('stops the float and the waveform with reduced motion', () => {
		const body = render(ApplicantSteps, { props: { layout: 'stack' } }).body;
		expect(body).not.toMatch(/[\s"]animate-\[/);
		expect(body).toContain('motion-safe:animate-[');
	});
});
