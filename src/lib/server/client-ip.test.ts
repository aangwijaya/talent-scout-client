import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { setClientIpHeaders } from './client-ip';

const client = { getClientAddress: () => '203.0.113.7' };

describe('setClientIpHeaders', () => {
	it('replaces browser values with the client address and the secret', () => {
		const headers = new Headers({ 'x-forwarded-for': '6.6.6.6', 'x-bff-secret': 'forged' });
		setClientIpHeaders(headers, client, 'bff-secret-value');
		expect(headers.get('x-forwarded-for')).toBe('203.0.113.7');
		expect(headers.get('x-bff-secret')).toBe('bff-secret-value');
	});

	it('drops a forged secret when none is configured', () => {
		const headers = new Headers({ 'x-bff-secret': 'forged' });
		setClientIpHeaders(headers, client, undefined);
		expect(headers.get('x-bff-secret')).toBeNull();
	});

	it("forwards the Cloudflare adapter's CF-Connecting-IP client address", () => {
		const workerPath = fileURLToPath(
			new URL('../../../node_modules/@sveltejs/adapter-cloudflare/files/worker.js', import.meta.url)
		);
		const worker = readFileSync(workerPath, 'utf8');
		expect(worker).toMatch(
			/getClientAddress\(\)\s*\{\s*return[^;]*req\.headers\.get\('cf-connecting-ip'\)/
		);

		const request = new Request('https://app.test/apply/job', {
			headers: { 'cf-connecting-ip': '198.51.100.42' }
		});
		const event = {
			getClientAddress: () => request.headers.get('cf-connecting-ip') ?? ''
		};
		const headers = new Headers({ 'x-forwarded-for': '6.6.6.6' });
		setClientIpHeaders(headers, event, 'bff-secret-value');
		expect(headers.get('x-forwarded-for')).toBe('198.51.100.42');
	});
});
