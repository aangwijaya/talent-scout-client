import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

// The fill follows the `@theme` block of src/app.css, so a token change fails here.
function themeToken(name: string): string {
	const theme = Array.from(
		readFileSync('src/app.css', 'utf8').matchAll(/@theme\s*\{([^}]+)\}/g),
		([, tokens]) => tokens
	).join('\n');
	const value = new RegExp(`--${name}:\\s*([^;]+);`).exec(theme)?.[1]?.trim();
	if (!value) throw new Error(`--${name} is missing from the @theme block of src/app.css`);
	return value;
}

describe('favicon', () => {
	it('app.html links the SVG favicon', () => {
		const html = readFileSync('src/app.html', 'utf8');
		expect(html).toMatch(
			/<link rel="icon" type="image\/svg\+xml" href="%sveltekit\.assets%\/favicon\.svg\?v=[\w-]+" \/>/
		);
	});

	it('the favicon is the brand logo mark', () => {
		const svg = readFileSync('static/favicon.svg', 'utf8');
		expect(svg).toContain('xmlns="http://www.w3.org/2000/svg"');

		const mark = (source: string) => /<path d="([^"]+)"/.exec(source)?.[1];
		const logo = mark(readFileSync('src/lib/components/Logo.svelte', 'utf8'));
		expect(logo).toBeTruthy();
		expect(mark(svg)).toBe(logo);
		expect(svg).toContain('fill="' + themeToken('color-royal-violet') + '"');
		expect(svg).toMatch(new RegExp('<rect[^>]+fill="' + themeToken('color-paper') + '"'));
	});
});
