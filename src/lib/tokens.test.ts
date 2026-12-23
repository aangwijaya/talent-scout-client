import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

// app.css still holds the Harbor tokens until the Swiss Paper migration changes them, so their contract
// is the archived Harbor doc: §2.5 for the `@theme` block of src/app.css, §2.6 for the contrast pairs.
// The expected values are read from the doc itself, so it stays the one source.
function themeTokens(source: string): Map<string, string> {
	const theme = /@theme\s*\{([\s\S]*?)\n\s*\}/.exec(source)?.[1] ?? '';
	return new Map(
		[...theme.matchAll(/--([\w-]+):\s*([^;]+);/g)].map(([, name, value]) => [
			name,
			value.replace(/\s+/g, ' ').trim()
		])
	);
}

const tokens = themeTokens(readFileSync(new URL('../app.css', import.meta.url), 'utf8'));
const design = readFileSync(
	new URL('../../docs/design-refs/harbor-v2.md', import.meta.url),
	'utf8'
);
const expected = themeTokens(design.slice(design.indexOf('### 2.5'), design.indexOf('### 2.6')));

const roles = ['success', 'danger', 'warning', 'ai'];
// Every token §2.5 names, so a parse that finds nothing in either file can't pass silently.
const names = [
	'font-sans',
	'font-mono',
	...['canvas', 'card', 'wash', 'subtle', 'line', 'line-strong', 'ink', 'body', 'muted'].map(
		(c) => `color-${c}`
	),
	...['helper', 'brand', 'brand-strong', 'focus', 'highlight'].map((c) => `color-${c}`),
	...roles.flatMap((r) => [`color-${r}`, `color-${r}-tint`, `color-${r}-text`]),
	...['caption', 'body-sm', 'base', 'subheading', 'heading-sm', 'heading', 'display', 'hero'].map(
		(t) => `text-${t}`
	),
	...['badge', 'card', 'input', 'panel'].map((r) => `radius-${r}`),
	...['card', 'card-strong', 'panel', 'hover', 'glow'].map((s) => `shadow-${s}`)
];

function color(name: string): string {
	const value = tokens.get(`color-${name}`);
	if (!value) throw new Error(`missing token --color-${name}`);
	return value;
}

function luminance(hex: string): number {
	const [r, g, b] = [1, 3, 5].map((i) => {
		const c = parseInt(hex.slice(i, i + 2), 16) / 255;
		return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
	});
	return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrast(fg: string, bg: string): number {
	const [a, b] = [luminance(color(fg)), luminance(color(bg))].sort((x, y) => y - x);
	return (a + 0.05) / (b + 0.05);
}

const on = (fg: string, bgs: string[]): [string, string][] => bgs.map((bg) => [fg, bg]);
const tints = roles.map((r) => `${r}-tint`);
const textPairs: [string, string][] = [
	...on('ink', ['card', 'canvas', 'wash', 'subtle', 'highlight', ...tints]),
	...on('body', ['card', 'canvas', 'wash', 'subtle', 'highlight']),
	...on('muted', ['card', 'canvas', 'wash', 'subtle', 'success-tint', 'ai-tint', 'highlight']),
	...on('helper', ['card', 'canvas']),
	...on('brand-strong', ['card', 'canvas', 'wash', 'subtle']),
	['card', 'brand-strong'],
	...roles.flatMap((r) => on(`${r}-text`, ['card', 'canvas', `${r}-tint`]))
];
const graphicPairs: [string, string][] = [
	...on('line-strong', ['card', 'canvas']),
	['focus', 'card'],
	['danger', 'card']
];

describe('design tokens (harbor-v2.md §2.5)', () => {
	it('reads every §2.5 token from the Harbor doc', () => {
		for (const name of names) expect(expected.has(name), name).toBe(true);
	});

	it.each(names)('--%s in app.css matches the Harbor doc', (name) => {
		expect(tokens.get(name)).toBe(expected.get(name));
	});

	it('defines exactly the §2.5 tokens, so v1-only tokens are gone', () => {
		expect([...tokens.keys()].sort()).toEqual([...expected.keys()].sort());
	});
});

describe('contrast pairs (harbor-v2.md §2.6)', () => {
	it.each(textPairs)('text %s on %s is at least 4.5:1', (fg, bg) => {
		expect(contrast(fg, bg)).toBeGreaterThanOrEqual(4.5);
	});

	it.each(graphicPairs)('graphic %s on %s is at least 3:1', (fg, bg) => {
		expect(contrast(fg, bg)).toBeGreaterThanOrEqual(3);
	});

	it.each([
		['ink', 'card', 12.48],
		['muted', 'wash', 5.05],
		['brand-strong', 'card', 5.42],
		['success-text', 'success-tint', 4.62],
		['line-strong', 'card', 3.19]
	] as const)('%s on %s is the documented %s:1', (fg, bg, ratio) => {
		expect(contrast(fg, bg)).toBeCloseTo(ratio, 1);
	});
});
