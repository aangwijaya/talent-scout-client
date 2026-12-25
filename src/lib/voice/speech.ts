// Reads interviewer questions aloud with the browser's `speechSynthesis`, in English only.
// Without it, or without an English voice, the reader is unavailable and the text is enough.

export type SynthLike = {
	getVoices(): SpeechSynthesisVoice[];
	speak(utterance: SpeechSynthesisUtterance): void;
	cancel(): void;
	addEventListener(type: 'voiceschanged', listener: () => void): void;
};
type UtteranceLike = {
	lang: string;
	voice: SpeechSynthesisVoice | null;
	volume: number;
	onstart: ((event: SpeechSynthesisEvent) => void) | null;
	onend: ((event: SpeechSynthesisEvent) => void) | null;
	onerror: ((event: SpeechSynthesisErrorEvent) => void) | null;
};
export type UtteranceCtor = new (text: string) => UtteranceLike;

export function englishVoice(
	voices: readonly SpeechSynthesisVoice[]
): SpeechSynthesisVoice | undefined {
	return voices.find((v) => /^en([-_]|$)/i.test(v.lang));
}

/** The browser's own speech API; both `undefined` where it is missing. */
export function browserSpeech(): { synth?: SynthLike; Utterance?: UtteranceCtor } {
	return {
		synth: 'speechSynthesis' in window ? window.speechSynthesis : undefined,
		Utterance: 'SpeechSynthesisUtterance' in window ? window.SpeechSynthesisUtterance : undefined
	};
}

/**
 * Call it inside a tap. iOS blocks speech until a tap has started some, and the first question is
 * spoken by an event, so this speaks one silent space.
 */
export function unlockSpeech(
	synth: Pick<SynthLike, 'speak'> | undefined,
	Utterance: UtteranceCtor | undefined
) {
	if (!synth || !Utterance) return;
	const utterance = new Utterance(' ');
	utterance.volume = 0;
	synth.speak(utterance as unknown as SpeechSynthesisUtterance);
}

/**
 * `onChange(true)` while a question is being read: from the browser's own start event, because
 * iOS drops blocked speech without any event. `onVoices` fires when the voice list arrives
 * late (Chrome loads it asynchronously), so the caller can show the pill then.
 */
export function createReader(
	synth: SynthLike | undefined,
	Utterance: UtteranceCtor | undefined,
	onChange: (reading: boolean) => void,
	onVoices?: () => void
) {
	let voice = synth ? englishVoice(synth.getVoices()) : undefined;
	let current: UtteranceLike | null = null;
	let readId: string | null = null;
	let pending: { id: string; text: string } | null = null;
	if (synth && !voice) {
		synth.addEventListener('voiceschanged', () => {
			voice ??= englishVoice(synth.getVoices());
			if (!voice) return;
			onVoices?.();
			if (pending) reader.read(pending.id, pending.text);
		});
	}

	function finish(utterance: UtteranceLike) {
		if (current !== utterance) return;
		current = null;
		onChange(false);
	}

	const reader = {
		get available() {
			return Boolean(synth && Utterance && voice);
		},
		/** Reads a question once per id; before the voices load, holds the latest for later. */
		read(id: string, text: string) {
			if (id === readId) return;
			if (!reader.available) {
				pending = { id, text };
				return;
			}
			pending = null;
			readId = id;
			reader.speak(text);
		},
		speak(text: string) {
			if (!synth || !Utterance || !voice) return;
			synth.cancel();
			const utterance = new Utterance(text);
			utterance.voice = voice;
			utterance.lang = voice.lang;
			utterance.onstart = () => {
				if (current === utterance) onChange(true);
			};
			utterance.onend = () => finish(utterance);
			utterance.onerror = () => finish(utterance);
			current = utterance;
			onChange(false);
			synth.speak(utterance as unknown as SpeechSynthesisUtterance);
		},
		stop() {
			pending = null;
			if (!synth) return;
			current = null;
			synth.cancel();
			onChange(false);
		}
	};
	return reader;
}

export type Reader = ReturnType<typeof createReader>;
