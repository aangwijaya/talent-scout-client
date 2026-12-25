import { render } from 'svelte/server';
import { describe, expect, it, vi } from 'vitest';
import type { PublicJob } from '$lib/server/api/types';

vi.mock('$app/forms', () => ({ enhance: () => ({}) }));

const { default: Page } = await import('./+page.svelte');

const LINE =
	"The interview is spoken, in English. You'll need a microphone, or you can answer in text.";

const view = (spoken: boolean, title = 'Support Lead') => {
	const job: PublicJob = {
		id: 'job-1',
		title,
		description: 'Help customers on calls.',
		status: 'open',
		spoken_english_required: spoken
	};
	const props = { data: { job, demo: false }, form: null, params: { jobId: 'job-1' } };
	return render(Page, { props: props as never });
};
const page = (spoken: boolean) => view(spoken).body;

describe('apply page', () => {
	it('gives a shared apply link the job title, its own address and the image', () => {
		const { head } = view(false, 'Lead "QA" <Support>');
		expect(head).toContain('property="og:title" content="Apply: Lead &quot;QA&quot; &lt;Support');
		expect(head).toMatch(/og:url" content="https:\/\/[^"]+\/apply\/job-1"/);
		expect(head).toMatch(/og:image" content="https:\/\/[^"]+\/og\.png"/);
	});

	it('says the interview is spoken, in an ai notice under the title, only when the job has it on', () => {
		const html = page(true).replaceAll('&#39;', "'");
		const afterTitle = html.split('</h1>')[1];
		expect(afterTitle).toMatch(/role="status"[^>]*bg-ai-tint[\s\S]*lucide-mic/);
		expect(afterTitle).toContain(LINE);
		expect(page(false)).not.toContain('The interview is spoken');
	});
});
