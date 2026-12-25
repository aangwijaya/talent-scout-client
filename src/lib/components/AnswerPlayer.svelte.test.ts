import { flushSync, mount, unmount } from 'svelte';
import { afterEach, expect, it, vi } from 'vitest';
import AnswerPlayer from './AnswerPlayer.svelte';

const mounted: ReturnType<typeof mount>[] = [];
afterEach(async () => {
	for (const component of mounted.splice(0)) await unmount(component);
	vi.restoreAllMocks();
});

it('pauses every other recording when one starts', () => {
	const paused = vi.spyOn(HTMLMediaElement.prototype, 'pause').mockImplementation(function (
		this: HTMLMediaElement
	) {
		this.dispatchEvent(new Event('pause'));
	});
	for (const src of ['/audio/a', '/audio/b', '/audio/c']) {
		mounted.push(
			mount(AnswerPlayer, {
				target: document.body,
				props: {
					src,
					number: 1,
					audio: { duration_ms: 9_000, language: 'en', status: 'available' }
				}
			})
		);
	}
	flushSync();
	const [first, second, third] = document.querySelectorAll('audio');
	second.dispatchEvent(new Event('play'));
	expect(paused.mock.contexts).toEqual([first, third]);
	first.dispatchEvent(new Event('play'));
	expect(paused.mock.contexts.slice(2)).toEqual([second, third]);
});
