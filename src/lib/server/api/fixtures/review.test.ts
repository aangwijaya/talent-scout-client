import { expect, it } from 'vitest';
import { applications, MOCK_APPLICATION_IDS } from './index';

it.each([MOCK_APPLICATION_IDS.voice, MOCK_APPLICATION_IDS.voiceDeleted])(
	'keeps authenticity reasons consistent with the spoken first answer in %s',
	(id) => {
		const detail = applications.find(({ application }) => application.id === id)!;
		expect(detail.messages.find(({ role }) => role === 'applicant')?.entry).toMatchObject({
			mode: 'spoken',
			pasted_chars: 0
		});
		expect(detail.authenticity?.reasons.join(' ')).not.toMatch(/answer 1.*past(e|ed)/i);
	}
);

it('offers seven recorded answers and a fixture with recordings in every availability state', () => {
	const spoken = applications.find(({ messages }) => {
		const answers = messages.filter(({ role }) => role === 'applicant');
		return answers.length === 7 && answers.every(({ audio }) => audio?.status === 'available');
	});
	expect(spoken?.session?.question_count).toBe(7);
	expect(spoken?.fluency).toMatchObject({ spoken_answers: 7, typed_answers: 0 });
	const mixed = applications.find(({ messages }) =>
		['available', 'deleted', 'not_stored', 'typed'].every((status) =>
			messages.some(
				({ audio, entry }) => audio?.status === status || (!audio && entry?.mode === status)
			)
		)
	);
	expect(mixed).toBeDefined();
});
