import type { SubmitFunction } from '$app/forms';
import { flushSync, mount, unmount } from 'svelte';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { JobValues } from './job-form';

const captured = vi.hoisted(() => ({ submit: undefined as unknown }));
vi.mock('$app/forms', () => ({
	applyAction: vi.fn(),
	enhance: (_form: HTMLFormElement, submit: unknown) => {
		captured.submit = submit;
		return {};
	}
}));
vi.mock('$app/navigation', () => ({ beforeNavigate: vi.fn(), goto: vi.fn() }));
vi.mock('$app/paths', () => ({ resolve: (route: string) => route.replace('/(recruiter)', '') }));
vi.mock('$app/state', () => ({ page: { url: new URL('http://app.test/dashboard/jobs/new') } }));

const { default: JobForm } = await import('./JobForm.svelte');

const criteria = ['System design', 'Communication', 'Ownership'].map((label, i) => ({
	key: `k${i}`,
	label,
	description: `${label} in practice`,
	weight: 2
}));

const values = (rubric = criteria): JobValues => ({
	title: 'Support Lead',
	description: 'x'.repeat(60),
	status: 'open',
	spoken_english_required: false,
	rubric
});

let instance: ReturnType<typeof mount> | undefined;
afterEach(() => {
	if (instance) unmount(instance);
	instance = undefined;
	document.body.innerHTML = '';
	vi.unstubAllGlobals();
});

function setup(initial: JobValues, extra: Record<string, unknown> = {}) {
	vi.stubGlobal(
		'ResizeObserver',
		class {
			observe() {}
			unobserve() {}
			disconnect() {}
		}
	);
	Element.prototype.scrollIntoView = vi.fn();
	instance = mount(JobForm, {
		target: document.body,
		props: { mode: 'create', cancelHref: '/dashboard/jobs', initial, ...extra }
	});
	flushSync();
	const form = document.querySelector('form')!;
	const field = (name: string) => new FormData(form).get(name);
	const labels = () =>
		[...form.querySelectorAll<HTMLInputElement>('input[name$=".label"]')].map((i) => i.value);
	const button = (name: string) =>
		[...form.querySelectorAll<HTMLButtonElement>('button')].find(
			(b) => (b.getAttribute('aria-label') ?? b.textContent?.trim()) === name
		);
	return { form, field, labels, button };
}

const type = (input: HTMLInputElement, value: string) => {
	input.value = value;
	input.dispatchEvent(new Event('input', { bubbles: true }));
	flushSync();
};

