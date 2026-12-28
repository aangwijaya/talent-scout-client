import { createRequire } from 'node:module';
import { flushSync, mount, tick, unmount } from 'svelte';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import type { PublicJob } from '$lib/server/api/types';

const captured = vi.hoisted(() => ({ submit: undefined as unknown }));
vi.mock('$app/forms', () => ({
	enhance: (_form: HTMLFormElement, submit: unknown) => {
		captured.submit = submit;
		return {};
	}
}));

const { default: Page } = await import('./+page.svelte');

beforeAll(() => {
	// jsdom has no ResizeObserver; the description only needs it to exist.
	class Observer {
		observe() {}
		disconnect() {}
	}
	vi.stubGlobal('ResizeObserver', Observer);
	vi.stubGlobal('matchMedia', () => ({ matches: false }));
	vi.stubGlobal('DataTransfer', FakeDataTransfer);
});

let instance: ReturnType<typeof mount> | undefined;

afterEach(() => {
	if (instance) unmount(instance);
	instance = undefined;
	document.body.innerHTML = '';
});

type After = (opts: { update: () => Promise<void> }) => Promise<void>;

/** Runs the form's `use:enhance` callback, as a press on Submit does. */
async function submitForm(formData: FormData, cancel: () => void) {
	const submit = captured.submit as unknown as (input: {
		formData: FormData;
		cancel: () => void;
	}) => After | void | Promise<After | void>;
	const after = await submit({ formData, cancel });
	await tick();
	return after;
}

function setup(status: PublicJob['status'] = 'open', form: object | null = null) {
	if (instance) unmount(instance);
	const job: PublicJob = {
		id: 'job-1',
		title: 'Support Lead',
		description: 'Help customers on calls.',
		status,
		spoken_english_required: false
	};
	instance = mount(Page, {
		target: document.body,
		props: { data: { job, demo: true }, form, params: { jobId: 'job-1' } } as never
	});
	flushSync();
	return document.body;
}

function drop(target: Element, file: File) {
	const event = new Event('drop', { bubbles: true, cancelable: true });
	Object.defineProperty(event, 'dataTransfer', { value: { files: [file], types: ['Files'] } });
	target.dispatchEvent(event);
	flushSync();
}

const pdf = (name: string, bytes: number, type = 'application/pdf') =>
	new File([new Uint8Array(bytes)], name, { type });

const zone = (body: HTMLElement) => body.querySelector('[data-testid="cv-dropzone"]')!;
const fileInput = (body: HTMLElement) =>
	body.querySelector<HTMLInputElement>('input[type="file"][name="cv"]')!;

const jsdomIdl = createRequire(import.meta.url)('jsdom/lib/generated/idl/utils.js') as {
	implForWrapper: (wrapper: object) => File[];
};

/**
 * jsdom has no `DataTransfer`, and `input.files` only accepts a real `FileList`.
 * This stub fills the empty `FileList` of a spare file input through its jsdom impl
 * (an array), so the component's own drop code runs unchanged.
 */
class FakeDataTransfer {
	readonly files: FileList;
	readonly items: { add: (file: File) => void };
	constructor() {
		const spare = document.createElement('input');
		spare.type = 'file';
		this.files = spare.files!;
		const impl = jsdomIdl.implForWrapper(this.files);
		this.items = { add: (file) => impl.push(file) };
	}
}

