import { render } from 'svelte/server';
import { describe, expect, it, vi } from 'vitest';
import type { VoiceSession } from '$lib/server/api/types';

vi.mock('$app/forms', () => ({ enhance: () => ({}) }));

const { default: SessionIntro } = await import('./SessionIntro.svelte');

const RULES = [
	'The conversation takes about 15 minutes. A timer starts when you press Start.',
	'An AI interviewer asks a few questions about your experience. Answer in your own words.',
	'Wait for each question to finish before you reply. You cannot edit an answer once sent.',
	'If you refresh or lose your connection, open this link again to continue.'
];
const CONSENT =
	'Your spoken answers are recorded and transcribed by a third-party service (Groq). The recordings are kept for 30 days so the recruiter can listen, then deleted. You can answer in text instead.';
const FR15 = 'We note how answers were given (typed, pasted or spoken). A person reviews this.';

const VOICE: VoiceSession = {
	max_answer_seconds: 120,
	max_total_seconds: 1200,
	used_seconds: 0,
	recording_consent: null
};

function intro(voice: VoiceSession | null) {
	const props = {
		voice,
		jobTitle: 'Seeded Engineer',
		applicantName: 'Rani',
		maxMinutes: 15,
		streamReady: true,
		submitting: false,
		formError: null,
		submit: () => {}
	};
	const body = render(SessionIntro, { props }).body.replaceAll('&#39;', "'");
	const rules = [...body.matchAll(/<li[^>]*data-rule[^>]*>([\s\S]*?)<\/li>/g)].map((m) =>
		m[1].replace(/<[^>]*>/g, '').trim()
	);
	return { body, rules };
}

describe('SessionIntro', () => {
	it('shows the same four rules in text and voice mode, each with its icon', () => {
		const text = intro(null);
		const voice = intro(VOICE);
		expect(text.rules).toEqual(RULES);
		expect(voice.rules).toEqual(RULES);
		for (const icon of ['clock', 'message-square', 'lock', 'rotate-ccw']) {
			expect(voice.body).toContain(`lucide-${icon}`);
		}
		expect(text.body).toContain('Before you start');
		expect(text.body).toContain('Seeded Engineer');
	});

	it('shows the FR-16 consent and the FR-15 note word for word in voice mode only', () => {
		const voice = intro(VOICE);
		expect(voice.body).toContain('About your recordings');
		expect(voice.body).toContain(CONSENT);
		expect(voice.body).toContain(FR15);
		expect(voice.body).toContain('Start with voice');
		expect(voice.body).toContain('Answer in text instead');

		const text = intro(null);
		expect(text.body).not.toContain(CONSENT);
		expect(text.body).toContain(
			'We note whether answers were typed or pasted. A person reviews this.'
		);
		expect(text.body).toContain('Start screening');
	});
});
