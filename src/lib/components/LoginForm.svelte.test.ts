import type { SubmitFunction } from '$app/forms';
import { flushSync, mount, unmount } from 'svelte';
import { afterEach, describe, expect, it, vi } from 'vitest';

const forms = vi.hoisted(() => ({ submit: undefined as SubmitFunction | undefined }));
vi.mock('$app/forms', () => ({
	enhance: (_form: HTMLFormElement, submit: SubmitFunction) => {
		forms.submit = submit;
		return {};
	}
}));

const { default: LoginForm } = await import('./LoginForm.svelte');

let instance: ReturnType<typeof mount> | undefined;
afterEach(() => {
	if (instance) unmount(instance);
	instance = undefined;
	forms.submit = undefined;
	document.body.innerHTML = '';
});

describe('LoginForm', () => {
	it('shows the loading state while the request runs, and leaves it when the result arrives', async () => {
		let settle = () => {};
		const onresult = vi.fn(() => new Promise<void>((resolve) => (settle = resolve)));
		instance = mount(LoginForm, { target: document.body, props: { onresult } });
		flushSync();
		const submit = document.querySelector<HTMLButtonElement>('button[type="submit"]')!;
		expect(submit.disabled).toBe(false);
		expect(submit.getAttribute('aria-busy')).toBeNull();

		const after = await forms.submit!({} as never);
		flushSync();
		expect(submit.disabled).toBe(true);
		expect(submit.getAttribute('aria-busy')).toBe('true');

		const done =
			typeof after === 'function'
				? after({ result: { type: 'failure', status: 401 } } as never)
				: undefined;
		flushSync();
		expect(onresult).toHaveBeenCalledOnce();
		// Still loading until the handler settles.
		expect(submit.getAttribute('aria-busy')).toBe('true');
		settle();
		await done;
		flushSync();
		expect(submit.disabled).toBe(false);
		expect(submit.getAttribute('aria-busy')).toBeNull();
	});
});
