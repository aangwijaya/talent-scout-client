import { flushSync, mount, unmount } from 'svelte';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import type { PublicJob } from '$lib/server/api/types';

vi.mock('$app/forms', () => ({ enhance: () => ({}) }));

const { default: Page } = await import('./+page.svelte');

beforeAll(() => {
	// jsdom has neither observer; the page and the description only need them to exist.
	class Observer {
		observe() {}
		disconnect() {}
	}
	vi.stubGlobal('IntersectionObserver', Observer);
	vi.stubGlobal('ResizeObserver', Observer);
	vi.stubGlobal('matchMedia', () => ({ matches: false }));
});

let instance: ReturnType<typeof mount> | undefined;

afterEach(() => {
	if (instance) unmount(instance);
	instance = undefined;
	document.body.innerHTML = '';
});

function setup(status: PublicJob['status'] = 'open') {
	const job: PublicJob = {
		id: 'job-1',
		title: 'Support Lead',
		description: 'Help customers on calls.',
		status,
		spoken_english_required: false
	};
	instance = mount(Page, {
		target: document.body,
		props: { data: { job, demo: true }, form: null, params: { jobId: 'job-1' } } as never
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

describe('apply page', () => {
	it('lists the four next steps', () => {
		const body = setup();
		const steps = body.querySelector('ol[aria-label="What happens next"]');
		expect([...steps!.querySelectorAll('li')].map((li) => li.textContent?.trim())).toEqual([
			expect.stringContaining('Apply with your CV'),
			expect.stringContaining('Get your interview link'),
			expect.stringContaining('Talk for about 15 minutes'),
			expect.stringContaining('A person reviews it')
		]);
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