describe('JobForm rubric rows', () => {
	it('maps the Low / Normal / High weight options to 1 / 2 / 3 in the submitted form', () => {
		const { form, field } = setup(values());
		const select = form.querySelector<HTMLSelectElement>('#field-rubric-0-weight')!;
		expect([...select.options].map((o) => o.textContent)).toEqual([
			'Low ×1',
			'Normal ×2',
			'High ×3'
		]);
		expect(field('rubric[0].weight')).toBe('2');
		for (const [i, expected] of ['1', '2', '3'].entries()) {
			select.selectedIndex = i;
			select.dispatchEvent(new Event('change', { bubbles: true }));
			flushSync();
			expect(field('rubric[0].weight')).toBe(expected);
		}
		expect(form.textContent).toContain(
			'How much this criterion counts in the overall score: Low ×1, Normal ×2, High ×3.'
		);
	});

	it('fills the key from the label until the key is edited by hand', () => {
		const { form, field } = setup(values([]));
		const label = form.querySelector<HTMLInputElement>('input[name="rubric[0].label"]')!;
		const key = form.querySelector<HTMLInputElement>('input[name="rubric[0].key"]')!;
		expect(key.closest('details')?.open).toBe(false);
		type(label, 'System Design');
		expect(field('rubric[0].key')).toBe('system_design');
		type(key, 'arch');
		type(label, 'Architecture depth');
		expect(field('rubric[0].key')).toBe('arch');
	});

	it('opens the Advanced disclosure by itself when the key has an error', () => {
		const { form } = setup(values(), { errors: { 'rubric[1].key': 'Each key must be unique.' } });
		const details = [...form.querySelectorAll('details')];
		expect(details[1].open).toBe(true);
		expect(details[0].open).toBe(false);
	});

	it('moves criteria up and down, with the ends disabled', () => {
		const { labels, button } = setup(values());
		expect(button('Move System design up')?.disabled).toBe(true);
		expect(button('Move Ownership down')?.disabled).toBe(true);
		expect(button('Move Communication up')?.disabled).toBe(false);

		button('Move System design down')!.click();
		flushSync();
		expect(labels()).toEqual(['Communication', 'System design', 'Ownership']);
		button('Move Ownership up')!.click();
		flushSync();
		expect(labels()).toEqual(['Communication', 'Ownership', 'System design']);
		expect(button('Remove System design')).toBeDefined();
	});

	it('hides move, remove and add when the rubric is locked', () => {
		const { form, button } = setup(values(), { mode: 'edit', locked: true, applicantCount: 2 });
		expect(button('Move Communication up')).toBeUndefined();
		expect(button('Remove Communication')).toBeUndefined();
		expect(button('Add criterion')).toBeUndefined();
		expect(form.textContent).toContain('Locked: 2 applicants were scored');
	});

	it('makes every field of a locked criterion read-only, the description too', () => {
		const { form } = setup(values(), { mode: 'edit', locked: true, applicantCount: 2 });
		for (const name of ['label', 'description', 'key']) {
			const fields = form.querySelectorAll<HTMLInputElement | HTMLTextAreaElement>(
				`[name^="rubric["][name$=".${name}"]`
			);
			expect(
				[...fields].map((field) => field.readOnly),
				name
			).toEqual([true, true, true]);
		}
		expect(form.querySelector('select[name$=".weight"]')).toBeNull();
	});
});

describe('JobForm Suggest with AI over existing criteria', () => {
	it('asks inline with a Notice and never calls confirm', () => {
		const confirm = vi.fn(() => true);
		const fetch = vi.fn();
		vi.stubGlobal('confirm', confirm);
		vi.stubGlobal('fetch', fetch);
		const { form, button } = setup(values());
		button('Suggest with AI')!.click();
		flushSync();
		expect(confirm).not.toHaveBeenCalled();
		expect(fetch).not.toHaveBeenCalled();
		expect(form.textContent).toContain(
			'Replace your 3 criteria with a new suggestion? Your edits to them will be lost.'
		);
		expect(button('Replace')).toBeDefined();
		expect(button('Keep mine')).toBeDefined();
	});

	it('Keep mine leaves the criteria unchanged and closes the question', () => {
		const fetch = vi.fn();
		vi.stubGlobal('fetch', fetch);
		const { form, labels, button } = setup(values());
		button('Suggest with AI')!.click();
		flushSync();
		button('Keep mine')!.click();
		flushSync();
		expect(fetch).not.toHaveBeenCalled();
		expect(labels()).toEqual(['System design', 'Communication', 'Ownership']);
		expect(form.textContent).not.toContain('Replace your 3 criteria');
	});

	it('Replace fetches the suggestion and replaces the criteria', async () => {
		const suggestion = criteria.map((c) => ({ ...c, label: `New ${c.label}` }));
		const fetch = vi.fn(async () =>
			Response.json({
				ok: true,
				rubric: suggestion,
				spoken_english_required: false,
				spoken_english_reason: ''
			})
		);
		vi.stubGlobal('fetch', fetch);
		const { labels, button } = setup(values());
		button('Suggest with AI')!.click();
		flushSync();
		button('Replace')!.click();
		await vi.waitFor(() => expect(labels()[0]).toBe('New System design'));
		expect(fetch).toHaveBeenCalledOnce();
	});
});

