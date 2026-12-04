import { render } from 'svelte/server';
import { describe, expect, it } from 'vitest';
import HeroPlayer from './HeroPlayer.svelte';
import { HERO } from './hero';

const squash = (s: string) => s.replace(/<!--[^>]*-->/g, '').replace(/\s+/g, ' ');

describe('HeroPlayer on the server', () => {
	const body = squash(render(HeroPlayer).body);

	it('renders the final frame: question, answer with the quote marked, code check and 4/5', () => {
		expect(body).toContain('data-frame="6"');
		expect(body).toContain(HERO.question);
		expect(body).toMatch(/<mark[^>]*>The filter used customer and date with no matching index/);
		expect(body).toContain('Code check: the quote is in the transcript');
		expect(body).toContain('4/5');
		expect(body).toContain(HERO.rationale);
	});

	it('marks the stage as server-rendered so the pre-paint rule can hide it under JS', () => {
		expect(body).toContain('data-ssr');
	});

	it('hides the moving parts and keeps a text caption readable', () => {
		expect(body).toMatch(/data-stage[^>]*aria-hidden="true"|aria-hidden="true"[^>]*data-stage/);
		expect(body).toMatch(/<figcaption class="sr-only">/);
		expect(body).toContain('System design 4 of 5');
	});

	it('renders no Replay: without JS there is nothing to play', () => {
		expect(body).not.toContain('aria-label="Play the interview again"');
	});
});
