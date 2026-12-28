import {
	MOCK_NEEDS_MANUAL_RUN_ID,
	MOCK_PLANNER_FAILED_RUN_ID,
	MOCK_RUN_ID,
	MOCK_RUNNING_RUN_ID,
	MOCK_SESSION_ID,
	MOCK_TOPIC_ID,
	mockMessages,
	mockRunEvents
} from '$lib/mock';
import type {
	ApplicationDetail,
	ApplicationStatus,
	ApplicationSummary,
	Authenticity,
	Fluency,
	GraphRun,
	Job,
	MessageAudio,
	MessageEntry,
	NodeId,
	NodeStatus,
	NodeType,
	PublicJob,
	RecruiterMessage,
	RubricCriterion,
	Score,
	SessionStatus,
	Topic
} from '../types';

const CREATED_AT = '2026-11-04T06:00:00Z';
const LATER = '2026-11-11T06:00:00Z';

export const MOCK_JOB_ID = '3fa85f64-5717-4562-b3fc-2c963f66afa6';
export const MOCK_CLOSED_JOB_ID = '5ab27c91-6e34-4d18-a2f0-9d1c3e5b7a60';
/** The one mock job with a spoken English interview. */
export const MOCK_SPOKEN_JOB_ID = '8d0f5b2e-3c41-4a7e-9b6d-2e7f1a4c9d35';

export const MOCK_PASSWORD = 'mock-password';
export const MOCK_ACCESS_TOKEN = 'mock-access-token';
export const MOCK_CV_TEXT = 'Rani Putri. Senior frontend engineer with six years of Svelte work.';

/** A real session token never looks like these; each one selects a contract session state. */
export const MOCK_TOKENS = {
	invited: 'mock-invited',
	active: 'mock-active',
	expired: 'mock-expired',
	completed: 'mock-completed',
	/** A voice interview (FR-16): `voice` is set, consent not given yet. */
	voiceInvited: 'mock-voice-invited',
	voiceActive: 'mock-voice-active',
	/** Voice, invited, with one second of recording time left. */
	voiceLowBudget: 'mock-voice-low-budget',
	/** Voice, invited; every upload answers 409 `audio_budget_exceeded`. */
	voiceBudgetRefused: 'mock-voice-budget-refused'
} as const;

/** What the mock "heard" in every recording; stateless, so every upload gets the same text. */
export const MOCK_TRANSCRIPT =
	'I led the move of our checkout to Svelte, and I kept the old flow running until the new one matched it.';

export const MOCK_APPLICATION_IDS = {
	review: '9b1deb4d-3b7d-4bad-9bdd-2b0d7b3dcb6d',
	needsManual: '1b9d6bcd-bbfd-4b2d-9b5d-ab8dfbbd4bed',
	invited: '6ec0bd7f-11c0-43da-975e-2a8ad9ebae0b',
	inSession: '7d444840-9dc0-41d8-b6f8-0a2c1d7e5f40',
	shortlisted: '110ec58a-a0f2-4ac4-8393-c866d813b8d1',
	failed: 'c9bf9e57-1685-4c89-bafb-ff5af830be8a',
	/** Voice session with a fluency assessment and a playable spoken answer. */
	voice: 'e1a7c3f0-5b2d-4c8e-9f16-3d2a8b7c4e51',
	/** Voice session whose recording was deleted and whose fluency check did not finish. */
	voiceDeleted: 'f2b8d4a1-6c3e-4d9f-8a27-4e3b9c8d5f62',
	voiceSeven: '851ed818-b66b-45f1-8a40-e20d8cf04c24'
} as const;

const rubric: RubricCriterion[] = [
	{
		key: 'frontend_depth',
		label: 'Frontend depth',
		description: 'Svelte/React, state, performance',
		weight: 2
	},
	{
		key: 'communication',
		label: 'Communication',
		description: 'Explains tradeoffs clearly',
		weight: 1
	},
	{
		key: 'system_design',
		label: 'System design',
		description: 'Structures larger features',
		weight: 2
	}
];

