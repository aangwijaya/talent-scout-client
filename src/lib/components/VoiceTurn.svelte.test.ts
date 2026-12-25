import { flushSync, mount, unmount } from 'svelte';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { SubmitFunction } from '$app/forms';
import { createEntryCounter } from './entry-counter';

const forms = vi.hoisted(() => ({ submit: undefined as SubmitFunction | undefined }));
vi.mock('$app/forms', () => ({
	enhance: (_form: HTMLFormElement, submit: SubmitFunction) => {
		forms.submit = submit;
		return {};
	}
}));

const { default: VoiceTurn } = await import('./VoiceTurn.svelte');

const QUESTION = 'Tell me about a project you led.';
const TRANSCRIPT = 'I led the checkout.';

type Handler = ((event: Event) => void) | null;
let track: { stop: () => void; onended: Handler; onmute: Handler };
let utterances: { text: string; onstart: (() => void) | null }[] = [];
const cancelSpeech = vi.fn();
let respond: (response: Response) => void = () => {};
let uploadSignal: AbortSignal | null | undefined;

class FakeMediaRecorder {
	static isTypeSupported = () => true;
	/** The iOS fault: `stop()` works, but its last events never come. */
	static silentStop = false;
	state = 'inactive';
	mimeType = 'audio/mp4';
	ondataavailable: ((e: { data: Blob }) => void) | null = null;
	onstop: (() => void) | null = null;
	start() {
		this.state = 'recording';
	}
	stop() {
		this.state = 'inactive';
		if (FakeMediaRecorder.silentStop) return;
		this.ondataavailable?.({ data: new Blob(['sound']) });
		this.onstop?.();
	}
}

let instance: ReturnType<typeof mount> | undefined;

