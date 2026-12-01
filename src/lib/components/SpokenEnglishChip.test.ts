import { render } from 'svelte/server';
import { describe, expect, it } from 'vitest';
import SpokenEnglishChip from './SpokenEnglishChip.svelte';

describe('SpokenEnglishChip', () => {
	it('is an ai-tint pill with ai-text, caption 600 and a 12px mic', () => {
		const html = render(SpokenEnglishChip).body;
		const span = html.match(/<span class="([^"]*)"/)?.[1] ?? '';
		for (const cls of [
			'bg-ai-tint',
			'text-ai-text',
			'font-semibold',
			'text-caption',
			'rounded-full'
		])
			expect(span.split(' ')).toContain(cls);
		expect(span).not.toMatch(/bg-subtle|text-muted/);
		expect(html).toMatch(/lucide-mic[\s\S]*width="12"|width="12"[\s\S]*lucide-mic/);
		expect(html).toContain('Spoken English');
	});
});
