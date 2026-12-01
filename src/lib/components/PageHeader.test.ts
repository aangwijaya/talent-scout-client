import { createRawSnippet } from 'svelte';
import { render } from 'svelte/server';
import { describe, expect, it } from 'vitest';
import PageHeader from './PageHeader.svelte';

const crumbs = [{ label: 'Jobs', href: '/dashboard/jobs' }, { label: 'Senior Backend Engineer' }];

describe('PageHeader', () => {
	it('renders the breadcrumb links in brand-strong 600 with one muted "/" separator', () => {
		const body = render(PageHeader, { props: { crumbs, title: 'Senior Backend Engineer' } }).body;
		expect(body).toContain('aria-label="Breadcrumb"');
		const link = body.match(/<a[^>]*>Jobs<\/a>/)?.[0] ?? '';
		expect(link).toContain('href="/dashboard/jobs"');
		expect(link).toContain('text-brand-strong');
		expect(link).toContain('font-semibold');
		expect(link).toContain('focus-visible:ring-focus');
		const separators = body.match(/<span[^>]*>\/<\/span>/g) ?? [];
		expect(separators).toHaveLength(1);
		expect(separators[0]).toContain('aria-hidden="true"');
		expect(separators[0]).toContain('text-muted');
		expect(body).toMatch(/aria-current="page"[^>]*>Senior Backend Engineer</);
	});

	it('shows the title as a 24px heading, the meta line and the actions', () => {
		const actions = createRawSnippet(() => ({ render: () => '<button>Edit job</button>' }));
		const body = render(PageHeader, {
			props: { crumbs, title: 'Senior Backend Engineer', meta: '12 applicants · Open', actions }
		}).body;
		expect(body).toMatch(/<h1[^>]*text-heading-sm[^>]*>Senior Backend Engineer<\/h1>/);
		expect(body).toMatch(/<p[^>]*text-muted[^>]*>12 applicants · Open<\/p>/);
		expect(body).toContain('<button>Edit job</button>');
	});

	it('has no breadcrumb nav without crumbs', () => {
		const body = render(PageHeader, { props: { title: 'Jobs' } }).body;
		expect(body).not.toContain('Breadcrumb');
	});
});
