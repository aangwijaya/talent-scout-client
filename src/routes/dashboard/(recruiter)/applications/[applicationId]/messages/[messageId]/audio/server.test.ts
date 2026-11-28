import { isHttpError } from '@sveltejs/kit';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const event = vi.hoisted(() => ({
	fetch: vi.fn<typeof fetch>(),
	cookies: { delete: vi.fn() },
	getClientAddress: () => '203.0.113.7',
	url: new URL('http://app.test/dashboard/applications/a1/messages/m1/audio')
}));

vi.mock('$app/server', () => ({ getRequestEvent: () => event }));
vi.mock('$app/env/private', () => ({
	API_BASE_URL: 'http://api.test',
	BFF_SHARED_SECRET: 'bff-secret-value'
}));
vi.mock('$lib/server/api', async () => ({ api: (await import('$lib/server/api/real')).realApi }));

const { GET } = await import('./+server');

const TOKEN = 'recruiter-access-token';
const call = (headers: Record<string, string> = {}) =>
	GET({
		params: { applicationId: 'a1', messageId: 'm1' },
		request: new Request('http://app.test/x', { headers })
	} as never);

async function caught(promise: Promise<unknown>): Promise<unknown> {
	return promise.then(
		() => expect.unreachable('expected a rejection'),
		(error: unknown) => error
	);
}

function upstream(status: number, headers: Record<string, string>, body = 'opus-bytes') {
	return new Response(body, {
		status,
		headers: {
			...headers,
			// Headers the BFF must never pass on.
			'x-upstream-url': `http://api.test/api/v1/applications/a1/messages/m1/audio`,
			'set-cookie': `token=${TOKEN}`,
			authorization: `Bearer ${TOKEN}`
		}
	});
}

describe('GET application message audio', () => {
	beforeEach(() => event.fetch.mockReset());

	it('forwards Range and returns the 206 with its range headers and audio type', async () => {
		event.fetch.mockResolvedValue(
			upstream(206, {
				'content-type': 'audio/webm',
				'content-range': 'bytes 0-9/2048',
				'accept-ranges': 'bytes',
				'content-length': '10'
			})
		);
		const res = await call({ range: 'bytes=0-9' });

		const [url, init] = event.fetch.mock.calls[0];
		expect(url).toBe('http://api.test/api/v1/applications/a1/messages/m1/audio');
		expect(new Headers(init?.headers).get('range')).toBe('bytes=0-9');
		expect(new Headers(init?.headers).get('authorization')).toBeNull();

		expect(res.status).toBe(206);
		expect(res.headers.get('content-type')).toBe('audio/webm');
		expect(res.headers.get('content-range')).toBe('bytes 0-9/2048');
		expect(res.headers.get('accept-ranges')).toBe('bytes');
		expect(res.headers.get('content-length')).toBe('10');
		expect(res.headers.get('cache-control')).toBe('private, no-store');
		expect(await res.text()).toBe('opus-bytes');

		const sent = [...res.headers].map(([name, value]) => `${name}: ${value}`).join('\n');
		expect(sent).not.toContain('api.test');
		expect(sent).not.toContain(TOKEN);
		expect(res.headers.get('set-cookie')).toBeNull();
	});

	it('sends no Range upstream for a plain request and returns 200', async () => {
		event.fetch.mockResolvedValue(
			upstream(200, { 'content-type': 'audio/ogg', 'accept-ranges': 'bytes' })
		);
		const res = await call();
		expect(new Headers(event.fetch.mock.calls[0][1]?.headers).get('range')).toBeNull();
		expect(res.status).toBe(200);
		expect(res.headers.get('content-type')).toBe('audio/ogg');
		expect(res.headers.get('content-range')).toBeNull();
	});

	it('never passes on a non-audio content type', async () => {
		event.fetch.mockResolvedValue(upstream(200, { 'content-type': 'text/html' }));
		const res = await call();
		expect(res.headers.get('content-type')).toBe('application/octet-stream');
		expect(res.headers.get('x-content-type-options')).toBe('nosniff');
	});

	it.each([
		[404, 'not_found'],
		[410, 'recording_deleted']
	])('maps a %i to a SvelteKit error', async (status, code) => {
		event.fetch.mockResolvedValue(
			new Response(JSON.stringify({ error: { code, message: 'gone' } }), { status })
		);
		const err = await caught(Promise.resolve(call()));
		expect(isHttpError(err)).toBe(true);
		expect(isHttpError(err) && err.status).toBe(status);
		expect(JSON.stringify(err)).not.toContain('api.test');
	});
});
