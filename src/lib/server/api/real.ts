import { API_BASE_URL, BFF_SHARED_SECRET } from '$app/env/private';
import { getRequestEvent } from '$app/server';
import { setClientIpHeaders } from '../client-ip';
import { redirectToLogin } from '../guards';
import { clearSessionCookie } from '../session';
import { API_ERROR_CODES, ApiError, type ApiErrorCode, type TalentScoutApi } from './types';

function isApiErrorCode(code: unknown): code is ApiErrorCode {
	return API_ERROR_CODES.some((known) => known === code);
}

async function toApiError(res: Response): Promise<ApiError> {
	const body: unknown = await res.json().catch(() => null);
	const error = typeof body === 'object' && body !== null && 'error' in body ? body.error : null;
	if (typeof error === 'object' && error !== null && 'code' in error && 'message' in error) {
		const { code, message } = error;
		if (isApiErrorCode(code) && typeof message === 'string') {
			const details =
				'details' in error && typeof error.details === 'object'
					? (error.details as Record<string, unknown> | null)
					: null;
			return new ApiError(res.status, code, message, details, retryAfter(res));
		}
	}
	return new ApiError(res.status, 'internal_error', 'The API returned an unexpected response');
}

function retryAfter(res: Response): number | null {
	const value = res.headers.get('retry-after')?.trim();
	const seconds = value ? Number(value) : NaN;
	return Number.isFinite(seconds) && seconds >= 0 ? seconds : null;
}

function apiUrl(path: string): string {
	if (!API_BASE_URL) throw new Error('API_BASE_URL is not set');
	return `${API_BASE_URL}/api/v1${path}`;
}

async function send(path: string, init?: RequestInit, redirectOn401 = true): Promise<Response> {
	const event = getRequestEvent();
	const url = apiUrl(path);
	const headers = new Headers(init?.headers);
	setClientIpHeaders(headers, event, BFF_SHARED_SECRET);
	let res: Response;
	try {
		res = await event.fetch(url, { ...init, headers });
	} catch {
		throw new ApiError(502, 'internal_error', 'The API could not be reached');
	}
	if (res.ok) return res;
	if (res.status === 401 && redirectOn401) {
		clearSessionCookie(event.cookies);
		redirectToLogin(event.url, { sessionEnded: true });
	}
	throw await toApiError(res);
}

async function getJson<T>(path: string): Promise<T> {
	return (await send(path)).json();
}

function jsonInit(body: unknown, method = 'POST'): RequestInit {
	return {
		method,
		headers: { 'Content-Type': 'application/json' },
		body: JSON.stringify(body)
	};
}

async function postJson<T>(path: string, body?: unknown): Promise<T> {
	const init = body === undefined ? { method: 'POST' } : jsonInit(body);
	return (await send(path, init)).json();
}

const seg = encodeURIComponent;

export const realApi: TalentScoutApi = {
	login: async (password) => (await send('/auth/login', jsonInit({ password }), false)).json(),
	mintSseToken: (runId) => postJson('/auth/sse-token', { run_id: runId }),

	listJobs: () => getJson('/jobs'),
	getJob: (jobId) => getJson(`/jobs/${seg(jobId)}`),
	getPublicJob: (jobId) => getJson(`/jobs/${seg(jobId)}/public`),
	createJob: (job) => postJson('/jobs', job),
	updateJob: async (jobId, patch) =>
		(await send(`/jobs/${seg(jobId)}`, jsonInit(patch, 'PATCH'))).json(),
	suggestRubric: (input) => postJson('/jobs/rubric-suggestion', input),

	apply: async (jobId, form) =>
		(await send(`/jobs/${seg(jobId)}/applications`, { method: 'POST', body: form })).json(),
	listApplications: (jobId, query) => {
		const search = query?.status ? `?status=${seg(query.status)}` : '';
		return getJson(`/jobs/${seg(jobId)}/applications${search}`);
	},
	getApplication: (id) => getJson(`/applications/${seg(id)}`),
	getCv: (id) => send(`/applications/${seg(id)}/cv`),
	getMessageAudio: (id, messageId, range) =>
		send(
			`/applications/${seg(id)}/messages/${seg(messageId)}/audio`,
			range ? { headers: { Range: range } } : undefined
		),
	decide: (id, decision) => postJson(`/applications/${seg(id)}/decision`, decision),
	resendInvite: (id) => postJson(`/applications/${seg(id)}/resend-invite`),

	getSession: (token) => getJson(`/sessions/${seg(token)}`),
	startSession: (token, recordingConsent) =>
		postJson(
			`/sessions/${seg(token)}/start`,
			recordingConsent === undefined ? undefined : { recording_consent: recordingConsent }
		),
	listMessages: (token) => getJson(`/sessions/${seg(token)}/messages`),
	sendMessage: (token, body) => postJson(`/sessions/${seg(token)}/messages`, body),
	uploadAudio: async (token, form) =>
		(await send(`/sessions/${seg(token)}/audio`, { method: 'POST', body: form })).json(),
	retrySession: (token) => postJson(`/sessions/${seg(token)}/retry`),

	getGraphRun: (runId) => getJson(`/graph-runs/${seg(runId)}`),

	sseBaseUrl: () => apiUrl('')
};
