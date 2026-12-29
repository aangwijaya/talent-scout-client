import type { SubmitFunction } from '$app/forms';
import { readFileSync } from 'node:fs';
import { flushSync, mount, unmount } from 'svelte';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { stubDialog } from '$lib/components/dialog-stub';

const forms = vi.hoisted(() => ({
	submit: undefined as SubmitFunction | undefined,
	applyAction: vi.fn()
}));
vi.mock('$app/forms', () => ({
	enhance: (_form: HTMLFormElement, submit: SubmitFunction) => {
		forms.submit = submit;
		return {};
	},
	applyAction: forms.applyAction
}));

const { default: Page } = await import('./+page.svelte');

beforeAll(() => {
	stubDialog();
	// The sample replay picks its layout by screen width.
	vi.stubGlobal('matchMedia', (media: string) => ({
		matches: false,
		media,
		addEventListener() {},
		removeEventListener() {}
	}));
});

let instance: ReturnType<typeof mount> | undefined;
afterEach(() => {
	if (instance) unmount(instance);
	instance = undefined;
	forms.submit = undefined;
	forms.applyAction.mockReset();
	document.body.innerHTML = '';
	document.head.innerHTML = '';
});

function setup(demoJobId: string | null = 'job-1') {
	instance = mount(Page, {
		target: document.body,
		props: { data: { demoJobId, demoPassword: 'demo-pass' }, params: {} } as never
	});
	flushSync();
}

/** Markup wraps long copy across lines; compare it with single spaces. */
const squash = (s?: string | null) => (s ?? '').replace(/\s+/g, ' ').trim();
const bodyText = () => squash(document.body.textContent);

const links = (name: string) =>
	[...document.querySelectorAll('a')].filter((a) => squash(a.textContent) === name);
const hrefs = (name: string) => links(name).map((a) => a.getAttribute('href'));

