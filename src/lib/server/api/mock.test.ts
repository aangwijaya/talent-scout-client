import { MOCK_PLANNER_FAILED_RUN_ID, MOCK_RUN_ID } from '$lib/mock';
import { describe, expect, it } from 'vitest';
import {
	MOCK_APPLICATION_IDS,
	MOCK_CLOSED_JOB_ID,
	MOCK_JOB_ID,
	MOCK_PASSWORD,
	MOCK_SPOKEN_JOB_ID,
	MOCK_TOKENS
} from './fixtures';
import { mockApi } from './mock';

const form = new FormData();

describe('mockApi', () => {
	it('accepts only the mock password', async () => {
		await expect(mockApi.login(MOCK_PASSWORD)).resolves.toHaveProperty('access_token');
		await expect(mockApi.login('wrong')).rejects.toMatchObject({
			status: 401,
			code: 'unauthorized'
		});
	});

	it('runs the apply path and its contract errors', async () => {
		await expect(mockApi.apply(MOCK_JOB_ID, form)).resolves.toMatchObject({ status: 'invited' });
		await expect(mockApi.apply(MOCK_CLOSED_JOB_ID, form)).rejects.toMatchObject({
			status: 409,
			code: 'invalid_state'
		});
		await expect(mockApi.apply('missing', form)).rejects.toMatchObject({ code: 'not_found' });
	});

	it('still shows a closed job on the public endpoint', async () => {
		await expect(mockApi.getPublicJob(MOCK_CLOSED_JOB_ID)).resolves.toMatchObject({
			status: 'closed'
		});
	});

	it('filters applicants by status', async () => {
		const { items } = await mockApi.listApplications(MOCK_JOB_ID, { status: 'review' });
		expect(items.length).toBeGreaterThan(0);
		expect(items.every(({ status }) => status === 'review')).toBe(true);
	});

	it("lists only the job's own applicants", async () => {
		const { items } = await mockApi.listApplications(MOCK_JOB_ID);
		expect(items.length).toBeGreaterThan(0);
		expect(items.every(({ job_id }) => job_id === MOCK_JOB_ID)).toBe(true);
		const spoken = await mockApi.listApplications(MOCK_SPOKEN_JOB_ID);
		expect(spoken.items).toEqual([]);
	});

	it('maps session tokens to the contract states', async () => {
		await expect(mockApi.getSession(MOCK_TOKENS.invited)).resolves.toMatchObject({
			status: 'invited',
			deadline_at: null
		});
		await expect(mockApi.getSession(MOCK_TOKENS.expired)).rejects.toMatchObject({
			status: 410,
			code: 'session_expired'
		});
		await expect(mockApi.getSession(MOCK_TOKENS.completed)).rejects.toMatchObject({
			status: 410,
			code: 'session_completed'
		});
		await expect(mockApi.getSession('missing')).rejects.toMatchObject({
			status: 404,
			code: 'session_not_found'
		});
	});

	it('starts an invited session once, with a deadline in the future', async () => {
		const session = await mockApi.startSession(MOCK_TOKENS.invited);
		expect(session.status).toBe('active');
		expect(Date.parse(session.deadline_at ?? '')).toBeGreaterThan(Date.now());
		await expect(mockApi.startSession(MOCK_TOKENS.active)).rejects.toMatchObject({
			status: 409,
			code: 'session_already_started'
		});
	});

	it('allows a decision only from review onwards, without storing it', async () => {
		const decided = await mockApi.decide(MOCK_APPLICATION_IDS.review, { decision: 'reject' });
		expect(decided.status).toBe('rejected');
		const { application } = await mockApi.getApplication(MOCK_APPLICATION_IDS.review);
		expect(application.status).toBe('review');
		await expect(
			mockApi.decide(MOCK_APPLICATION_IDS.invited, { decision: 'shortlist' })
		).rejects.toMatchObject({ status: 409, code: 'invalid_state' });
	});

	it('issues invites only for invited sessions or failed applications', async () => {
		await expect(mockApi.resendInvite(MOCK_APPLICATION_IDS.invited)).resolves.toHaveProperty(
			'invite_url'
		);
		await expect(mockApi.resendInvite(MOCK_APPLICATION_IDS.failed)).resolves.toHaveProperty(
			'invite_url'
		);
		await expect(mockApi.resendInvite(MOCK_APPLICATION_IDS.review)).rejects.toMatchObject({
			status: 409,
			code: 'invalid_state'
		});
	});

	it('builds public links on the production domain', async () => {
		const origin = 'https://talentscout-id.vercel.app/';
		const { items } = await mockApi.listJobs();
		expect(items.length).toBeGreaterThan(0);
		for (const job of items) expect(job.apply_url.startsWith(origin)).toBe(true);
		const { invite_url } = await mockApi.resendInvite(MOCK_APPLICATION_IDS.invited);
		expect(invite_url?.startsWith(origin)).toBe(true);
	});

	it('reports run snapshots that match their replay data', async () => {
		await expect(mockApi.getGraphRun(MOCK_RUN_ID)).resolves.toMatchObject({ status: 'succeeded' });
		const failed = await mockApi.getGraphRun(MOCK_PLANNER_FAILED_RUN_ID);
		expect(failed.status).toBe('failed');
		expect(failed.nodes.find(({ id }) => id === 'interviewer')?.status).toBe('skipped');
		await expect(mockApi.getGraphRun('missing')).rejects.toMatchObject({ code: 'not_found' });
	});

	it('demos a "likely" authenticity card with entry lines on the scored answers', async () => {
		const detail = await mockApi.getApplication(MOCK_APPLICATION_IDS.review);
		expect(detail.authenticity?.level).toBe('likely');
		expect(detail.authenticity?.reasons.length).toBeGreaterThan(0);
		const answers = detail.messages.filter(({ role }) => role === 'applicant');
		expect(answers.length).toBeGreaterThan(0);
		expect(answers.every(({ entry }) => entry !== null)).toBe(true);
		const succeeded = await mockApi.getGraphRun(MOCK_RUN_ID);
		expect(succeeded.nodes.find(({ id }) => id === 'authenticity')?.status).toBe('succeeded');
	});

	it('serves a PDF and has no SSE URL', async () => {
		const cv = await mockApi.getCv(MOCK_APPLICATION_IDS.review);
		expect(cv.headers.get('Content-Type')).toBe('application/pdf');
		expect(mockApi.sseBaseUrl()).toBeNull();
	});

	it('demos a voice review: mode per answer, a spoken recording and the fluency card', async () => {
		const detail = await mockApi.getApplication(MOCK_APPLICATION_IDS.voice);
		expect(detail.fluency).toMatchObject({ spoken_answers: 3, typed_answers: 1 });
		const answers = detail.messages.filter(({ role }) => role === 'applicant');
		expect(answers.map(({ entry }) => entry?.mode)).toEqual([
			'spoken',
			'typed',
			'spoken',
			'spoken'
		]);
		expect(answers.map(({ audio }) => audio?.status)).toEqual([
			'available',
			undefined,
			'deleted',
			'not_stored'
		]);
		expect(answers[1].entry?.fallback_reason).toBe('chose_text');
	});

	it('streams a spoken answer with byte ranges', async () => {
		const detail = await mockApi.getApplication(MOCK_APPLICATION_IDS.voice);
		const spoken = detail.messages.find(({ audio }) => audio?.status === 'available');
		if (!spoken) throw new Error('no spoken answer');
		const whole = await mockApi.getMessageAudio(detail.application.id, spoken.id);
		expect(whole.status).toBe(200);
		expect(whole.headers.get('Accept-Ranges')).toBe('bytes');
		const size = (await whole.arrayBuffer()).byteLength;
		expect(whole.headers.get('Content-Length')).toBe(String(size));

		const part = await mockApi.getMessageAudio(detail.application.id, spoken.id, 'bytes=0-9');
		expect(part.status).toBe(206);
		expect(part.headers.get('Content-Range')).toBe(`bytes 0-9/${size}`);
		expect((await part.arrayBuffer()).byteLength).toBe(10);
		const tail = await mockApi.getMessageAudio(detail.application.id, spoken.id, 'bytes=4-');
		expect(tail.headers.get('Content-Range')).toBe(`bytes 4-${size - 1}/${size}`);
	});

	it('answers 404 for a typed answer and 410 for a recording that is gone', async () => {
		const detail = await mockApi.getApplication(MOCK_APPLICATION_IDS.voice);
		const typed = detail.messages.find(({ entry }) => entry?.mode === 'typed');
		await expect(
			mockApi.getMessageAudio(detail.application.id, typed?.id ?? '')
		).rejects.toMatchObject({ status: 404, code: 'not_found' });
		const gone = await mockApi.getApplication(MOCK_APPLICATION_IDS.voiceDeleted);
		const deleted = gone.messages.find(({ audio }) => audio?.status === 'deleted');
		await expect(
			mockApi.getMessageAudio(gone.application.id, deleted?.id ?? '')
		).rejects.toMatchObject({ status: 410, code: 'recording_deleted' });
	});

	it('runs a voice session: consent on start, a fake transcript sent as the answer', async () => {
		const invited = await mockApi.getSession(MOCK_TOKENS.voiceInvited);
		expect(invited.voice).toMatchObject({ recording_consent: null, max_answer_seconds: 120 });
		expect((await mockApi.getSession(MOCK_TOKENS.invited)).voice).toBeNull();
		const started = await mockApi.startSession(MOCK_TOKENS.voiceInvited, false);
		expect(started.voice?.recording_consent).toBe(false);
		const audio = new FormData();
		audio.set('audio', new File([new Uint8Array(4)], 'answer.webm', { type: 'audio/webm' }));
		const upload = await mockApi.uploadAudio(MOCK_TOKENS.voiceActive, audio);
		expect(upload.transcript.length).toBeGreaterThan(0);
		const { message } = await mockApi.sendMessage(MOCK_TOKENS.voiceActive, {
			audio_id: upload.audio_id
		});
		expect(message.content).toBe(upload.transcript);
	});

	it('refuses an upload for a text session', async () => {
		await expect(mockApi.uploadAudio(MOCK_TOKENS.active, new FormData())).rejects.toMatchObject({
			status: 409,
			code: 'invalid_state'
		});
	});
});
