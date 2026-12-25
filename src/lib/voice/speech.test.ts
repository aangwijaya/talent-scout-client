import { describe, expect, it, vi } from 'vitest';
import { createReader, englishVoice, unlockSpeech, type SynthLike } from './speech';

const voice = (lang: string) => ({ lang, name: lang }) as SpeechSynthesisVoice;

function fakeSynth(voices: SpeechSynthesisVoice[]) {
	const spoken: Utterance[] = [];
	const synth: SynthLike & { spoken: typeof spoken } = {
		spoken,
		getVoices: () => voices,
		speak: (u) => spoken.push(u as unknown as Utterance),
		cancel: vi.fn(),
		addEventListener: vi.fn()
	};
	return synth;
}

class Utterance {
	lang = '';
	volume = 1;
	voice: SpeechSynthesisVoice | null = null;
	onstart: (() => void) | null = null;
	onend: (() => void) | null = null;
	onerror: (() => void) | null = null;
	constructor(readonly text: string) {}
}

describe('englishVoice', () => {
	it('picks an English voice and nothing else', () => {
		expect(englishVoice([voice('id-ID'), voice('en-GB')])?.lang).toBe('en-GB');
		expect(englishVoice([voice('en_US')])?.lang).toBe('en_US');
		expect(englishVoice([voice('id-ID'), voice('eng')])).toBeUndefined();
	});
});

describe('unlockSpeech', () => {
	it('speaks something no one hears, and does nothing without speechSynthesis', () => {
		const synth = fakeSynth([]);
		unlockSpeech(synth, Utterance);
		expect(synth.spoken).toHaveLength(1);
		expect(synth.spoken[0].text.trim()).toBe('');
		expect(synth.spoken[0].volume).toBe(0);
		expect(() => unlockSpeech(undefined, undefined)).not.toThrow();
	});
});

describe('createReader', () => {
	it('is unavailable without speechSynthesis or an English voice', () => {
		expect(createReader(undefined, Utterance, () => {}).available).toBe(false);
		expect(createReader(fakeSynth([voice('id-ID')]), Utterance, () => {}).available).toBe(false);
	});

	it('reads in English, reports reading until the end, and stops on request', () => {
		const synth = fakeSynth([voice('en-US')]);
		const onChange = vi.fn();
		const reader = createReader(synth, Utterance, onChange);
		expect(reader.available).toBe(true);
		reader.speak('Tell me about a project.');
		expect(synth.spoken[0]).toMatchObject({ text: 'Tell me about a project.', lang: 'en-US' });
		synth.spoken[0].onstart?.();
		expect(onChange).toHaveBeenLastCalledWith(true);
		synth.spoken[0].onend?.();
		expect(onChange).toHaveBeenLastCalledWith(false);
		reader.speak('Again');
		reader.stop();
		expect(synth.cancel).toHaveBeenCalled();
		expect(onChange).toHaveBeenLastCalledWith(false);
	});

	it('does not report reading when the browser blocks it without any event', () => {
		const synth = fakeSynth([voice('en-US')]);
		const onChange = vi.fn();
		createReader(synth, Utterance, onChange).speak('First?');
		expect(synth.spoken).toHaveLength(1);
		expect(onChange).not.toHaveBeenCalledWith(true);
	});

	it('ignores a start that arrives after stop', () => {
		const synth = fakeSynth([voice('en-US')]);
		const onChange = vi.fn();
		const reader = createReader(synth, Utterance, onChange);
		reader.speak('First?');
		reader.stop();
		synth.spoken[0].onstart?.();
		expect(onChange).not.toHaveBeenCalledWith(true);
	});

	it('reads each question once, by id', () => {
		const synth = fakeSynth([voice('en-US')]);
		const reader = createReader(synth, Utterance, () => {});
		reader.read('q1', 'First?');
		reader.read('q1', 'First?');
		reader.read('q2', 'Second?');
		expect(synth.spoken.map((u) => u.text)).toEqual([
			'First?',
			'Second?'
		]);
	});

	it('reads the pending question once when the voices arrive late', () => {
		const voices: SpeechSynthesisVoice[] = [];
		const synth = fakeSynth(voices);
		const onVoices = vi.fn();
		const reader = createReader(synth, Utterance, () => {}, onVoices);
		reader.read('q1', 'First?');
		expect(synth.spoken).toHaveLength(0);
		const [[, listener]] = vi.mocked(synth.addEventListener).mock.calls;
		voices.push(voice('en-GB'));
		listener();
		listener();
		expect(onVoices).toHaveBeenCalled();
		expect(synth.spoken.map((u) => u.text)).toEqual(['First?']);
	});

	it('does nothing when unavailable', () => {
		const onChange = vi.fn();
		const reader = createReader(fakeSynth([]), Utterance, onChange);
		reader.speak('x');
		expect(onChange).not.toHaveBeenCalled();
	});
});
