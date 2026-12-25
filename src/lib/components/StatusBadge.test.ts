import { render } from 'svelte/server';
import { describe, expect, it } from 'vitest';
import StatusBadge from './StatusBadge.svelte';

// DESIGN.md §2.2: variant → tint fill and `-text` label (brand → wash / brand-strong).
const variants = {
	idle: ['bg-subtle', 'text-muted'],
	brand: ['bg-wash', 'text-brand-strong'],
	success: ['bg-success-tint', 'text-success-text'],
	danger: ['bg-danger-tint', 'text-danger-text'],
	warning: ['bg-warning-tint', 'text-warning-text'],
	ai: ['bg-ai-tint', 'text-ai-text'],
	skipped: ['border-dashed', 'text-muted']
} as const;

function badge(props: Record<string, unknown>, application = false) {
	return render(StatusBadge, {
		props: props as never,
		context: new Map([['applicationBadge', () => application]])
	}).body;
}

describe('StatusBadge', () => {
	it.each([
		['applied', 'Applied', 'idle'],
		['invited', 'Invited', 'idle'],
		['in_session', 'In interview', 'brand'],
		['scoring', 'Scoring', 'warning'],
		['review', 'Ready to review', 'brand'],
		['shortlisted', 'Shortlisted', 'success'],
		['rejected', 'Rejected', 'danger'],
		['failed', 'Failed', 'danger'],
		['open', 'Open', 'success'],
		['closed', 'Closed', 'idle']
	] as const)('retains the %s label and role', (status, label, variant) => {
		const roles = {
			idle: 'text-swiss-muted',
			brand: 'text-swiss-brand',
			success: 'text-swiss-success-text',
			danger: 'text-swiss-danger-text',
			warning: 'text-swiss-warning-text'
		};
		const body = badge({ status }, true);
		expect(body).toContain(label);
		expect(body).toContain(roles[variant]);
		expect(body).toContain('bg-current');
	});
	it.each([
		['needs_manual', 'Needs your review', 'triangle-alert', 'warning'],
		['advisory', 'Advisory', 'sparkles', 'ai'],
		['pending', 'Idle', 'circle', 'idle'],
		['idle', 'Idle', 'circle', 'idle'],
		['running', 'Running', 'loader', 'brand'],
		['succeeded', 'Passed', 'check', 'success'],
		['passed', 'Passed', 'check', 'success'],
		['failed', 'Failed', 'x', 'danger'],
		['retry', 'Retry', 'rotate-ccw', 'warning'],
		['skipped', 'Skipped', 'minus', 'skipped'],
		['gate', 'Your review', 'user-check', 'brand']
	] as const)(
		'shows node status %s as "%s" with the %s icon and the %s variant',
		(status, label, icon, variant) => {
			const body = badge({ status });
			expect(body).toContain(label);
			expect(body).toContain(`lucide-${icon} `);
			for (const cls of variants[variant]) expect(body).toContain(cls);
		}
	);

	it('never says "Succeeded"', () => {
		expect(badge({ status: 'succeeded' })).not.toContain('Succeeded');
	});

	it('uses the badge radius and caption 600; skipped is card with a dashed line-strong border', () => {
		const body = badge({ status: 'skipped' });
		expect(body).toContain('rounded-badge');
		expect(body).toContain('text-caption');
		expect(body).toContain('font-semibold');
		expect(body).toContain('border-line-strong');
		expect(body).toContain('bg-card');
	});

	it('replaces the label when one is given', () => {
		expect(badge({ status: 'retry', label: 'Retry 2/3' })).toContain('Retry 2/3');
	});

	it('spins only the running node icon', () => {
		expect(badge({ status: 'running' })).toContain('animate-spin');
		expect(badge({ status: 'in_session' })).not.toContain('animate-spin');
	});
});
