import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const html = readFileSync('src/app.html', 'utf8');

// The theme colour follows the `@theme` block of src/app.css, so a token change fails here.
function themeToken(name: string): string {
	const theme = /@theme\s*\{([\s\S]*?)\n\s*\}/.exec(readFileSync('src/app.css', 'utf8'))?.[1] ?? '';
	const value = new RegExp(`--${name}:\\s*([^;]+);`).exec(theme)?.[1]?.trim();
	if (!value) throw new Error(`--${name} is missing from the @theme block of src/app.css`);
	return value;
}

describe('app.html', () => {
	it('lets safe-area insets work and never blocks zoom', () => {
		const viewport = html.match(/<meta name="viewport" content="([^"]+)"/)?.[1] ?? '';
		expect(viewport).toContain('width=device-width');
		expect(viewport).toContain('viewport-fit=cover');
		expect(viewport).not.toMatch(/user-scalable|maximum-scale/);
	});

	it('runs no script of its own', () => {
		expect(html).not.toContain('<script');
	});

	it('sets the browser theme colour to the canvas token', () => {
		expect(html).toContain(`<meta name="theme-color" content="${themeToken('color-canvas')}"`);
	});
});
