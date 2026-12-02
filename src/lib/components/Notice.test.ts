import { createRawSnippet } from 'svelte';
import { render } from 'svelte/server';
import { describe, expect, it } from 'vitest';
import Notice from './Notice.svelte';

const children = createRawSnippet(() => ({ render: () => '<span>Changes saved.</span>' }));

function notice(props: Record<string, unknown>) {
	return render(Notice, { props: { children, ...props } as never }).body;
}

describe('Notice', () => {
	it.each([
		['info', 'bg-wash', 'info', 'text-brand-strong', 'status'],
		['success', 'bg-success-tint', 'check', 'text-success-text', 'status'],
		['warning', 'bg-warning-tint', 'triangle-alert', 'text-warning-text', 'status'],
		['danger', 'bg-danger-tint', 'triangle-alert', 'text-danger-text', 'alert'],
		['neutral', 'bg-subtle', 'info', 'text-muted', 'status'],
		['ai', 'bg-ai-tint', 'sparkles', 'text-ai-text', 'status']
	] as const)('%s: %s fill, %s icon in %s, role=%s', (variant, fill, icon, iconColor, role) => {
		const body = notice({ variant });
		expect(body).toContain(`role="${role}"`);
		expect(body).toContain(fill);
		expect(body).toMatch(new RegExp(`lucide-${icon} [^"]*${iconColor}`));
		expect(body).toContain('text-ink');
		expect(body).toContain('rounded-card');
		expect(body).toContain('Changes saved.');
	});

	it('defaults to info', () => {
		expect(notice({})).toContain('bg-wash');
	});

	it('renders the optional action as a button after the message', () => {
		const body = notice({ variant: 'danger', action: { label: 'Try again', onclick: () => {} } });
		expect(body).toMatch(/Changes saved\.[\s\S]*<button[^>]*>[\s\S]*Try again/);
	});

	it('renders a link action when the action has an href', () => {
		const body = notice({ action: { label: 'Open', href: '/dashboard/jobs' } });
		expect(body).toMatch(/<a[^>]*href="\/dashboard\/jobs"[^>]*>[\s\S]*Open/);
	});

	it('takes a role override, so a warning can be the one alert for its message', () => {
		const body = notice({ variant: 'warning', role: 'alert' });
		expect(body).toContain('role="alert"');
		expect(body).not.toContain('role="status"');
	});

	it('shows a loading action as a busy, disabled button with a spinner', () => {
		const body = notice({ action: { label: 'Reconnecting…', onclick: () => {}, loading: true } });
		expect(body).toMatch(/<button[^>]*disabled[^>]*aria-busy="true"/);
		expect(body).toContain('lucide-loader');
	});

	it('has no button without an action', () => {
		expect(notice({})).not.toContain('<button');
	});
});
