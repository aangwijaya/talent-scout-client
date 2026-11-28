import { mockMessages } from '$lib/mock';
import {
	MOCK_ACCESS_TOKEN,
	MOCK_APPLICATION_IDS,
	MOCK_PASSWORD,
	MOCK_TOKENS,
	MOCK_TRANSCRIPT,
	applications,
	graphRunSnapshot,
	jobs,
	publicJobs,
	suggestedRubric
} from './fixtures';
import {
	ApiError,
	type ApplicationDetail,
	type SessionInfo,
	type TalentScoutApi,
	type VoiceSession
} from './types';

const MINUTE_MS = 60_000;
const MAX_MINUTES = 15;

function inMs(ms: number): string {
	return new Date(Date.now() + ms).toISOString();
}

function notFound(): ApiError {
	return new ApiError(404, 'not_found', 'Not found');
}

function findApplication(id: string): ApplicationDetail {
	const found = applications.find((detail) => detail.application.id === id);
	if (!found) throw notFound();
	return found;
}

const VOICE_TOKENS: readonly string[] = [
	MOCK_TOKENS.voiceInvited,
	MOCK_TOKENS.voiceActive,
	MOCK_TOKENS.voiceLowBudget,
	MOCK_TOKENS.voiceBudgetRefused
];
const ACTIVE_TOKENS: readonly string[] = [MOCK_TOKENS.active, MOCK_TOKENS.voiceActive];

function voiceFor(token: string, recordingConsent: boolean | null): VoiceSession | null {
	if (!VOICE_TOKENS.includes(token)) return null;
	return {
		max_answer_seconds: 120,
		max_total_seconds: 1200,
		used_seconds: token === MOCK_TOKENS.voiceLowBudget ? 1199 : 0,
		recording_consent: recordingConsent
	};
}

function sessionFor(token: string): SessionInfo {
	const active = ACTIVE_TOKENS.includes(token);
	const base = active ? activeSession() : sessionBase();
	return { ...base, voice: voiceFor(token, active ? true : null) };
}

function activeSession(): SessionInfo {
	const now = Date.now();
	return {
		...sessionBase(),
		status: 'active',
		started_at: new Date(now).toISOString(),
		deadline_at: new Date(now + MAX_MINUTES * MINUTE_MS).toISOString(),
		topic_count: 1,
		question_count: 1,
		current_topic: { position: 1, title: 'State management', total: 1 }
	};
}

function sessionBase(): SessionInfo {
	return {
		status: 'invited',
		job_title: jobs[0].title,
		applicant_name: 'Rani Putri',
		expires_at: inMs(7 * 24 * 60 * MINUTE_MS),
		started_at: null,
		deadline_at: null,
		max_minutes: MAX_MINUTES,
		topic_count: null,
		question_count: 0,
		max_questions: 15,
		current_topic: null,
		voice: null
	};
}

/** Applies the session-token errors shared by every `/sessions/{token}` endpoint. */
function requireLiveToken(token: string): void {
	if (token === MOCK_TOKENS.expired) {
		throw new ApiError(410, 'session_expired', 'This session link has expired');
	}
	if (token === MOCK_TOKENS.completed) {
		throw new ApiError(410, 'session_completed', 'This session has already finished');
	}
	if (
		token !== MOCK_TOKENS.invited &&
		token !== MOCK_TOKENS.active &&
		!VOICE_TOKENS.includes(token)
	) {
		throw new ApiError(404, 'session_not_found', 'Session not found');
	}
}

/**
 * Stateless on purpose: no request or user state at module level, so a write returns the new
 * state without storing it, and the next read returns the fixture again.
 */
