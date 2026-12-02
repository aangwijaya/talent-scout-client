import { render } from 'svelte/server';
import { describe, expect, it } from 'vitest';
import RunNotices from './RunNotices.svelte';

const base = { connection: null, reconnecting: false, onreconnect: () => {}, runError: null };

describe('run notices', () => {
	it('renders connection lost as a warning Notice with Reconnect', () => {
		const body = render(RunNotices, {
			props: { ...base, connection: 'Connection lost after event #12.' }
		}).body;
		expect(body).toMatch(/data-notice="warning"[\s\S]*Connection lost after event #12\./);
		expect(body).toMatch(/<button[^>]*>[\s\S]*?Reconnect/);
		expect(body).not.toContain('data-notice="danger"');
	});

	it('renders the run failure as a danger Notice naming the error', () => {
		const body = render(RunNotices, {
			props: { ...base, runError: 'planner_failed' }
		}).body.replace(/\s+/g, ' ');
		expect(body).toMatch(/data-notice="danger"[\s\S]*The run failed with/);
		expect(body).toMatch(/<code class="font-mono">planner_failed<\/code>/);
		expect(body).toContain('The steps after it were skipped.');
	});

	it('gives each message exactly one live region: both notices are alerts, unwrapped', () => {
		const lost = render(RunNotices, {
			props: { ...base, connection: 'Connection lost after event #12.' }
		}).body;
		expect(lost.match(/role="/g)).toEqual(['role="']);
		expect(lost).toMatch(/role="alert"[^>]*data-notice="warning"/);

		const failed = render(RunNotices, { props: { ...base, runError: 'planner_failed' } }).body;
		expect(failed.match(/role="/g)).toEqual(['role="']);
		expect(failed).toMatch(/role="alert"[^>]*data-notice="danger"/);
	});

	it('renders nothing when the stream is fine and the run did not fail', () => {
		expect(render(RunNotices, { props: base }).body).not.toContain('data-notice');
	});
});