/** The canned `POST /jobs/rubric-suggestion` answer. */
export const suggestedRubric: RubricCriterion[] = [
	{
		key: 'product_sense',
		label: 'Product sense',
		description: 'Turns recruiter needs into small, shippable features',
		weight: 2
	},
	{
		key: 'frontend_craft',
		label: 'Frontend craft',
		description: 'Accessible, fast interfaces with Svelte and TypeScript',
		weight: 3
	},
	{
		key: 'collaboration',
		label: 'Collaboration',
		description: 'Works in the open with design and backend',
		weight: 1
	}
];

const jobDescription =
	'Build the recruiter dashboard and applicant chat in SvelteKit, and own frontend quality with the team.';
const spokenJobDescription =
	'Lead onboarding calls with customers across time zones, in English, and turn their feedback into product requests.';

export const jobs: Job[] = [
	{
		id: MOCK_JOB_ID,
		title: 'Senior Frontend Engineer',
		description: jobDescription,
		rubric,
		status: 'open',
		spoken_english_required: false,
		apply_url: `https://talentscout-id.vercel.app/apply/${MOCK_JOB_ID}`,
		application_count: 9,
		created_at: CREATED_AT,
		updated_at: CREATED_AT
	},
	{
		id: MOCK_SPOKEN_JOB_ID,
		title: 'Customer Success Lead',
		description: spokenJobDescription,
		rubric,
		status: 'open',
		spoken_english_required: true,
		apply_url: `https://talentscout-id.vercel.app/apply/${MOCK_SPOKEN_JOB_ID}`,
		application_count: 0,
		created_at: CREATED_AT,
		updated_at: CREATED_AT
	}
];

export const publicJobs: PublicJob[] = [
	{
		id: MOCK_JOB_ID,
		title: 'Senior Frontend Engineer',
		description: jobDescription,
		status: 'open',
		spoken_english_required: false
	},
	{
		id: MOCK_SPOKEN_JOB_ID,
		title: 'Customer Success Lead',
		description: spokenJobDescription,
		status: 'open',
		spoken_english_required: true
	},
	{
		id: MOCK_CLOSED_JOB_ID,
		title: 'Staff Backend Engineer',
		description: 'This role is no longer accepting applications.',
		status: 'closed',
		spoken_english_required: false
	}
];

function summary(
	id: string,
	name: string,
	status: ApplicationStatus,
	session_status: SessionStatus | null,
	overall_score: number | null
): ApplicationSummary {
	const email = `${name.split(' ')[0].toLowerCase()}@example.com`;
	return {
		id,
		job_id: MOCK_JOB_ID,
		name,
		email,
		status,
		session_status,
		overall_score,
		created_at: CREATED_AT
	};
}

const topics: Topic[] = [
	{
		id: MOCK_TOPIC_ID,
		position: 1,
		title: 'State management',
		goal: 'Check how the applicant structures shared state',
		rubric_keys: ['frontend_depth', 'communication', 'system_design'],
		status: 'done',
		follow_up_count: 1
	}
];

const [, firstAnswer, , secondAnswer] = mockMessages;

const validScores: Score[] = [
	{
		rubric_key: 'frontend_depth',
		score: 4,
		rationale: 'Moved shared state out of pages for a concrete reason.',
		status: 'valid',
		attempts: 2,
		evidence: [{ message_id: firstAnswer.id, quote: 'I moved the state into a separate store' }]
	},
	{
		rubric_key: 'communication',
		score: 3,
		rationale: 'Explained the tradeoff before making the change.',
		status: 'valid',
		attempts: 2,
		evidence: [{ message_id: secondAnswer.id, quote: 'I explained the tradeoff to the team' }]
	}
];

const systemDesignValid: Score = {
	rubric_key: 'system_design',
	score: 3,
	rationale: 'Noticed the prop chain and reduced it.',
	status: 'valid',
	attempts: 2,
	evidence: [{ message_id: secondAnswer.id, quote: 'Props were crossing four layers' }]
};