export const mockApi: TalentScoutApi = {
	login: async (password) => {
		if (password !== MOCK_PASSWORD) throw new ApiError(401, 'unauthorized', 'Wrong password');
		return { access_token: MOCK_ACCESS_TOKEN, expires_at: inMs(12 * 60 * MINUTE_MS) };
	},
	mintSseToken: async (runId) => {
		if (!graphRunSnapshot(runId)) throw notFound();
		return { sse_token: 'mock-sse-token', expires_at: inMs(MINUTE_MS) };
	},

	listJobs: async () => ({ items: jobs, next_cursor: null }),
	getJob: async (jobId) => {
		const job = jobs.find(({ id }) => id === jobId);
		if (!job) throw notFound();
		return job;
	},
	// Nothing is stored, so a created job reuses the seeded id: the redirect to its page then works.
	createJob: async (job) => ({
		...jobs[0],
		...job,
		status: job.status ?? 'open',
		application_count: 0,
		updated_at: new Date().toISOString()
	}),
	updateJob: async (jobId, patch) => {
		const job = jobs.find(({ id }) => id === jobId);
		if (!job) throw notFound();
		if (patch.rubric && job.application_count > 0) {
			throw new ApiError(409, 'invalid_state', 'The rubric is locked once a job has applications');
		}
		return { ...job, ...patch, updated_at: new Date().toISOString() };
	},
	suggestRubric: async () => ({
		rubric: suggestedRubric,
		spoken_english_required: true,
		spoken_english_reason: 'The role works with an international team on daily calls.'
	}),
	getPublicJob: async (jobId) => {
		const job = publicJobs.find(({ id }) => id === jobId);
		if (!job) throw notFound();
		return job;
	},

	apply: async (jobId) => {
		const job = publicJobs.find(({ id }) => id === jobId);
		if (!job) throw notFound();
		if (job.status === 'closed') throw new ApiError(409, 'invalid_state', 'This job is closed');
		return {
			application_id: MOCK_APPLICATION_IDS.invited,
			status: 'invited',
			message: 'Thanks! Your application was received. The recruiter will send your screening link.'
		};
	},
	listApplications: async (jobId, query) => {
		if (!jobs.some(({ id }) => id === jobId)) throw notFound();
		const items = applications
			.map((detail) => detail.application)
			.filter(({ job_id }) => job_id === jobId)
			.filter(({ status }) => !query?.status || status === query.status);
		return { items, next_cursor: null };
	},
	getApplication: async (id) => findApplication(id),
	getCv: async (id) => {
		findApplication(id);
		return new Response('%PDF-1.4 mock CV', { headers: { 'Content-Type': 'application/pdf' } });
	},
	decide: async (id, { decision }) => {
		const { application } = findApplication(id);
		if (!['review', 'shortlisted', 'rejected'].includes(application.status)) {
			throw new ApiError(409, 'invalid_state', 'This application is not ready for a decision');
		}
		return { ...application, status: decision === 'shortlist' ? 'shortlisted' : 'rejected' };
	},
	resendInvite: async (id) => {
		const { application, session } = findApplication(id);
		if (application.status !== 'failed' && session?.status !== 'invited') {
			throw new ApiError(409, 'invalid_state', 'This application cannot get a new invite');
		}
		return {
			session_id: crypto.randomUUID(),
			expires_at: inMs(7 * 24 * 60 * MINUTE_MS),
			invite_url: `https://talentscout-id.vercel.app/s/${MOCK_TOKENS.invited}`
		};
	},

	getSession: async (token) => {
		requireLiveToken(token);
		return sessionFor(token);
	},
	startSession: async (token, recordingConsent) => {
		requireLiveToken(token);
		if (ACTIVE_TOKENS.includes(token)) {
			throw new ApiError(409, 'session_already_started', 'This session has already started');
		}
		const voice = voiceFor(token, recordingConsent ?? null);
		if (voice && recordingConsent === undefined) {
			throw new ApiError(400, 'validation_failed', 'recording_consent is required');
		}
		return { ...activeSession(), voice };
	},
	listMessages: async (token) => {
		requireLiveToken(token);
		return { items: ACTIVE_TOKENS.includes(token) ? mockMessages.slice(0, 1) : [] };
	},
	sendMessage: async (token, body) => {
		requireLiveToken(token);
		return {
			message: {
				id: crypto.randomUUID(),
				role: 'applicant',
				kind: 'answer',
				topic_id: mockMessages[0].topic_id,
				content: 'content' in body ? body.content : MOCK_TRANSCRIPT,
				created_at: new Date().toISOString()
			},
			awaiting: 'assistant'
		};
	},
	uploadAudio: async (token, form) => {
		requireLiveToken(token);
		if (!VOICE_TOKENS.includes(token)) {
			throw new ApiError(409, 'invalid_state', 'This is not a voice session');
		}
		if (token === MOCK_TOKENS.voiceBudgetRefused) {
			throw new ApiError(409, 'audio_budget_exceeded', 'No recording time left');
		}
		const audio = form.get('audio');
		const bytes = audio instanceof Blob ? audio.size : 0;
		return {
			audio_id: crypto.randomUUID(),
			transcript: MOCK_TRANSCRIPT,
			language: 'en',
			// About what a 32 kbit/s recording of this size lasts.
			duration_ms: Math.max(1000, Math.round(bytes / 4)),
			stored: true
		};
	},
	retrySession: async (token) => {
		requireLiveToken(token);
		return { status: 'retrying' };
	},

	getGraphRun: async (runId) => {
		const run = graphRunSnapshot(runId);
		if (!run) throw notFound();
		return run;
	},

	sseBaseUrl: () => null
};
