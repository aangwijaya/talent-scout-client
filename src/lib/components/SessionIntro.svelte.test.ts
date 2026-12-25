import { flushSync, mount, unmount } from 'svelte';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('$app/forms', () => ({ enhance: () => ({}) }));

const { default: SessionIntro } = await import('./SessionIntro.svelte');

const speak = vi.fn();
// jsdom cannot submit a form; only the tap itself matters here.
const prevent = (event: Event) => event.preventDefault();
let instance: ReturnType<typeof mount> | undefined;

beforeEach(() => {
	speak.mockReset();
	vi.stubGlobal('speechSynthesis', { speak });
	vi.stubGlobal(
		'SpeechSynthesisUtterance',
		class {
			constructor(readonly text: string) {}
		}
	);
	document.body.addEventListener('submit', prevent);
	instance = mount(SessionIntro, {
		target: document.body,
		props: {
			voice: {
				max_answer_seconds: 120,
				max_total_seconds: 1200,
				used_seconds: 0,
				recording_consent: null
			},
			jobTitle: 'Engineer',
			applicantName: 'Rani',
			maxMinutes: 15,
			streamReady: true,
			submitting: false,
			formError: null,
			submit: () => {}
		}
	});
	flushSync();
});
afterEach(() => {
	if (instance) void unmount(instance);
	document.body.removeEventListener('submit', prevent);
	document.body.innerHTML = '';
	vi.unstubAllGlobals();
});

const tap = (consent: 'true' | 'false') =>
	document.querySelector<HTMLButtonElement>(`button[value="${consent}"]`)!.click();

describe('SessionIntro reading aloud', () => {
	// Also in text: docs/API.md keeps the interviewer read aloud when recording is declined.
	it.each([
		['Start with voice', 'true'],
		['Answer in text instead', 'false']
	] as const)('is unlocked by the tap on "%s"', (_, consent) => {
		tap(consent);
		expect(speak).toHaveBeenCalledOnce();
	});
});
