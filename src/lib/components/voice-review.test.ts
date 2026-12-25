import { describe, expect, it, vi } from 'vitest';
import type { Fluency, RecruiterMessage } from '$lib/server/api/types';
import { answerMode, fluencyState, fluencyView, recordingFailure } from './voice-review';

const base: RecruiterMessage = {
	id: 'm1',
	role: 'applicant',
	kind: 'answer',
	topic_id: null,
	content: 'An answer.',
	created_at: '2026-11-28T10:00:00Z',
	entry: null,
	audio: null
};

const entry = { pasted_chars: 0, typed_chars: 0, duration_ms: 1000 };

const fluency: Fluency = {
	words_per_minute: 132.4,
	pause_ratio: 0.18,
	filler_rate: 0.031,
	transcript_confidence: 0.936,
	languages: ['en', 'id'],
	summary: 'Clear and steady.',
	spoken_answers: 5,
	typed_answers: 1,
	assessed_at: '2026-11-28T10:20:00Z'
};

describe('answerMode', () => {
	it('labels a spoken answer with its duration and language', () => {
		const message = {
			...base,
			entry: { ...entry, mode: 'spoken' as const },
			audio: { duration_ms: 42_400, language: 'en', status: 'available' as const }
		};
		expect(answerMode(message)).toEqual({ kind: 'spoken', caption: 'English' });
	});

	it('labels an answer with a recording but no entry as spoken', () => {
		const message = {
			...base,
			audio: { duration_ms: 42_400, language: 'en', status: 'available' as const }
		};
		expect(answerMode(message)).toEqual({ kind: 'spoken', caption: 'English' });
	});

	it.each([
		['chose_text', 'Chose to type'],
		['declined_recording', 'Declined recording'],
		['microphone_unavailable', 'Microphone unavailable'],
		['transcription_failed', 'Transcription failed']
	] as const)('labels a typed answer with %s as "%s"', (reason, label) => {
		const message = {
			...base,
			entry: { ...entry, mode: 'typed' as const, fallback_reason: reason }
		};
		expect(answerMode(message)).toEqual({ kind: 'typed', caption: label });
	});

	it('gives no chip in a text session or for the interviewer', () => {
		expect(answerMode({ ...base, entry })).toBeNull();
		expect(answerMode(base)).toBeNull();
		expect(
			answerMode({ ...base, role: 'assistant', entry: { ...entry, mode: 'typed' } })
		).toBeNull();
	});
});

describe('fluencyState', () => {
	const spoken = { ...base, entry: { ...entry, mode: 'spoken' as const } };
	const finished = { id: 'r', status: 'succeeded' as const, cost_usd: 0 };

	it('shows the card whenever there is a fluency assessment', () => {
		expect(fluencyState({ fluency, messages: [spoken], graph_run: finished })).toBe('card');
	});

	it('shows "Not available" for a finished voice run without fluency', () => {
		expect(fluencyState({ fluency: null, messages: [spoken], graph_run: finished })).toBe(
			'unavailable'
		);
		const failed = { ...finished, status: 'failed' as const };
		expect(fluencyState({ messages: [spoken], graph_run: failed })).toBe('unavailable');
	});

	it('shows nothing before the run finishes or in a text session', () => {
		const running = { ...finished, status: 'running' as const };
		expect(fluencyState({ fluency: null, messages: [spoken], graph_run: running })).toBeNull();
		expect(fluencyState({ fluency: null, messages: [spoken], graph_run: null })).toBeNull();
		expect(
			fluencyState({ fluency: null, messages: [{ ...base, entry }], graph_run: finished })
		).toBeNull();
	});
});

describe('fluencyView', () => {
	it('rounds the metrics and names the languages', () => {
		expect(fluencyView(fluency)).toEqual({
			metrics: [
				{ label: 'Pace', value: '132 wpm' },
				{ label: 'Pauses', value: '18%' },
				{ label: 'Fillers', value: '3%' },
				{ label: 'Clarity', value: '94%' }
			],
			counts: '5 spoken, 1 typed · English, Indonesian'
		});
	});

	it('leaves the languages out when there are none', () => {
		expect(fluencyView({ ...fluency, languages: [] }).counts).toBe('5 spoken, 1 typed');
	});
});

describe('recordingFailure', () => {
	it('asks the BFF route for one byte and reports a 410 as deleted', async () => {
		const fetcher = vi.fn<typeof fetch>(async () => new Response(null, { status: 410 }));
		await expect(recordingFailure('/audio', fetcher)).resolves.toBe('deleted');
		const [url, init] = fetcher.mock.calls[0];
		expect(url).toBe('/audio');
		expect(new Headers(init?.headers).get('range')).toBe('bytes=0-0');
	});

	it('reports any other failure as an error', async () => {
		const fetcher = vi.fn<typeof fetch>(async () => new Response(null, { status: 502 }));
		await expect(recordingFailure('/audio', fetcher)).resolves.toBe('error');
		const offline = vi.fn<typeof fetch>(async () => {
			throw new TypeError('offline');
		});
		await expect(recordingFailure('/audio', offline)).resolves.toBe('error');
	});
});