describe('landing page', () => {
	it('gives link previews an absolute image', () => {
		setup();
		const meta = (key: string) =>
			document.head.querySelector(`meta[property="${key}"]`)?.getAttribute('content');
		expect(meta('og:title')).toBe(document.title);
		// The domain is set in two places, so a change to only one of them fails here.
		const { routes, workers_dev, preview_urls } = JSON.parse(
			readFileSync('wrangler.jsonc', 'utf8')
		);
		expect(routes).toEqual([{ pattern: expect.any(String), custom_domain: true }]);
		const site = `https://${routes[0].pattern}`;
		expect(meta('og:url')).toBe(`${site}/`);
		expect(meta('og:image')).toBe(`${site}/og.png`);
		// Wrangler turns off workers.dev once `routes` is set; old links and previews need it.
		expect(workers_dev).toBe(true);
		expect(preview_urls).toBe(true);
		// The declared size must match the file: the PNG header holds width and height.
		const png = readFileSync('static/og.png');
		expect(meta('og:image:width')).toBe(String(png.readUInt32BE(16)));
		expect(meta('og:image:height')).toBe(String(png.readUInt32BE(20)));
	});

	it('has the title and the meta description', () => {
		setup();
		expect(document.title).toBe('Talent Scout: an AI first-interview demo');
		expect(document.head.querySelector('meta[name="description"]')?.getAttribute('content')).toBe(
			'A portfolio project: an AI interviewer that scores answers against a rubric with quotes as evidence, while a person makes every decision.'
		);
	});

	it('keeps heading levels and section order', () => {
		setup();
		let level = 0;
		for (const h of document.querySelectorAll('#top :is(h1,h2,h3,h4,h5,h6)')) {
			const next = Number(h.tagName[1]);
			expect(next).toBeLessThanOrEqual(level + 1);
			level = next;
		}
		expect([...document.querySelectorAll('main h2')].map((h) => squash(h.textContent))).toEqual([
			'Interview excerpt',
			'How the evidence gets checked.',
			'Where judgment comes in.',
			'Try the demo.',
			'Source code.'
		]);
	});

	it('hides decorative graphics and limits transitions to named properties', () => {
		setup();
		for (const svg of document.querySelectorAll('svg'))
			expect(svg.closest('[aria-hidden="true"]')).not.toBeNull();
		for (const el of document.querySelectorAll('[class]'))
			expect(el.getAttribute('class')).not.toMatch(/(^|\s)transition(-all)?(\s|$)/);
	});

	it('excludes Ownership from the weighted score', () => {
		setup();
		const review = document.querySelector('#review')!;
		expect(review.querySelector('strong')?.textContent).toBe('3.9 / 5');
		expect(squash(review.textContent)).toContain('27 points ÷ 7 total weight');
		expect(review.querySelector('tbody tr:last-child mark')?.textContent).toBe('Needs your review');
	});

	it('shows arrows on source and back-to-top links', () => {
		setup();
		expect(document.querySelectorAll('#code a svg')).toHaveLength(2);
		expect(links('Back to top')[0].querySelector('svg')).not.toBeNull();
	});

	it.each(['Try the demo', 'Replay the check', 'See the recruiter’s view'])(
		'keeps "%s" text-only',
		(name) => {
			setup();
			expect(links(name)[0].querySelector('svg')).toBeNull();
		}
	);

	it('connects the excerpt, replay and review', () => {
		setup();
		expect(squash(document.querySelector('h1')?.textContent)).toBe('From answer to evidence.');
		expect(document.querySelectorAll('h1')).toHaveLength(1);
		expect(document.querySelector('#excerpt mark')?.textContent).toContain('40 million rows');
		expect(document.querySelector('#excerpt summary')?.textContent).toContain('Why 4 out of 5?');
		expect(hrefs('See the recruiter’s view')).toEqual(['#review']);
		expect(document.querySelector('#review')?.textContent).toContain('Needs your review');
		expect(document.querySelector('#evidence [data-run-panel]')).not.toBeNull();
		expect(hrefs('Sign in')).toEqual(['/dashboard/login', '/dashboard/login', '/dashboard/login']);
	});
	it('names its navigations apart', () => {
		setup();
		const names = [...document.querySelectorAll('nav')].map((nav) =>
			nav.getAttribute('aria-label')
		);
		expect(names).toEqual(['Main']);
	});
	it('only offers the applicant path with a demo job', () => {
		setup();
		expect(hrefs('Start application')).toEqual(['/apply/job-1']);
		expect(bodyText()).toContain('Anyone can read what you submit');
	});
	it('keeps recruiter access without a demo job', () => {
		setup(null);
		expect(links('Start application')).toHaveLength(0);
		expect(bodyText()).not.toContain('Anyone can read what you submit');
		expect(squash(document.querySelector('#demo a')?.textContent)).toBe('Sign in');
	});

	it('links both repos and GitHub, opening in a new tab', () => {
		setup();
		const external = [
			['talent-scout-server', 'https://github.com/aangwijaya/talent-scout-server'],
			['talent-scout-client', 'https://github.com/aangwijaya/talent-scout-client'],
			['Built by Aang Wijaya Sakti', 'https://github.com/aangwijaya']
		];
		for (const [text, href] of external) {
			const link = [...document.querySelectorAll('a')].filter((a) => a.textContent?.includes(text));
			expect(link.map((a) => a.getAttribute('href'))).toEqual([href]);
			expect(link[0].getAttribute('target')).toBe('_blank');
			expect(link[0].getAttribute('rel')).toBe('noopener noreferrer');
		}
	});

	describe('sign-in dialog', () => {
		const dialog = () => document.querySelector('dialog')!;
		const password = () => dialog().querySelector<HTMLInputElement>('input[name="password"]')!;
		const click = (link: HTMLAnchorElement, init: MouseEventInit = {}) => {
			const event = new MouseEvent('click', { bubbles: true, cancelable: true, ...init });
			link.dispatchEvent(event);
			flushSync();
			return event;
		};

		/** Runs the dialog form's `use:enhance` callback with `result`, as Kit does after a POST. */
		async function submitWith(result: unknown) {
			const after = await forms.submit!({} as never);
			const update = vi.fn();
			if (typeof after === 'function') await after({ result, update } as never);
			flushSync();
			return update;
		}

		it.each([0, 1, 2])(
			'opens from "Sign in" link %i on a plain click, with focus in the password field',
			(index) => {
				setup();
				const event = click(links('Sign in')[index]);
				expect(event.defaultPrevented).toBe(true);
				expect(dialog().open).toBe(true);
				expect(document.activeElement).toBe(password());
			}
		);

		it.each([
			['Ctrl', { ctrlKey: true }],
			['Cmd', { metaKey: true }],
			['Shift', { shiftKey: true }],
			['middle', { button: 1 }]
		])('leaves a %s click to the browser', (_, init) => {
			setup();
			const event = click(links('Sign in')[0], init);
			expect(event.defaultPrevented).toBe(false);
			expect(dialog().open).toBe(false);
		});

		it('posts to the login action and names the dialog "Sign in"', () => {
			setup();
			const form = dialog().querySelector('form')!;
			expect(form.getAttribute('action')).toBe('/dashboard/login');
			expect(form.getAttribute('method')?.toUpperCase()).toBe('POST');
			const title = document.getElementById(dialog().getAttribute('aria-labelledby')!);
			expect(title?.textContent).toBe('Sign in');
		});

		it('shows the demo access box with the password and a Copy button, above the field', () => {
			setup();
			const box = dialog().querySelector('[data-testid="demo-password"]')!;
			expect(box.textContent).toBe('demo-pass');
			expect(dialog().querySelector('button[aria-label="Copy demo password"]')).not.toBeNull();
			expect(squash(dialog().textContent)).toContain('Demo access');
			expect(
				box.compareDocumentPosition(password()) & Node.DOCUMENT_POSITION_FOLLOWING
			).toBeTruthy();
		});

		it('shows a failed sign-in inside the dialog without calling update', async () => {
			setup();
			click(links('Sign in')[0]);
			const update = await submitWith({
				type: 'failure',
				status: 401,
				data: { error: 'That password is not correct.' }
			});
			expect(update).not.toHaveBeenCalled();
			expect(dialog().querySelector('[role="alert"]')?.textContent).toBe(
				'That password is not correct.'
			);
			expect(password().getAttribute('aria-invalid')).toBe('true');
		});

		it('shows the generic message on an error result', async () => {
			setup();
			click(links('Sign in')[0]);
			await submitWith({ type: 'error', error: new Error('offline') });
			expect(dialog().querySelector('[role="alert"]')?.textContent).toBe(
				'Could not sign in right now. Please try again.'
			);
		});

		it('applies a redirect result, which goes to Jobs', async () => {
			setup();
			click(links('Sign in')[0]);
			const result = { type: 'redirect', status: 303, location: '/dashboard/jobs' };
			await submitWith(result);
			expect(forms.applyAction).toHaveBeenCalledWith(result);
		});

		it('ignores a failure that arrives after the dialog was closed', async () => {
			setup();
			click(links('Sign in')[0]);
			const after = await forms.submit!({} as never);
			dialog().querySelector<HTMLButtonElement>('button[aria-label="Close"]')!.click();
			flushSync();
			click(links('Sign in')[0]);
			if (typeof after === 'function')
				await after({
					result: { type: 'failure', status: 401, data: { error: 'Late.' } },
					update: vi.fn()
				} as never);
			flushSync();
			expect(dialog().querySelector('[role="alert"]')).toBeNull();
			expect(password().getAttribute('aria-invalid')).not.toBe('true');
		});

		it('still applies a redirect that arrives after the dialog was closed', async () => {
			setup();
			click(links('Sign in')[0]);
			const after = await forms.submit!({} as never);
			dialog().querySelector<HTMLButtonElement>('button[aria-label="Close"]')!.click();
			flushSync();
			const result = { type: 'redirect', status: 303, location: '/dashboard/jobs' };
			if (typeof after === 'function') await after({ result, update: vi.fn() } as never);
			expect(forms.applyAction).toHaveBeenCalledWith(result);
		});

		it('clears the error when closed', async () => {
			setup();
			click(links('Sign in')[0]);
			await submitWith({ type: 'failure', status: 401, data: { error: 'Nope.' } });
			dialog().querySelector<HTMLButtonElement>('button[aria-label="Close"]')!.click();
			flushSync();
			click(links('Sign in')[0]);
			expect(dialog().querySelector('[role="alert"]')).toBeNull();
		});
	});

	describe.each([
		['Try the demo', 'demo'],
		['Replay the check', 'evidence']
	])('"%s"', (name, id) => {
		const scrollIntoView = vi.fn();
		beforeAll(() => {
			Element.prototype.scrollIntoView = scrollIntoView;
		});
		afterEach(() => {
			scrollIntoView.mockReset();
			history.replaceState(null, '', '/');
		});

		it(`keeps href="#${id}"`, () => {
			setup();
			expect(hrefs(name)).toEqual([`#${id}`]);
		});

		it(`scrolls smoothly to #${id} on a plain click, focuses it and sets the hash`, () => {
			setup();
			const event = new MouseEvent('click', { bubbles: true, cancelable: true, button: 0 });
			links(name)[0].dispatchEvent(event);
			const target = document.getElementById(id);
			expect(event.defaultPrevented).toBe(true);
			expect(scrollIntoView.mock.contexts).toEqual([target]);
			expect(scrollIntoView).toHaveBeenCalledWith({ behavior: 'smooth', block: 'start' });
			expect(document.activeElement).toBe(target);
			expect(location.hash).toBe(`#${id}`);
		});

		it('leaves a Ctrl-click to the browser', () => {
			setup();
			const event = new MouseEvent('click', {
				bubbles: true,
				cancelable: true,
				button: 0,
				ctrlKey: true
			});
			links(name)[0].dispatchEvent(event);
			expect(event.defaultPrevented).toBe(false);
			expect(scrollIntoView).not.toHaveBeenCalled();
		});
	});
});