describe('JobForm weight errors', () => {
	const submit = () => captured.submit as SubmitFunction;

	it('focuses the weight select when a weight fails client validation', async () => {
		const rubric = criteria.map((c, i) => (i === 1 ? { ...c, weight: 5 } : c));
		const { form } = setup(values(rubric));
		const cancel = vi.fn();
		await submit()({ cancel } as never);
		await vi.waitFor(() =>
			expect(document.activeElement).toBe(form.querySelector('#field-rubric-1-weight'))
		);
		expect(cancel).toHaveBeenCalledOnce();
		expect(form.textContent).toContain('Pick a weight of ×1, ×2 or ×3.');
	});

	it('focuses the weight select of the criterion the server rejected', async () => {
		const { form } = setup(values());
		const after = (await submit()({ cancel: vi.fn() } as never)) as (
			opts: unknown
		) => Promise<void>;
		await after({
			result: {
				type: 'failure',
				status: 400,
				data: { errors: { 'rubric[2].weight': 'Bad weight.' } }
			}
		});
		expect(document.activeElement).toBe(form.querySelector('#field-rubric-2-weight'));
	});
});

/** Runs the form's `use:enhance` callback with a server failure carrying `errors`. */
async function failWith(errors: Record<string, string>) {
	const after = (await (captured.submit as SubmitFunction)({ cancel: vi.fn() } as never)) as (
		opts: unknown
	) => Promise<void>;
	await after({ result: { type: 'failure', status: 400, data: { errors } } });
	flushSync();
}

describe('JobForm status error', () => {
	const described = (el: Element) =>
		(el.getAttribute('aria-describedby') ?? '')
			.split(' ')
			.map((id) => document.getElementById(id)?.textContent?.trim());

	it('focuses the Status select and announces its hint and its error', async () => {
		const { form } = setup(values());
		const selected = form.querySelector('select[name=status]')!;
		const [hint] = described(selected);
		expect(hint).toBeTruthy();
		await failWith({ status: 'Pick open or closed.' });
		expect(document.activeElement).toBe(selected);
		expect(selected.getAttribute('aria-invalid')).toBe('true');
		expect(described(selected)).toEqual([hint, 'Pick open or closed.']);
	});

	it('announces the Weight hint and its error together', async () => {
		const { form } = setup(values());
		const weight = form.querySelector('#field-rubric-1-weight')!;
		const [hint] = described(weight);
		expect(hint).toBeTruthy();
		await failWith({ 'rubric[1].weight': 'Bad weight.' });
		expect(described(weight)).toEqual([hint, 'Bad weight.']);
	});
});

describe('JobForm errors when rows move or go', () => {
	const invalid = (form: HTMLFormElement, name: string) =>
		form.querySelector(`[name="${name}"]`)?.getAttribute('aria-invalid') === 'true';

	it('keeps the other errors and moves a row error with its row', async () => {
		const { form, button } = setup(values());
		await failWith({
			title: 'Title error.',
			status: 'Status error.',
			'rubric[0].label': 'First label error.',
			'rubric[2].description': 'Last description error.'
		});
		button('Move System design down')!.click();
		flushSync();
		expect(form.textContent).toContain('Title error.');
		expect(form.textContent).toContain('Status error.');
		expect(invalid(form, 'title')).toBe(true);
		// System design is now row 1; Communication (row 0 now) has no error.
		expect(invalid(form, 'rubric[0].label')).toBe(false);
		expect(invalid(form, 'rubric[1].label')).toBe(true);
		expect(invalid(form, 'rubric[2].description')).toBe(true);
		expect(form.textContent).toContain('First label error.');
		expect(form.textContent).toContain('Last description error.');
	});

	it('keeps the other errors on remove, drops the removed row’s, and shifts the rows below', async () => {
		const four = [
			...criteria,
			{ key: 'k3', label: 'Testing', description: 'Testing in practice', weight: 2 }
		];
		const { form, button } = setup(values(four));
		await failWith({
			title: 'Title error.',
			'rubric[1].label': 'Removed row error.',
			'rubric[3].label': 'Last row error.'
		});
		button('Remove Communication')!.click();
		flushSync();
		expect(form.textContent).toContain('Title error.');
		expect(form.textContent).not.toContain('Removed row error.');
		expect(invalid(form, 'rubric[1].label')).toBe(false);
		expect(invalid(form, 'rubric[2].label')).toBe(true);
		expect(form.textContent).toContain('Last row error.');
	});
});
