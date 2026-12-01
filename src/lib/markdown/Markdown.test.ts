import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const style =
	/<style>([\s\S]*?)<\/style>/.exec(
		readFileSync(new URL('./Markdown.svelte', import.meta.url), 'utf8')
	)?.[1] ?? '';

function rule(selector: string): string {
	const start = style.indexOf(`${selector} {`);
	if (start === -1) throw new Error(`no rule for ${selector}`);
	return style.slice(start, style.indexOf('}', start));
}

// DESIGN.md §2.1 type scale and §2.5 tokens.
describe('Markdown styles', () => {
	it('uses type-scale and radius tokens, never fixed px sizes', () => {
		expect(style).not.toMatch(/font-size:\s*\d/);
		expect(style).not.toMatch(/border-radius:\s*\d/);
	});

	it('sets headings in base size, bold', () => {
		const heading = rule('.md :global(h3)');
		expect(heading).toContain('font-size: var(--text-base)');
		expect(heading).toContain('font-weight: 700');
	});

	it('sets body text in body-sm', () => {
		expect(rule('.md :global(:is(p, ul, ol))')).toContain('font-size: var(--text-body-sm)');
	});

	it('gives link text the AA brand-strong colour', () => {
		expect(rule('.md :global(a)')).toContain('color: var(--color-brand-strong)');
	});

	it('sets inline code in caption size with the badge radius', () => {
		const code = rule('.md :global(code)');
		expect(code).toContain('font-size: var(--text-caption)');
		expect(code).toContain('border-radius: var(--radius-badge)');
	});
});
