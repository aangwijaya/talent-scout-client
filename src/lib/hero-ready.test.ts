import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { HERO_FALLBACK_MS, HERO_MOUNTED, markHeroMounted, startHeroFallback } from './hero-ready';

/** A stand-in for `<html>`: a class list, attributes and one pending timer. */
function fakeRoot() {
	const classes = new Set<string>();
	const attrs = new Set<string>();
	const root = {
		classList: {
			add: (name: string) => void classes.add(name),
			remove: (name: string) => void classes.delete(name)
		},
		hasAttribute: (name: string) => attrs.has(name),
		setAttribute: (name: string) => void attrs.add(name)
	};
	let pending: { run: () => void; ms: number } | undefined;
	const later = (run: () => void, ms: number) => {
		pending = { run, ms };
	};
	return { root, classes, later, fire: () => pending?.run(), wait: () => pending?.ms };
}

/** Runs the inline script from `src/app.html` against the fake root. */
function runAppHtmlScript(fake: ReturnType<typeof fakeRoot>) {
	const html = readFileSync(new URL('../app.html', import.meta.url), 'utf8');
	const script = html.match(/<script>([\s\S]*?)<\/script>/)?.[1];
	expect(script).toBeDefined();
	new Function('document', 'setTimeout', script!)(
		{ documentElement: fake.root },
		fake.later
	);
}

const runners = {
	'startHeroFallback': (fake: ReturnType<typeof fakeRoot>) =>
		startHeroFallback(fake.root, fake.later),
	'the app.html inline script': runAppHtmlScript
};

for (const [name, run] of Object.entries(runners)) {
	describe(name, () => {
		it('adds `js` before paint', () => {
			const fake = fakeRoot();
			run(fake);
			expect(fake.classes.has('js')).toBe(true);
			expect(fake.wait()).toBe(HERO_FALLBACK_MS);
		});

		it('removes `js` when the hero never mounts, so the server frame shows', () => {
			const fake = fakeRoot();
			run(fake);
			fake.fire();
			expect(fake.classes.has('js')).toBe(false);
		});

		it('keeps `js` when the hero marked itself mounted', () => {
			const fake = fakeRoot();
			run(fake);
			markHeroMounted(fake.root);
			fake.fire();
			expect(fake.classes.has('js')).toBe(true);
		});
	});
}

it('the mark is a data- attribute on <html>', () => {
	expect(HERO_MOUNTED).toMatch(/^data-/);
});
