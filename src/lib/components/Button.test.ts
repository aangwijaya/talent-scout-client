import { createRawSnippet, type Component } from 'svelte';
import { render } from 'svelte/server';
import { describe, expect, it } from 'vitest';
import ButtonComponent from './Button.svelte';

// Button's props are a button | link union that TypeScript can't spread into here.
const Button = ButtonComponent as unknown as Component<Record<string, unknown>>;
const children = createRawSnippet(() => ({ render: () => '<span>Label</span>' }));

function html(props: Record<string, unknown>) {
	return render(Button, { props: { children, ...props } }).body;
}

function tag(props: Record<string, unknown>) {
	return html(props).match(/<(button|a)[^>]*>/)?.[0] ?? '';
}

function classes(t: string) {
	return t.match(/class="([^"]+)"/)?.[1].split(/\s+/) ?? [];
}

describe('Button', () => {
	it('uses a Swiss outline, paper fill and ink text for secondary actions', () => {
		expect(classes(tag({ variant: 'secondary' }))).toEqual(
			expect.arrayContaining(['border-swiss-line-strong', 'bg-swiss-card', 'text-swiss-ink'])
		);
	});

	it('fills the primary button with brand-strong and white text', () => {
		const t = tag({ variant: 'primary' });
		expect(t).toContain('bg-swiss-brand-strong');
		expect(t).toContain('text-swiss-card');
	});

	it('gives the ai variant the ai tint, ai text and a sparkles icon', () => {
		const t = tag({ variant: 'ai' });
		expect(t).toContain('bg-ai-tint');
		expect(t).toContain('text-ai-text');
		expect(html({ variant: 'ai' })).toContain('lucide-sparkles ');
	});

	it('draws the ghost variant without a border or fill', () => {
		const t = tag({ variant: 'ghost' });
		expect(t).toContain('border-transparent');
		expect(t).toContain('bg-transparent');
		expect(t).toContain('text-muted');
	});

	it('draws the brand ghost variant in brand-strong without a border or fill', () => {
		const t = tag({ variant: 'ghost-brand' });
		expect(t).toContain('border-transparent');
		expect(t).toContain('bg-transparent');
		expect(t).toContain('text-brand-strong');
		expect(t).not.toMatch(/\stext-muted\b/);
	});

	it('makes cta the 48px landing action', () => {
		const t = tag({ size: 'cta' });
		expect(t).toContain('h-12');
		expect(t).not.toContain('h-10');
	});

	it('makes lg the 52px main action with 16px 700 text', () => {
		const t = tag({ size: 'lg' });
		expect(t).toContain('h-13');
		expect(t).toContain('text-base');
		expect(t).toContain('font-bold');
	});

	it.each(['primary', 'secondary', 'neutral', 'destructive', 'ai', 'ghost', 'ghost-brand'])(
		'keeps md %s at 44px on every viewport',
		(variant) => {
			expect(classes(tag({ variant, size: 'md' })).filter((c) => /(^|:)h-/.test(c))).toEqual([
				'h-11'
			]);
		}
	);

	it('defaults to 44px, 600, never wraps, and shows a focus ring', () => {
		const t = tag({});
		expect(classes(t)).toContain('h-11');
		expect(t).toContain('font-semibold');
		expect(t).toContain('whitespace-nowrap');
		expect(classes(t)).toContain('focus-visible:ring-2');
		expect(t).toContain('focus-visible:ring-swiss-focus');
	});

	it('uses subtle and muted when disabled', () => {
		const t = tag({ disabled: true });
		expect(t).toContain('disabled:bg-subtle');
		expect(t).toContain('disabled:text-muted');
	});
});

it.each([
	{ variant: 'primary', href: '/dashboard/jobs' },
	{ variant: 'secondary' },
	{ variant: 'primary', loading: true },
	{ variant: 'secondary', disabled: true }
])('centers %o', (props) => {
	const t = tag(props);
	expect(t).toContain('items-center');
	expect(t).toContain('justify-center');
	expect(t).toContain('leading-none');
	expect(classes(t)).toContain('focus-visible:ring-2');
	expect(t).toContain('focus-visible:ring-swiss-focus');
	if (props.disabled || props.loading) {
		expect(t).toContain('disabled:bg-swiss-subtle');
		expect(t).toContain('disabled:text-swiss-muted');
		expect(t).toMatch(/\sdisabled(?:=""|\s|>)/);
		expect(classes(t)).toContain('disabled:border-swiss-line');
	}
	if (props.loading) {
		expect(t).toContain('aria-busy="true"');
		expect(html(props)).toContain('lucide-loader');
	}
});
