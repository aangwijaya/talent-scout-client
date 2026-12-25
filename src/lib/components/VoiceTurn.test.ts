import { render } from 'svelte/server';
import { describe, expect, it } from 'vitest';
import { createEntryCounter } from './entry-counter';
import VoiceTurn from './VoiceTurn.svelte';

const QUESTION = 'Tell me about a project you led.';

describe('VoiceTurn recording budget', () => {
	const withUsed = (used_seconds: number) =>
		render(VoiceTurn, {
			props: {
				voice: {
					max_answer_seconds: 120,
					max_total_seconds: 1200,
					used_seconds,
					recording_consent: true
				},
				question: { id: 'q1', text: QUESTION, complete: true },
				locked: false,
				reconnecting: false,
				typing: null,
				draft: '',
				entry: createEntryCounter(),
				uploadUrl: '/s/x/audio',
				submit: () => {},
				onended: () => {}
			}
		}).body;

	it('hides the budget line at 5:00 or more left', () => {
		expect(withUsed(0)).not.toContain('Recording time left');
		expect(withUsed(900)).not.toContain('Recording time left');
	});

	it('shows the budget line under 5:00 left', () => {
		expect(withUsed(901)).toContain('Recording time left: 4:59 of 20:00');
	});
});

function renderTurn(complete: boolean) {
	return render(VoiceTurn, {
		props: {
			voice: {
				max_answer_seconds: 120,
				max_total_seconds: 1200,
				used_seconds: 0,
				recording_consent: true
			},
			question: { id: 'q1', text: complete ? QUESTION : 'Tell me about', complete },
			locked: !complete,
			reconnecting: false,
			typing: null,
			draft: '',
			entry: createEntryCounter(),
			uploadUrl: '/s/x/audio',
			submit: () => {},
			onended: () => {}
		}
	}).body;
}

const announcer = (body: string) =>
	body.match(/<p[^>]*data-testid="question-announcer"[^>]*>([\s\S]*?)<\/p>/)?.[1] ?? null;

describe('VoiceTurn record button', () => {
	it('is the dark primary colour while idle', () => {
		const button = renderTurn(true).match(
			/<button[^>]*aria-label="Start recording your answer"[^>]*>/
		)?.[0];
		expect(button).toContain('bg-swiss-brand-strong');
		expect(button).not.toContain('bg-danger');
	});
});

describe('VoiceTurn question announcement', () => {
	it('keeps the streaming question box out of the live regions', () => {
		const body = renderTurn(false);
		expect(body).not.toMatch(/aria-live="[^"]*"[^>]*>\s*<p class="whitespace-pre-wrap"/);
		expect(
			announcer(body)
				?.replace(/<!--[^>]*-->/g, '')
				.trim()
		).toBe('');
	});

	it('announces the question once, politely, after it completes', () => {
		const body = renderTurn(true);
		expect(body).toMatch(
			/<p[^>]*class="sr-only"[^>]*aria-live="polite"[^>]*data-testid="question-announcer"/
		);
		expect(
			announcer(body)
				?.replace(/<!--[^>]*-->/g, '')
				.trim()
		).toBe(QUESTION);
	});
});
