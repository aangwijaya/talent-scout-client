import { flushSync, mount, unmount } from 'svelte';
import { afterEach, describe, expect, it } from 'vitest';
import Page from './+page.svelte';

let instance: ReturnType<typeof mount> | undefined;
afterEach(() => {
	if (instance) unmount(instance);
	instance = undefined;
	document.body.innerHTML = '';
	document.head.innerHTML = '';
});

function setup(demoJobId: string | null = 'job-1') {
	instance = mount(Page, {
		target: document.body,
		props: { data: { demoJobId }, params: {} } as never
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
	'Only one job is open for the demo. To try a different role, sign in as the recruiter, post a job with your own criteria, then apply through its link.';

describe('landing page', () => {
	it('has the title and the meta description from the spec', () => {
		setup();
		expect(document.title).toBe('Talent Scout · an AI first-interview demo');
		expect(document.head.querySelector('meta[name="description"]')?.getAttribute('content')).toBe(
			'A portfolio project: an AI interviewer that scores answers against a rubric with quotes as evidence, while a person makes every decision.'
		);
	});

	it('renders one h1, then an h2 per section in order', () => {
		setup();
		const h1 = document.querySelectorAll('h1');
		expect(h1).toHaveLength(1);
		expect(h1[0].textContent?.trim()).toBe(
			'A 15-minute first interview for every applicant, scored against your rubric.'
		);
		expect([...document.querySelectorAll('h2')].map((h) => h.textContent?.trim())).toEqual([
			'Try the demo',
			'What a review looks like',
			"How it's built",
			'The code'
		]);
	});

	it('points every "Sign in" link to the sign-in page', () => {
		setup();
		expect(hrefs('Sign in')).toEqual(['/dashboard/login', '/dashboard/login']);
	});

	it('links the hero actions to their sections', () => {
		setup();
		expect(hrefs('Try the demo ↓')).toEqual(['#demo']);
		expect(hrefs("How it's built ↓")).toEqual(['#built']);
		for (const id of ['demo', 'sample', 'built'])
			expect(document.getElementById(id)).not.toBeNull();
	});

	it('shows the applicant card with the demo job link and the public-demo note', () => {
		setup('job-1');
		expect(hrefs('Apply to the demo job')).toEqual(['/apply/job-1']);
		expect(bodyText()).toContain('As an applicant');
		expect(bodyText()).toContain(
			'This is a public demo: anyone can read what you submit. Use a sample CV, not your real one.'
		);
		expect(bodyText()).toContain(ONE_JOB_NOTE);
	});

	it('leaves the whole applicant card out without a demo job, and keeps the one-job note', () => {
		setup(null);
		expect(links('Apply to the demo job')).toHaveLength(0);
		expect(bodyText()).not.toContain('As an applicant');
		expect(bodyText()).not.toContain('anyone can read what you submit');
		expect(bodyText()).toContain('As the recruiter');
		expect(bodyText()).toContain(ONE_JOB_NOTE);
	});

	it('links both repos and GitHub, opening in a new tab', () => {
		setup();
		const external = [
			['aangwijaya/talent-scout-server', 'https://github.com/aangwijaya/talent-scout-server'],
			['aangwijaya/talent-scout-client', 'https://github.com/aangwijaya/talent-scout-client'],
			['GitHub', 'https://github.com/aangwijaya']
		];
		for (const [text, href] of external) {
			const link = [...document.querySelectorAll('a')].filter((a) => a.textContent?.includes(text));
			expect(link.map((a) => a.getAttribute('href'))).toEqual([href]);
			expect(link[0].getAttribute('target')).toBe('_blank');
			expect(link[0].getAttribute('rel')).toBe('noopener noreferrer');
		}
	});

	it('hides the decorative figures and keeps their text equivalents readable', () => {
		setup();
		for (const text of [
			'A report page got slow after a release',
			'Raka Aditya',
			'Mostly typed · advisory',
			'Plan interview',
			'Check evidence'
		]) {
			const found = withText(text);
			expect(found.length, text).toBeGreaterThan(0);
			for (const el of found) expect(hidden(el), text).toBe(true);
		}
		const caption = document.querySelector('figcaption');
		expect(squash(caption?.textContent)).toBe(
			'The score quotes the answer word for word, and the quote is checked against the transcript.'
		);
		expect(hidden(caption!)).toBe(false);
		for (const title of ['One score per criterion.', 'Gaps come to you.', 'Loop.', 'Human gate.'])
			expect(
				withText(title).some((el) => !hidden(el)),
				title
			).toBe(true);
	});

	it('marks the quoted part of the hero answer', () => {
		setup();
		expect(document.querySelector('mark')?.textContent).toBe(
			'The filter used customer and date with no matching index, so it was a sequential scan over 40 million rows.'
		);
	});
});