const systemDesignManual: Score = {
	rubric_key: 'system_design',
	score: null,
	rationale: 'No exact quote supports a score after three attempts.',
	status: 'needs_manual',
	attempts: 3,
	evidence: []
};

function endedSession(finish_reason: 'completed' | 'failed') {
	return {
		id: MOCK_SESSION_ID,
		status: 'completed' as const,
		expires_at: LATER,
		started_at: '2026-11-04T06:30:00Z',
		ended_at: '2026-11-04T06:45:00Z',
		finish_reason,
		question_count: 2
	};
}

type DetailParts = Partial<Omit<ApplicationDetail, 'application' | 'job' | 'cv_text'>>;

function detail(application: ApplicationSummary, parts: DetailParts = {}): ApplicationDetail {
	return {
		application,
		job: { id: MOCK_JOB_ID, title: 'Senior Frontend Engineer', rubric },
		cv_text: MOCK_CV_TEXT.replace('Rani Putri', application.name),
		decision: null,
		session: null,
		graph_run: null,
		topics: [],
		messages: [],
		scores: [],
		authenticity: null,
		...parts
	};
}

/**
 * Entry signals (server#81) per applicant answer: the first answer was pasted in full, the second
 * typed. Assistant messages carry none.
 */
const ENTRIES: Record<string, MessageEntry> = {
	[firstAnswer.id]: { pasted_chars: 84, typed_chars: 0, duration_ms: 2_600 },
	[secondAnswer.id]: { pasted_chars: 0, typed_chars: 96, duration_ms: 31_000 }
};

const withEntry = (messages: typeof mockMessages) =>
	messages.map((message) => ({ ...message, entry: ENTRIES[message.id] ?? null, audio: null }));

/** What the authenticity node of the matching replay reports (`level=` in its output_summary). */
const likelyAuthenticity: Authenticity = {
	level: 'likely',
	reasons: [
		'Answer 1 was pasted in full within three seconds.',
		'Answer 1 reads like a prepared summary rather than a reply to the question.'
	],
	assessed_at: '2026-11-04T06:31:44Z'
};

const possibleAuthenticity: Authenticity = {
	level: 'possible',
	reasons: ['Answer 1 was pasted in full within three seconds.'],
	assessed_at: '2026-11-04T06:32:00Z'
};

const finishedRun = (id: string, authenticity: Authenticity) => ({
	topics,
	messages: withEntry(mockMessages),
	session: endedSession('completed'),
	graph_run: { id, status: 'succeeded' as const, cost_usd: 0.0041 },
	authenticity
});

const voiceAuthenticity: Authenticity = {
	...likelyAuthenticity,
	reasons: ['Answer 1 reads like a prepared summary rather than a reply to the question.']
};

function spokenAnswer(
	message: (typeof mockMessages)[number],
	status: MessageAudio['status']
): RecruiterMessage {
	return {
		...message,
		entry: {
			pasted_chars: 0,
			typed_chars: 0,
			duration_ms: 44_000,
			mode: 'spoken',
			start_latency_ms: 900,
			speaking_ms: 42_000,
			rerecord_count: 0
		},
		audio: { duration_ms: 42_000, language: 'en', status }
	};
}

/** A voice session (server#99): the first answer spoken, the second typed by choice. */
const voiceMessages = (recording: MessageAudio['status']) =>
	mockMessages.map((message) => {
		if (message.id === firstAnswer.id) {
			return spokenAnswer(message, recording);
		}
		if (message.id === secondAnswer.id) {
			const entry = { ...ENTRIES[secondAnswer.id], mode: 'typed' as const };
			return {
				...message,
				entry: { ...entry, fallback_reason: 'chose_text' as const },
				audio: null
			};
		}
		return { ...message, entry: null, audio: null };
	});

