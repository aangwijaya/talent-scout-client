import { error } from '@sveltejs/kit';
import { api } from '$lib/server/api';
import { ApiError } from '$lib/server/api/types';
import { rethrowApiError } from '../../../../../api-error';
import type { RequestHandler } from './$types';

/** Only these upstream headers reach the browser; the rest may name the API. */
const PASSED = ['content-length', 'content-range', 'accept-ranges'];

/**
 * Streams a spoken answer from the API, so the recruiter's Bearer token never leaves the server.
 * The browser's `Range` goes upstream, so `<audio>` can seek.
 */
export const GET: RequestHandler = async ({ params, request }) => {
	try {
		const upstream = await api.getMessageAudio(
			params.applicationId,
			params.messageId,
			request.headers.get('range') ?? undefined
		);
		const type = upstream.headers.get('content-type') ?? '';
		const headers = new Headers({
			'Content-Type': type.startsWith('audio/') ? type : 'application/octet-stream',
			'Cache-Control': 'private, no-store',
			'X-Content-Type-Options': 'nosniff'
		});
		for (const name of PASSED) {
			const value = upstream.headers.get(name);
			if (value) headers.set(name, value);
		}
		return new Response(upstream.body, {
			status: upstream.status === 206 ? 206 : 200,
			headers
		});
	} catch (err) {
		if (err instanceof ApiError && err.status === 404) error(404, "This recording doesn't exist");
		if (err instanceof ApiError && err.status === 410) error(410, 'This recording was deleted');
		rethrowApiError(err);
	}
};
