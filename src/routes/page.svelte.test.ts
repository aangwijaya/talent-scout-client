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
	// The hero player and the run line read the reduced-motion preference on mount.
	vi.stubGlobal('matchMedia', (media: string) => ({ matches: false, media }));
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

/** Every element whose own text includes `text`. */
const withText = (text: string) =>
	[...document.body.querySelectorAll('*')].filter((el) =>
		[...el.childNodes].some((n) => n.nodeType === 3 && squash(n.textContent).includes(text))
	);
const hidden = (el: Element) => el.closest('[aria-hidden="true"]') !== null;

const ONE_JOB_NOTE =
	'Only one job is open. To try another role, sign in, post a job with your own criteria and apply through its link.';

describe('landing page', () => {
	it('gives link previews an absolute image', () => {
		setup();
		const meta = (key: string) =>
			document.head.querySelector(`meta[property="${key}"]`)?.getAttribute('content');
		expect(meta('og:title')).toBe(document.title);
		expect(meta('og:url')).toBe('https://talentscout-id.vercel.app/');
		expect(meta('og:image')).toBe('https://talentscout-id.vercel.app/og.png');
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

	it('renders one h1, then an h2 per section in order', () => {
		setup();
		const h1 = document.querySelectorAll('h1');
		expect(h1).toHaveLength(1);
		expect(squash(h1[0].textContent)).toBe('A first interview for every applicant.');
		// The sign-in dialog's own h2 sits outside `main`.
		expect([...document.querySelectorAll('main h2')].map((h) => squash(h.textContent))).toEqual([
			'Sit the interview yourself.',
			'Watch one interview run.',
			'Every score points at a line.',
			'Models produce. Code decides. You choose.',
			'Read the code'
		]);
	});

	it('points every "Sign in" link to the sign-in page', () => {
		setup();
		expect(hrefs('Sign in')).toEqual(['/dashboard/login', '/dashboard/login']);
	});

	it('links the hero actions to their sections, with no arrows in the labels', () => {
		setup();
		expect(hrefs('Try the demo')).toEqual(['#demo']);
		expect(hrefs('Watch a run')).toEqual(['#run']);
		for (const id of ['demo', 'run']) expect(document.getElementById(id)).not.toBeNull();
	});

	it('shows the applicant part with the demo job link and the steps', () => {
		setup('job-1');
		expect(hrefs('Apply to the demo job')).toEqual(['/apply/job-1']);
		expect(bodyText()).toContain(
			"Apply to the demo job with a sample CV and answer by chat or voice. Anyone can read what you submit, so don't use your real CV."
		);
		expect(document.querySelectorAll('[data-steps]')).toHaveLength(2);
		expect(squash(document.querySelector('#demo h3')?.textContent)).toBe('Or be the recruiter');
		expect(bodyText()).toContain(ONE_JOB_NOTE);
	});

	it('without a demo job leaves the applicant part out and leads with the recruiter', () => {
		setup(null);
		expect(links('Apply to the demo job')).toHaveLength(0);
		expect(bodyText()).not.toContain('Sit the interview yourself.');
		expect(bodyText()).not.toContain('Anyone can read what you submit');
		expect(document.querySelectorAll('[data-steps]')).toHaveLength(0);
		expect(squash(document.querySelector('#demo h2')?.textContent)).toBe('Or be the recruiter');
		expect(bodyText()).toContain(
			'Sign in with the demo password shown when you sign in, then read the reviews and replay the runs.'
		);
		expect(bodyText()).toContain(ONE_JOB_NOTE);
	});

	it('links both repos and GitHub, opening in a new tab', () => {
		setup();
		const external = [
			['talent-scout-server', 'https://github.com/aangwijaya/talent-scout-server'],
			['talent-scout-client', 'https://github.com/aangwijaya/talent-scout-client'],
			['GitHub', 'https://github.com/aangwijaya']
		];
		for (const [text, href] of external) {
			const link = [...document.querySelectorAll('a')].filter((a) => a.textContent?.includes(text));
			expect(link.map((a) => a.getAttribute('href'))).toEqual([href]);
			expect(link[0].getAttribute('target')).toBe('_blank');
			expect(link[0].getAttribute('rel')).toBe('noopener noreferrer');
		}
	});

	it('hides the decorative parts and keeps their text equivalents readable', () => {
		setup();
		for (const text of ['Your interview link', 'Plan interview', 'Check evidence']) {
			const found = withText(text);
			expect(found.length, text).toBeGreaterThan(0);
			for (const el of found)
				expect(hidden(el) || el.closest('.sr-only') !== null, text).toBe(true);
		}
		const caption = document.querySelector('figcaption');
		expect(hidden(caption!)).toBe(false);
		expect(squash(caption?.textContent)).toContain('Code check: the quote is in the transcript');
		expect(document.querySelectorAll('ol.sr-only li')).toHaveLength(10);
	});

	it('has no middle dots, no arrows in the copy and no transition: all', () => {
		setup();
		expect(bodyText()).not.toMatch(/[·↓→]/);
		for (const el of document.querySelectorAll('[class]'))
			expect(el.getAttribute('class')).not.toMatch(/(^|\s)transition(-all)?(\s|$)/);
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

		it.each([0, 1])(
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

	it('names the app and the demo in the footer, without a middle dot', () => {
		setup();
		const line = document.querySelector('footer p')!;
		expect([...line.children].map((c) => squash(c.textContent))).toEqual([
			'Talent Scout',
			'An AI first-interview demo'
		]);
		expect(line.textContent).not.toContain('·');
	});

	// K-R6: a hover to the band's own colour can't be seen.
	it('gives "Watch a run" a hover background that differs from the hero band', () => {
		setup();
		const button = links('Watch a run')[0];
		let band: Element | null = button.parentElement;
		const background = (el: Element) =>
			[...el.classList].find((c) => /^bg-[\w-]+$/.test(c))?.slice('bg-'.length);
		while (band && !background(band)) band = band.parentElement;
		const hovers = [...button.classList]
			.map((c) => /^hover:bg-([\w-]+?)(!?)$/.exec(c))
			.filter((m) => m !== null);
		// With several hover backgrounds only an important (`!`) one reliably wins.
		const winner = hovers.length === 1 ? hovers[0] : hovers.find((m) => m[2] === '!');
		expect(band && background(band)).toBe('wash');
		expect(winner?.[1]).toBeDefined();
		expect(winner?.[1]).not.toBe('wash');
	});

	// K-R9: the hero links scroll smoothly through `$lib/scroll`, and still work without JS.
	describe.each([
		['Try the demo', 'demo'],
		['Watch a run', 'run']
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
