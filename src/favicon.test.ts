import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

// The fill follows the `@theme` block of src/app.css, so a token change fails here.
function themeToken(name: string): string {
	const theme = /@theme\s*\{([\s\S]*?)\n\s*\}/.exec(readFileSync('src/app.css', 'utf8'))?.[1] ?? '';
	const value = new RegExp(`--${name}:\\s*([^;]+);`).exec(theme)?.[1]?.trim();
	if (!value) throw new Error(`--${name} is missing from the @theme block of src/app.css`);
	return value;
}

// The browser tab icon is the header logo (Logo.svelte): a brand circle with a white user-check.
describe('favicon', () => {
	it('app.html links the SVG favicon', () => {
		const html = readFileSync('src/app.html', 'utf8');
		expect(html).toMatch(
			/<link rel="icon" type="image\/svg\+xml" href="%sveltekit\.assets%\/favicon\.svg" \/>/
		);
	});

	it('the favicon is the brand logo mark', () => {
		const svg = readFileSync('static/favicon.svg', 'utf8');
		expect(svg).toContain('xmlns="http://www.w3.org/2000/svg"');
		expect(svg).toContain(`<circle cx="16" cy="16" r="16" fill="${themeToken('color-brand')}" />`);
		expect(svg).toContain(`stroke="${themeToken('color-card')}"`);
		expect(svg).toContain('m16 11 2 2 4-4');
	});
});