const additionalVoiceTurns = [
	[
		'How did you measure the impact?',
		'We compared checkout completion rates before and after the rollout.'
	],
	[
		'What did you test before releasing it?',
		'We exercised slow connections and checked that a retry would not duplicate an order.'
	],
	[
		'How did you handle accessibility?',
		'I walked through the form with a keyboard and fixed where focus landed after errors.'
	],
	[
		'How did you share the rollout plan?',
		'I wrote a short checklist and paired with the engineer who was on call.'
	],
	[
		'What would you change next time?',
		'I would agree on the rollback threshold with the team before starting the migration.'
	]
].map(([question, answer], index): [RecruiterMessage, RecruiterMessage] => {
	const base = { topic_id: topics[0].id, entry: null, audio: null };
	const id = (offset: number) =>
		`af43c9af-0718-4ba7-a446-${String(index * 2 + offset).padStart(12, '0')}`;
	const minute = 33 + index;
	return [
		{
			...base,
			id: id(1),
			role: 'assistant',
			kind: 'question',
			content: question,
			created_at: `2026-11-04T06:${minute}:00Z`
		},
		{
			...base,
			id: id(2),
			role: 'applicant',
			kind: secondAnswer.kind,
			content: answer,
			created_at: `2026-11-04T06:${minute}:44Z`
		}
	];
});

const sevenVoiceAnswers = [...withEntry(mockMessages), ...additionalVoiceTurns.flat()].map(
	(message, index) => {
		if (message.role === 'applicant') return spokenAnswer(message, 'available');
		return index === 0
			? { ...message, content: message.content.replace('Hi Rani,', 'Hi Nina,') }
			: message;
	}
);

const mixedVoiceAnswers = [
	...voiceMessages('available'),
	...additionalVoiceTurns
		.slice(0, 2)
		.flatMap(([question, answer], index) => [
			question,
			spokenAnswer(answer, index === 0 ? 'deleted' : 'not_stored')
		])
];

const fluency: Fluency = {
	words_per_minute: 132.4,
	pause_ratio: 0.18,
	filler_rate: 0.03,
	transcript_confidence: 0.94,
	languages: ['en'],
	summary: 'Spoke at an easy pace with few fillers; the transcript was clear throughout.',
	spoken_answers: 1,
	typed_answers: 1,
	assessed_at: '2026-11-04T06:31:50Z'
};

export const applications: ApplicationDetail[] = [
	detail(summary(MOCK_APPLICATION_IDS.review, 'Rani Putri', 'review', 'completed', 3.4), {
		...finishedRun(MOCK_RUN_ID, likelyAuthenticity),
		scores: [...validScores, systemDesignValid]
	}),
	detail(summary(MOCK_APPLICATION_IDS.needsManual, 'Dimas Pratama', 'review', 'completed', 3.67), {
		...finishedRun(MOCK_NEEDS_MANUAL_RUN_ID, possibleAuthenticity),
		scores: [...validScores, systemDesignManual]
	}),
	detail(summary(MOCK_APPLICATION_IDS.invited, 'Sari Wulandari', 'invited', 'invited', null), {
		session: {
			id: MOCK_SESSION_ID,
			status: 'invited',
			expires_at: LATER,
			started_at: null,
			ended_at: null,
			finish_reason: null,
			question_count: 0
		}
	}),
	detail(summary(MOCK_APPLICATION_IDS.inSession, 'Bayu Saputra', 'in_session', 'active', null), {
		topics: [{ ...topics[0], status: 'active', follow_up_count: 0 }],
		messages: withEntry(mockMessages.slice(0, 1)),
		session: {
			id: MOCK_SESSION_ID,
			status: 'active',
			expires_at: LATER,
			started_at: '2026-11-04T06:30:00Z',
			ended_at: null,
			finish_reason: null,
			question_count: 1
		},
		graph_run: { id: MOCK_RUNNING_RUN_ID, status: 'running', cost_usd: 0.0012 }
	}),
	detail(
		summary(MOCK_APPLICATION_IDS.shortlisted, 'Maya Lestari', 'shortlisted', 'completed', 3.4),
		{
			...finishedRun(MOCK_RUN_ID, likelyAuthenticity),
			scores: [...validScores, systemDesignValid],
			decision: { value: 'shortlist', note: 'Strong on state management.', decided_at: LATER }
		}
	),
	detail(summary(MOCK_APPLICATION_IDS.failed, 'Adi Nugroho', 'failed', 'completed', null), {
		session: endedSession('failed'),
		graph_run: { id: MOCK_PLANNER_FAILED_RUN_ID, status: 'failed', cost_usd: 0.0008 }
	}),
	detail(summary(MOCK_APPLICATION_IDS.voice, 'Lina Kusuma', 'review', 'completed', 3.4), {
		...finishedRun(MOCK_RUN_ID, voiceAuthenticity),
		messages: mixedVoiceAnswers,
		session: { ...endedSession('completed'), question_count: 4 },
		scores: [...validScores, systemDesignValid],
		fluency: { ...fluency, spoken_answers: 3 }
	}),
	detail(summary(MOCK_APPLICATION_IDS.voiceDeleted, 'Eko Wibowo', 'review', 'completed', 3.4), {
		...finishedRun(MOCK_RUN_ID, voiceAuthenticity),
		messages: voiceMessages('deleted'),
		scores: [...validScores, systemDesignValid],
		fluency: null
	}),
	detail(summary(MOCK_APPLICATION_IDS.voiceSeven, 'Nina Park', 'review', 'completed', 3.4), {
		...finishedRun(MOCK_RUN_ID, voiceAuthenticity),
		messages: sevenVoiceAnswers,
		session: { ...endedSession('completed'), question_count: 7 },
		scores: [...validScores, systemDesignValid],
		fluency: { ...fluency, spoken_answers: 7, typed_answers: 0 }
	})
];

