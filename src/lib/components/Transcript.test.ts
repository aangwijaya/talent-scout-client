import { render } from 'svelte/server';
import { describe, expect, it } from 'vitest';
import type { MessageEntry, RecruiterMessage } from '$lib/server/api/types';
import Transcript from './Transcript.svelte';

const entry: MessageEntry = { pasted_chars: 0, typed_chars: 40, duration_ms: 9_000 };

let n = 0;
function message(fields: Partial<RecruiterMessage>): RecruiterMessage {
	n += 1;
	return {
		id: `m${n}`,
		role: 'applicant',
		kind: 'answer',
		topic_id: null,
		content: `Answer text ${n}`,
		created_at: '2026-11-28T10:00:00Z',
		entry: null,
		audio: null,
		...fields
	};
}

const transcript = (messages: RecruiterMessage[]) =>
	render(Transcript, {
		props: {
			messages,
			topics: [],
			scores: [],
			applicantName: 'Rani Putri',
			pointed: null,
			onback: () => {},
			audioSrc: (id: string) => `/audio/${id}`
		}
	}).body;

describe('Transcript in a voice session', () => {
	const question = message({ role: 'assistant', kind: 'question', content: 'Why?' });
	const spoken = message({
		entry: { ...entry, mode: 'spoken' },
		audio: { duration_ms: 42_000, language: 'en', status: 'available' }
	});
	const typed = (reason: NonNullable<MessageEntry['fallback_reason']>) =>
		message({ entry: { ...entry, mode: 'typed', fallback_reason: reason } });
	const deleted = message({
		entry: { ...entry, mode: 'spoken' },
		audio: { duration_ms: 12_000, language: 'id', status: 'deleted' }
	});
	const body = transcript([
		question,
		spoken,
		typed('chose_text'),
		typed('declined_recording'),
		typed('microphone_unavailable'),
		typed('transcription_failed'),
		deleted
	]);

	it('gives every answer a mode chip with its caption', () => {
		expect(body.match(/data-mode="spoken"/g)).toHaveLength(2);
		expect(body.match(/data-mode="typed"/g)).toHaveLength(4);
		expect(body).toMatch(/Spoken · English/);
		// The player shows the length; without one the words do.
		expect(body).toMatch(/Spoken · Indonesian · 0:12/);
		for (const label of [
			'Chose to type',
			'Declined recording',
			'Microphone unavailable',
			'Transcription failed'
		]) {
			expect(body).toContain(label);
		}
	});

	it('labels a recorded answer without an entry as spoken', () => {
		const recorded = message({
			entry: null,
			audio: { duration_ms: 42_000, language: 'en', status: 'available' }
		});
		const html = transcript([question, recorded]);
		expect(html).toContain('data-mode="spoken"');
		expect(html).toContain('Spoken · English');
		expect(html).not.toContain('Typed');
	});

	it('numbers the players by answer and points them at the BFF route', () => {
		expect(body).toMatch(/aria-label="Play answer, 42 seconds"/);
		expect(body).toContain(`src="/audio/${spoken.id}"`);
		expect(body).not.toContain(`src="/audio/${deleted.id}"`);
		expect(body).toContain('Recording deleted after 30 days. The transcript stays.');
	});

	it('keeps the message id on each answer for evidence jumps', () => {
		expect(body).toContain(`id="${spoken.id}"`);
		expect(body).toContain(`id="${deleted.id}"`);
	});
});

describe('Transcript in a text session', () => {
	it('marks every answer Typed, adds the typing sentence, and shows no players', () => {
		const body = transcript([message({ entry }), message({ entry: null })]);
		expect(body.match(/data-mode="typed"/g)).toHaveLength(2);
		expect(body).not.toContain('<audio');
		expect(body).toContain('Mostly typed: 40 characters typed, 0 pasted, in 9 s');
	});

	it('marks quotes with ink on Lemon Zest and offers "Back to score" on the pointed answer only', () => {
		const answer = message({ content: 'I moved the state out.', entry });
		const other = message({ content: 'Something else.', entry });
		const body = render(Transcript, {
			props: {
				messages: [answer, other],
				topics: [],
				scores: [
					{
						rubric_key: 'k',
						score: 4,
						rationale: '',
						status: 'valid',
						attempts: 1,
						evidence: [{ message_id: answer.id, quote: 'moved the state' }]
					}
				],
				applicantName: 'Rani Putri',
				pointed: { messageId: answer.id, quote: 'moved the state' },
				onback: () => {},
				audioSrc: (id: string) => id
			}
		}).body;
		expect(body).toMatch(/<mark[^>]*bg-swiss-highlight[^>]*text-swiss-ink[^>]*>moved the state</);
		expect(body.match(/Back to score/g)).toHaveLength(1);
		expect(body.indexOf('Back to score')).toBeLessThan(body.indexOf('Something else.'));
	});

	it('scrolls with the page: no nested scroll box', () => {
		const body = transcript([message({ entry })]);
		expect(body).not.toContain('overflow-y-auto');
		expect(body).not.toMatch(/max-h-/);
	});
});