function show(recording_consent = true) {
	instance = mount(VoiceTurn, {
		target: document.body,
		props: {
			voice: {
				max_answer_seconds: 120,
				max_total_seconds: 1200,
				used_seconds: 0,
				recording_consent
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
	});
	flushSync();
}

const text = () => document.body.textContent ?? '';
const button = (name: string) =>
	[...document.querySelectorAll('button')].find(
		(b) => (b.getAttribute('aria-label') ?? b.textContent?.trim()) === name
	);
async function click(name: string) {
	await vi.waitFor(() => expect(button(name), name).toBeDefined());
	button(name)!.click();
	flushSync();
}
const transcribed = () =>
	Response.json({
		audio_id: 'a1',
		transcript: TRANSCRIPT,
		language: 'en',
		duration_ms: 1000,
		stored: true
	});

async function recordToUpload() {
	await click('Start recording your answer');
	await click('Stop recording');
	await vi.waitFor(() => expect(fetch).toHaveBeenCalled());
}
async function recordToReview() {
	await recordToUpload();
	respond(transcribed());
	await vi.waitFor(() => expect(text()).toContain(TRANSCRIPT));
}

beforeEach(() => {
	track = { stop: vi.fn(), onended: null, onmute: null };
	utterances = [];
	cancelSpeech.mockReset();
	uploadSignal = undefined;
	FakeMediaRecorder.silentStop = false;
	vi.stubGlobal('MediaRecorder', FakeMediaRecorder);
	Object.defineProperty(navigator, 'mediaDevices', {
		configurable: true,
		value: { getUserMedia: async () => ({ getTracks: () => [track] }) }
	});
	vi.stubGlobal('speechSynthesis', {
		getVoices: () => [{ lang: 'en-US' }],
		speak: (u: (typeof utterances)[number]) => utterances.push(u),
		cancel: cancelSpeech,
		addEventListener: () => {}
	});
	vi.stubGlobal(
		'SpeechSynthesisUtterance',
		class {
			onstart = null;
			constructor(readonly text: string) {}
		}
	);
	vi.stubGlobal(
		'fetch',
		vi.fn((_url: string, init: RequestInit) => {
			uploadSignal = init.signal;
			return new Promise<Response>((resolve) => (respond = resolve));
		})
	);
	URL.createObjectURL = () => 'blob:take';
	URL.revokeObjectURL = () => {};
});
afterEach(() => {
	if (instance) void unmount(instance);
	instance = undefined;
	document.body.innerHTML = '';
	vi.unstubAllGlobals();
	vi.restoreAllMocks();
});

describe('VoiceTurn while transcribing', () => {
	it('offers "Type instead" from the start, and a late transcript does not replace it', async () => {
		show();
		await recordToUpload();
		await click('Type instead');
		expect(uploadSignal?.aborted).toBe(true);
		respond(transcribed());
		await new Promise((r) => setTimeout(r));
		flushSync();
		expect(document.querySelector('textarea')).not.toBeNull();
		expect(text()).not.toContain(TRANSCRIPT);
	});
});

describe('VoiceTurn when the upload succeeds without a usable answer', () => {
	const whole = { audio_id: 'a1', transcript: TRANSCRIPT, language: 'en', duration_ms: 1000 };
	it.each([
		['a response that is cut off', '{"audio_id":"a1","transcr'],
		['an empty response', ''],
		['a response without a transcript', JSON.stringify({ ...whole, transcript: undefined })],
		['an empty transcript', JSON.stringify({ ...whole, transcript: ' ' })]
	])('%s offers Try again with the kept recording', async (_, body) => {
		show();
		await recordToUpload();
		respond(new Response(body, { status: 200 }));
		await vi.waitFor(() => expect(text()).toContain('Your recording is kept.'));
		await click('Try again');
		const sent = vi
			.mocked(fetch)
			.mock.calls.map(([, init]) => (init?.body as FormData).get('audio') as File);
		expect(sent.map(({ size }) => size)).toEqual(['sound'.length, 'sound'.length]);
		respond(transcribed());
		await vi.waitFor(() => expect(text()).toContain(TRANSCRIPT));
	});
});

describe('VoiceTurn when it goes away', () => {
	it('drops the recorder and the speech', async () => {
		show();
		await click('Start recording your answer');
		await vi.waitFor(() => expect(button('Stop recording')).toBeDefined());
		cancelSpeech.mockClear();
		void unmount(instance!);
		instance = undefined;
		expect(track.stop).toHaveBeenCalled();
		expect(cancelSpeech).toHaveBeenCalled();
		await new Promise((r) => setTimeout(r));
		expect(fetch).not.toHaveBeenCalled();
	});

	it('right after Stop, the page frees the microphone at once and keeps the recording', async () => {
		FakeMediaRecorder.silentStop = true;
		show();
		await click('Start recording your answer');
		await click('Stop recording');
		expect(track.stop).not.toHaveBeenCalled();
		window.dispatchEvent(new Event('pagehide'));
		expect(track.stop).toHaveBeenCalled();
		flushSync();
		expect(button('Transcribing your answer')).toBeDefined();
	});
});

describe('VoiceTurn when the phone takes the microphone', () => {
	it('keeps the recording, says so, and offers to send it', async () => {
		show();
		await click('Start recording your answer');
		await vi.waitFor(() => expect(button('Stop recording')).toBeDefined());
		track.onmute?.(new Event('mute'));
		await vi.waitFor(() => expect(fetch).toHaveBeenCalled());
		respond(transcribed());
		await vi.waitFor(() => expect(button('Send answer')).toBeDefined());
		expect(text()).toContain('The microphone stopped');
	});
});

describe('VoiceTurn review player', () => {
	const MESSAGE = "We can't play your recording here. You can still send it.";

	it('says in words that it cannot play, and Send still works', async () => {
		vi.spyOn(HTMLMediaElement.prototype, 'play').mockRejectedValue(
			new DOMException('no', 'NotSupportedError')
		);
		show();
		await recordToReview();
		expect(text()).not.toContain(MESSAGE);
		await click('Play your recording');
		await vi.waitFor(() => expect(text()).toContain(MESSAGE));
		expect(button('Send answer')?.disabled).toBe(false);
	});

	it('says so too when the recording cannot load', async () => {
		show();
		await recordToReview();
		expect(text()).not.toContain(MESSAGE);
		document.querySelector('audio')!.dispatchEvent(new Event('error'));
		flushSync();
		expect(text()).toContain(MESSAGE);
		expect(button('Send answer')?.disabled).toBe(false);
	});

	it('a play cut short by a pause is not a failure', async () => {
		const play = vi
			.spyOn(HTMLMediaElement.prototype, 'play')
			.mockRejectedValue(new DOMException('paused', 'AbortError'));
		show();
		await recordToReview();
		await click('Play your recording');
		expect(play).toHaveBeenCalled();
		await new Promise((r) => setTimeout(r));
		flushSync();
		expect(text()).not.toContain(MESSAGE);
	});
});

describe('VoiceTurn reading aloud', () => {
	it('shows Replay question until the browser really starts to read', () => {
		show();
		expect(utterances.map((u) => u.text)).toEqual([QUESTION]);
		expect(button('Replay question')).toBeDefined();
		utterances[0].onstart?.();
		flushSync();
		expect(button('Reading aloud. Tap to stop.')).toBeDefined();
	});

	// docs/API.md, POST /sessions/{token}/start: "the interviewer is still read aloud".
	it('still reads the question when recording was declined', () => {
		show(false);
		expect(document.querySelector('textarea')).not.toBeNull();
		expect(utterances.map((u) => u.text)).toEqual([QUESTION]);
	});

	it('stops on Type instead', async () => {
		show();
		cancelSpeech.mockClear();
		await click('Type instead');
		expect(cancelSpeech).toHaveBeenCalled();
	});

	it('stops on Send, on Re-record and when the page is left', async () => {
		show();
		await recordToReview();
		cancelSpeech.mockClear();
		void forms.submit!({ formData: new FormData(), cancel: () => {} } as never);
		expect(cancelSpeech).toHaveBeenCalled();

		cancelSpeech.mockClear();
		await click('Re-record');
		expect(cancelSpeech).toHaveBeenCalled();
		await vi.waitFor(() => expect(button('Stop recording')).toBeDefined());

		cancelSpeech.mockClear();
		vi.mocked(track.stop).mockClear();
		window.dispatchEvent(new Event('pagehide'));
		expect(cancelSpeech).toHaveBeenCalled();
		expect(track.stop).toHaveBeenCalled();
	});
});