const nodeTypes: [NodeId, NodeType][] = [
	['planner', 'splitter'],
	['plan_check', 'code'],
	['interviewer', 'worker'],
	['judge', 'gate'],
	['guard', 'code'],
	['scorer', 'worker'],
	['evidence_check', 'code'],
	['authenticity', 'worker'],
	['fluency', 'worker'],
	['recruiter_gate', 'human_gate']
];

/** Rebuilds what `GET /graph-runs/{runId}` reports once a run's replay data has all happened. */
export function graphRunSnapshot(runId: string): GraphRun | undefined {
	const events = mockRunEvents[runId];
	if (!events) return undefined;

	const statuses = new Map<NodeId, NodeStatus>();
	const attempts = new Map<NodeId, number>();
	const models = new Map<NodeId, string | null>();
	let edges: GraphRun['edges'] = [];
	// Report the nodes the run started with, so a run recorded before server#81 keeps eight.
	let types: [NodeId, NodeType][] = nodeTypes;
	let session_id = MOCK_SESSION_ID;
	let status: GraphRun['status'] = 'running';
	let total_tokens_in = 0;
	let total_tokens_out = 0;
	let cost_usd = 0;

	for (const event of events) {
		switch (event.event) {
			case 'run.started':
				edges = event.data.edges;
				types = event.data.nodes.map((node): [NodeId, NodeType] => [node.id, node.type]);
				session_id = event.data.session_id;
				break;
			case 'node.started':
				statuses.set(event.node_id, 'running');
				attempts.set(event.node_id, event.attempt ?? 1);
				models.set(event.node_id, event.data.model);
				break;
			case 'node.completed':
				statuses.set(event.node_id, 'succeeded');
				total_tokens_in += event.data.tokens_in;
				total_tokens_out += event.data.tokens_out;
				cost_usd += event.data.cost_usd;
				break;
			case 'node.failed':
				statuses.set(event.node_id, 'failed');
				break;
			case 'node.skipped':
				statuses.set(event.node_id, 'skipped');
				break;
			case 'run.completed':
				status = event.data.status;
				break;
			case 'run.failed':
				status = 'failed';
				break;
		}
	}

	return {
		id: runId,
		session_id,
		status,
		nodes: types.map(([id, type]) => ({
			id,
			type,
			status: statuses.get(id) ?? 'pending',
			attempts: attempts.get(id) ?? 0,
			model: models.get(id) ?? null
		})),
		edges,
		last_seq: events.length,
		total_tokens_in,
		total_tokens_out,
		cost_usd: Number(cost_usd.toFixed(6))
	};
}
