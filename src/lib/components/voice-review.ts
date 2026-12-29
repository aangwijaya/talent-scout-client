// Copy and display rules for how each answer was given and the advisory Spoken English card.
import type {
	ApplicationDetail,
	FallbackReason,
	Fluency,
	RecruiterMessage
} from '$lib/server/api/types';

const FALLBACK_LABELS: Record<FallbackReason, string> = {
	chose_text: 'Chose to type',
	declined_recording: 'Declined recording',
	microphone_unavailable: 'Microphone unavailable',
	transcription_failed: 'Transcription failed'
};

export const LOADING_RECORDING = 'Loading recording…';

export const RECORDING_NOTES = {
	deleted: 'Recording deleted after 30 days. The transcript stays.',
	not_stored: "The recording wasn't saved.",
	error: "Couldn't play the recording. Try again later."
} as const;

export const FLUENCY_ADVISORY =
	"Advisory only. It doesn't change the scores and never rejects anyone.";
export const FLUENCY_UNAVAILABLE =
	"The spoken English check didn't finish for this interview. The scores are unaffected.";

/** An answer with a recording but no recorded mode was spoken too. */
export const isSpoken = ({ entry, audio }: RecruiterMessage) =>
	entry?.mode ? entry.mode === 'spoken' : Boolean(audio);

export type AnswerMode = { kind: 'spoken' | 'typed'; caption: string };

/** How an applicant answered; `null` in a text session, where answers have no mode. */
export function answerMode(message: RecruiterMessage): AnswerMode | null {
	const { role, entry, audio } = message;
	if (role !== 'applicant') return null;
	if (isSpoken(message)) {
		return { kind: 'spoken', caption: audio ? languageName(audio.language) : '' };
	}
	if (!entry?.mode) return null;
	return {
		kind: 'typed',
		caption: entry.fallback_reason ? FALLBACK_LABELS[entry.fallback_reason] : ''
	};
}

/**
 * `card` with an assessment; `unavailable` when a finished voice run has none; otherwise nothing
 * (a text session, or a run still going).
 */
export function fluencyState({
	fluency,
	messages,
	graph_run
}: Pick<ApplicationDetail, 'fluency' | 'messages' | 'graph_run'>): 'card' | 'unavailable' | null {
	if (fluency) return 'card';
	const voice = messages.some(({ entry, audio }) => entry?.mode || audio);
	const finished = graph_run !== null && graph_run.status !== 'running';
	return voice && finished ? 'unavailable' : null;
}

const percent = (ratio: number) => `${Math.round(ratio * 100)}%`;
const languageNames = new Intl.DisplayNames(['en'], { type: 'language' });

function languageName(code: string): string {
	try {
		return languageNames.of(code) ?? code;
	} catch {
		return code;
	}
}

export function fluencyView(fluency: Fluency) {
	const languages = fluency.languages.map(languageName).join(', ');
	const counts = `${fluency.spoken_answers} spoken, ${fluency.typed_answers} typed`;
	return {
		metrics: [
			{ label: 'Pace', value: `${Math.round(fluency.words_per_minute)} wpm` },
			{ label: 'Pauses', value: percent(fluency.pause_ratio) },
			{ label: 'Fillers', value: percent(fluency.filler_rate) },
			{ label: 'Clarity', value: percent(fluency.transcript_confidence) }
		],
		counts: languages ? `${counts} · ${languages}` : counts
	};
}

/**
 * Why `<audio>` failed. Media errors carry no HTTP status, so ask the BFF route for one byte:
 * a 410 means retention deleted the recording after the page loaded.
 */
export async function recordingFailure(
	src: string,
	fetcher: typeof fetch
): Promise<'deleted' | 'error'> {
	try {
		const res = await fetcher(src, { headers: { Range: 'bytes=0-0' } });
		return res.status === 410 ? 'deleted' : 'error';
	} catch {
		return 'error';
	}
}