describe('apply page', () => {
	it('numbers the four next steps, each with its description at every width', () => {
		const body = setup();
		const steps = body.querySelector('ol[aria-label="What happens next"]')!;
		expect(
			[...steps.querySelectorAll('li')].map((li) => li.textContent?.trim().replace(/\s+/g, ' '))
		).toEqual([
			'01 Apply with your CV Name, email and a PDF.',
			"02 Get your interview link Start whenever you're ready.",
			'03 Talk for about 15 minutes An AI interviewer asks about your experience.',
			'04 A person reviews it The recruiter decides, not the AI.'
		]);
		expect(steps.querySelector('.hidden')).toBeNull();
	});

	const goTo = (body: HTMLElement) => body.querySelector('a[href="#apply"]');

	it('links to the form only while the job is open and not applied for', () => {
		expect(goTo(setup())?.textContent).toContain('Go to application');
		expect(goTo(setup('closed'))).toBeNull();
		expect(goTo(setup('open', { message: 'Thanks!' }))).toBeNull();
	});

	it('places the public demo warning next to the CV field and associates it with the input', () => {
		const form = setup().querySelector('form')!;
		const cv = form.querySelector('input[name="cv"]')!;
		const warning = form.querySelector('#cv-demo-warning')!;
		expect(warning.textContent?.trim()).toBe(
			'This is a public demo: anyone can read what you submit. Use a sample CV, not your real one.'
		);
		expect(warning.nextElementSibling?.contains(cv)).toBe(true);
		expect(cv.getAttribute('aria-describedby')?.split(' ')).toContain(warning.id);
	});

	it('focuses the first invalid field and cancels the request', async () => {
		const body = setup('open', null);
		const cancel = vi.fn();
		const formData = new FormData();
		formData.set('name', 'Rani Putri');
		formData.set('email', 'nope');
		await submitForm(formData, cancel);
		expect(cancel).toHaveBeenCalledOnce();
		expect(document.activeElement).toBe(body.querySelector('input[name="email"]'));
	});

	it('focuses a wrong field, not the older refusal still shown above it', async () => {
		const body = setup('open', {
			error: 'You have already applied for this job with this email address.',
			values: { name: 'Rani Putri', email: 'rani@example.com' }
		});
		expect(body.querySelector('[data-form-error]')).not.toBeNull();
		const formData = new FormData();
		formData.set('name', 'Rani Putri');
		formData.set('email', 'nope');
		await submitForm(formData, vi.fn());
		expect(document.activeElement).toBe(body.querySelector('input[name="email"]'));
	});

	it('focuses the first field the server refused', async () => {
		const body = setup('open', {
			errors: { cv: 'Your CV must be a PDF file.' },
			values: { name: 'Rani Putri', email: 'rani@example.com' }
		});
		const formData = new FormData();
		formData.set('name', 'Rani Putri');
		formData.set('email', 'rani@example.com');
		formData.set('cv', pdf('cv.pdf', 10));
		const after = await submitForm(formData, vi.fn());
		expect(after).toBeTypeOf('function');
		await after!({ update: vi.fn(async () => {}) });
		expect(document.activeElement).toBe(fileInput(body));
		expect(body.querySelector<HTMLInputElement>('input[name="name"]')!.value).toBe('Rani Putri');
	});

	it('shows what the API said after applying, focuses the heading and offers no link', () => {
		const body = setup('open', { message: 'Thanks! The recruiter will send your link.' });
		const heading = body.querySelector('h1')!;
		expect(heading.textContent?.trim()).toBe('Application received');
		expect(document.activeElement).toBe(heading);
		expect(body.textContent).toContain('Support Lead');
		expect(body.querySelector('[role="status"]')?.textContent).toContain(
			'Thanks! The recruiter will send your link.'
		);
		expect(body.querySelector('main :is(a, button, form)')).toBeNull();
	});

	it('has a labelled file input inside the dropzone', () => {
		const body = setup();
		const input = body.querySelector<HTMLInputElement>('input[type="file"][name="cv"]')!;
		expect(zone(body).contains(input)).toBe(true);
		expect(input.labels?.length ?? 0).toBeGreaterThan(0);
	});

	it('shows a dropped PDF with its name and size, and Remove clears it', () => {
		const body = setup();
		drop(zone(body), pdf('rani-cv.pdf', 48 * 1024));
		expect(body.textContent).toContain('rani-cv.pdf');
		expect(body.textContent).toContain('48 KB · PDF');
		expect(body.querySelector('[role="alert"]')).toBeNull();

		const remove = [...body.querySelectorAll('button')].find((b) =>
			b.textContent?.includes('Remove')
		)!;
		remove.click();
		flushSync();
		expect(body.textContent).not.toContain('rani-cv.pdf');
		expect(body.textContent).toContain('Drop your CV here or');
	});

	it('puts a dropped PDF on the real file input so the form submits it', () => {
		const body = setup();
		const file = pdf('rani-cv.pdf', 48 * 1024);
		drop(zone(body), file);
		const input = fileInput(body);
		expect(input.files?.length).toBe(1);
		expect(input.files?.[0]).toBe(file);
	});

	it('Remove empties the real file input as well as the row', () => {
		const body = setup();
		drop(zone(body), pdf('rani-cv.pdf', 48 * 1024));
		const input = fileInput(body);
		expect(input.files?.length).toBe(1);

		[...body.querySelectorAll('button')].find((b) => b.textContent?.includes('Remove'))!.click();
		flushSync();
		expect(input.files?.length).toBe(0);
		expect(body.textContent).not.toContain('rani-cv.pdf');
	});

	it('shows a focus outline on the chosen-file row when the input has keyboard focus', () => {
		const body = setup();
		drop(zone(body), pdf('rani-cv.pdf', 48 * 1024));
		const row = fileInput(body).nextElementSibling!;
		expect(row.textContent).toContain('rani-cv.pdf');
		expect(row.className).toContain('peer-focus-visible:outline-2');
		expect(row.className).toContain('peer-focus-visible:outline-swiss-focus');
	});

	it('still rejects a non-PDF file', () => {
		const body = setup();
		drop(zone(body), pdf('cv.docx', 1000, 'application/msword'));
		expect(body.querySelector('#cv-error')?.textContent).toContain('Your CV must be a PDF file.');
	});

	it('still rejects a PDF over 2 MB', () => {
		const body = setup();
		drop(zone(body), pdf('big.pdf', 2 * 1024 * 1024 + 1));
		expect(body.querySelector('#cv-error')?.textContent).toContain(
			'Your CV must be 2 MB or smaller.'
		);
	});

	it('replaces the form with a status notice when the job is closed', () => {
		const body = setup('closed');
		const notice = [...body.querySelectorAll('[role="status"]')].find((el) =>
			el.textContent?.includes('This job is no longer accepting applications.')
		);
		expect(notice).toBeDefined();
		expect(body.querySelector('form')).toBeNull();
	});
});
