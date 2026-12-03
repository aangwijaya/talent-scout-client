import { render } from 'svelte/server';
import { describe, expect, it } from 'vitest';
import type { MessageAudio } from '$lib/server/api/types';
import AnswerPlayer from './AnswerPlayer.svelte';

const audio = (status: MessageAudio['status']): MessageAudio => ({
	duration_ms: 42_000,
	language: 'en',
	status
});

const player = (status: MessageAudio['status']) =>
	render(AnswerPlayer, { props: { src: '/rec/a1/audio', audio: audio(status), number: 2 } }).body;

describe('AnswerPlayer', () => {
	it('renders an available recording as a lazy native audio with named controls', () => {
		const body = player('available');
		expect(body).toMatch(/<audio[^>]*preload="none"/);
		expect(body).toMatch(/<audio[^>]*src="\/rec\/a1\/audio"/);
		expect(body).toMatch(/<button[^>]*aria-label="Play answer, 42 seconds"/);
		expect(body).toMatch(/<input[^>]*type="range"/);
		expect(body).toMatch(/<input[^>]*aria-label="Answer 2 position"/);
		expect(body).toMatch(/<input[^>]*aria-valuetext="0:00 of 0:42"/);
		expect(body).toContain('0:00 / 0:42');
		expect(body).not.toContain('Recording deleted');
	});

	it('names the duration in words in the play label, and leaves it out when unknown', () => {
		const label = (duration_ms: number) =>
			render(AnswerPlayer, {
				props: { src: '/a', audio: { ...audio('available'), duration_ms }, number: 1 }
			}).body.match(/<button[^>]*aria-label="([^"]*)"/)?.[1];
		expect(label(72_000)).toBe('Play answer, 1 minute 12 seconds');
		expect(label(120_400)).toBe('Play answer, 2 minutes');
		expect(label(1_000)).toBe('Play answer, 1 second');
		expect(label(0)).toBe('Play answer');
	});

	it('renders a deleted recording as a note, without a player', () => {
		const body = player('deleted');
		expect(body).toContain('Recording deleted after 30 days. The transcript stays.');
		expect(body).not.toContain('<audio');
		expect(body).not.toContain('Play answer');
	});

	it('renders a recording that was never stored as a note', () => {
		const body = player('not_stored');
		expect(body).toContain("The recording wasn't saved.");
		expect(body).not.toContain('<audio');
	});
});
