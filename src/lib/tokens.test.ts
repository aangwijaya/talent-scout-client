import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

// DESIGN.md §2.5 is the contract for the `@theme` block; §2.6 lists the contrast pairs.
const css = readFileSync(new URL('../app.css', import.meta.url), 'utf8');
const theme = /@theme\s*\{([\s\S]*?)\n\}/.exec(css)?.[1] ?? '';
const tokens = new Map(
	[...theme.matchAll(/--([\w-]+):\s*([^;]+);/g)].map(([, name, value]) => [
		name,
		value.replace(/\s+/g, ' ').trim()
	])
);

const expected: Record<string, string> = {
	'font-sans': "'Figtree Variable', ui-sans-serif, system-ui, sans-serif",
	'font-mono': "'Roboto Mono', ui-monospace, SFMono-Regular, Menlo, monospace",
	'color-canvas': '#f7fafc',
	'color-card': '#ffffff',
	'color-wash': '#e6f1fa',
	'color-subtle': '#eef4f8',
	'color-line': '#dde7ee',
	'color-line-strong': '#7a93aa',
	'color-ink': '#0b3658',
	'color-body': '#1c3d5a',
	'color-muted': '#486984',
	'color-helper': '#557591',
	'color-brand': '#4e9ad9',
	'color-brand-strong': '#2b6cb0',
	'color-focus': '#2b6cb0',
	'color-success': '#2ec08b',
	'color-success-tint': '#d9f5e9',
	'color-success-text': '#0e7a55',
	'color-danger': '#f0624f',
	'color-danger-tint': '#ffdadc',
	'color-danger-text': '#b8321f',
	'color-warning': '#e9a23b',
	'color-warning-tint': '#f8da9d',
	'color-warning-text': '#8a5300',
	'color-ai': '#ab9ff2',
	'color-ai-tint': '#efecfd',
	'color-ai-text': '#5b47c8',
	'color-highlight': '#ffffc4',
	'text-caption': '12px',
	'text-caption--line-height': '1.5',
	'text-body-sm': '14px',
	'text-body-sm--line-height': '1.45',
	'text-body-sm--letter-spacing': '-0.07px',
	'text-base': '16px',
	'text-base--line-height': '1.6',
	'text-base--letter-spacing': '-0.08px',
	'text-subheading': '18px',
	'text-subheading--line-height': '1.4',
	'text-subheading--letter-spacing': '-0.09px',
	'text-heading-sm': '24px',
	'text-heading-sm--line-height': '1.3',
	'text-heading-sm--letter-spacing': '-0.12px',
	'text-heading': '32px',
	'text-heading--line-height': '1.15',
	'text-heading--letter-spacing': '-0.4px',
	'text-display': '48px',
	'text-display--line-height': '1.1',
	'text-display--letter-spacing': '-0.8px',
	'text-hero': '72px',
	'text-hero--line-height': '1',
	'text-hero--letter-spacing': '-1.4px',
	'radius-badge': '6px',
	'radius-card': '12px',
	'radius-input': '16px',
	'radius-panel': '20px',
	'shadow-card': 'rgba(11, 54, 88, 0.08) 0px 4px 32px 0px',
	'shadow-card-strong': 'rgba(11, 54, 88, 0.12) 0px 8px 32px 0px',
	'shadow-panel': 'rgba(11, 54, 88, 0.08) 0px 12px 48px 0px',
	'shadow-hover': 'rgba(11, 54, 88, 0.04) 0px 4px 12px 0px',
	'shadow-glow': 'rgba(43, 108, 176, 0.18) 0px 0px 0px 4px'
};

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

const tints = ['success-tint', 'danger-tint', 'warning-tint', 'ai-tint'];
const textPairs: [string, string][] = [
	...['card', 'canvas', 'wash', 'subtle', 'highlight', ...tints].map((bg): [string, string] => [
		'ink',
		bg
	]),
	...['card', 'canvas', 'wash', 'subtle', 'highlight'].map((bg): [string, string] => ['body', bg]),
	...['card', 'canvas', 'wash', 'subtle', 'success-tint', 'ai-tint', 'highlight'].map(
		(bg): [string, string] => ['muted', bg]
	),
	['helper', 'card'],
	['helper', 'canvas'],
	...['card', 'canvas', 'wash', 'subtle'].map((bg): [string, string] => ['brand-strong', bg]),
	['card', 'brand-strong'],
	...['success', 'danger', 'warning', 'ai'].flatMap((role) =>
		['card', 'canvas', `${role}-tint`].map((bg): [string, string] => [`${role}-text`, bg])
	)
];
const graphicPairs: [string, string][] = [
	['line-strong', 'card'],
	['line-strong', 'canvas'],
	['focus', 'card'],
	['danger', 'card']
];

describe('design tokens (DESIGN.md §2.5)', () => {
	it.each(Object.entries(expected))('--%s is %s', (name, value) => {
		expect(tokens.get(name)).toBe(value);
	});

	it.each(['color-brand-soft', 'shadow-brand-sm'])('drops the v1 token --%s', (name) => {
		expect(tokens.has(name)).toBe(false);
	});
});

describe('contrast pairs (DESIGN.md §2.6)', () => {
	it.each(textPairs)('text %s on %s is at least 4.5:1', (fg, bg) => {
		expect(contrast(fg, bg)).toBeGreaterThanOrEqual(4.5);
	});

	it.each(graphicPairs)('graphic %s on %s is at least 3:1', (fg, bg) => {
		expect(contrast(fg, bg)).toBeGreaterThanOrEqual(3);
	});

	it('matches the documented value for ink on card', () => {
		expect(contrast('ink', 'card')).toBeCloseTo(12.48, 1);
	});
});
