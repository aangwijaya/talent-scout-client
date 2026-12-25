import { render } from 'svelte/server';
import { describe, expect, it, vi } from 'vitest';

vi.mock('$app/forms', () => ({ enhance: () => ({}) }));

const { default: Input } = await import('./Input.svelte');
const { default: LoginForm } = await import('./LoginForm.svelte');

const classes = (body: string, tag: string) =>
	body.match(new RegExp(`<${tag}[^>]*? class="([^"]*)"`))?.[1].split(' ') ?? [];

// Login relies on the default look and overrides only its height, corners and colours. A changed
// default restyles Login, so change both on purpose.
const DEFAULT_FIELD =
	'w-full border bg-card text-base outline-hidden placeholder:text-helper disabled:cursor-not-allowed disabled:bg-subtle disabled:text-helper rounded-input p-3 focus:ring-2 focus:ring-focus';

describe('Input', () => {
	it('keeps the default look that Login builds on', () => {
		const { body } = render(Input, { props: { label: 'Name' } });
		expect(classes(body, 'input')).toEqual([...DEFAULT_FIELD.split(' '), 'border-line-strong']);
		expect(classes(body, 'label')).toEqual(['font-medium']);
	});

	it('gives Login the default look', () => {
		const { body } = render(LoginForm, { props: { onresult: () => {} } });
		expect(classes(body, 'input')).toEqual(expect.arrayContaining(DEFAULT_FIELD.split(' ')));
		expect(classes(body, 'label')).toEqual(['font-medium']);
	});

	it('changes only for the Swiss look', () => {
		const { body } = render(Input, { props: { label: 'Name', look: 'swiss' } });
		expect(classes(body, 'input')).toContain('h-[47px]');
		expect(classes(body, 'input')).not.toContain('rounded-input');
	});
});
