import { render } from 'svelte/server';
import { expect, it } from 'vitest';
import Logo from './Logo.svelte';

it('pairs the Swiss brand mark with the Talent Scout wordmark', () => {
	const { body } = render(Logo);
	expect(body.match(/<span[^>]*class="([^"]+)"/)?.[1].split(/\s+/)).toContain('text-swiss-ink');
	const mark = body.match(/<svg[^>]*class="([^"]+)"/)?.[1].split(/\s+/);
	expect(mark).toContain('text-swiss-brand');
	expect(body).toMatch(/<\/svg>\s*Talent Scout\s*<\/span>/);
});
