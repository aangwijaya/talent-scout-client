// The run graph's fixed drawing (DESIGN.md §4): stations and lines on a 1240×725 canvas, so loops
// never cross a step's name and the bottom right stays free for the detail sheet.
import type { NodeId, NodeType } from '$lib/server/api/types';
import type { NodeState, NodeVisual } from '$lib/stores/graph';

export const CANVAS_WIDTH = 1240;
export const CANVAS_HEIGHT = 725;

/** The centre of each station. */
export const NODE_POSITIONS: Record<NodeId, { x: number; y: number }> = {
	planner: { x: 120, y: 110 },
	plan_check: { x: 450, y: 110 },
	interviewer: { x: 780, y: 110 },
	judge: { x: 1110, y: 110 },
	guard: { x: 1110, y: 360 },
	scorer: { x: 780, y: 360 },
	evidence_check: { x: 450, y: 360 },
	authenticity: { x: 120, y: 360 },
	fluency: { x: 120, y: 595 },
	recruiter_gate: { x: 450, y: 595 }
};

export const NODE_TYPE_LABELS: Record<NodeType, string> = {
	splitter: 'splitter',
	worker: 'worker',
	gate: 'gate',
	code: 'code',
	human_gate: 'human gate'
};

export const VISUAL_LABELS: Record<Exclude<NodeVisual, 'retry'>, string> = {
	idle: 'Idle',
	running: 'Running',
	passed: 'Passed',
	failed: 'Failed',
	skipped: 'Skipped',
	gate: 'Your review'
};

export function statusLabel(node: NodeState): string {
	if (node.visual !== 'retry') return VISUAL_LABELS[node.visual];
	return node.maxAttempts ? `Retry ${node.attempt}/${node.maxAttempts}` : 'Retry';
}

/** `z-ai/glm-5.3-flash` → `glm-5.3-flash`. */
export const shortModel = (model: string) => model.slice(model.lastIndexOf('/') + 1);

export type EdgeGeometry = { path: string; label: string; labelX: number; labelY: number };

const edge = (path: string, label: string, labelX: number, labelY: number): EdgeGeometry => ({
	path,
	label,
	labelX,
	labelY
});

/** How far an arrow reaches past the end of its line, which stays hidden behind it. */
export const ARROW_TIP = 7;

/**
 * Absolute `M`, `H`, `V` and `L` commands only. Each label sits beside its line, and each line
 * ends `ARROW_TIP` before the outline of its step, so the arrow touches it.
 */
export const EDGE_GEOMETRY: Record<string, EdgeGeometry> = {
	'planner>planner': edge('M99 82V42H141V78', 'retry', 120, 27),
	'planner>plan_check': edge('M150 99H410', 'planned', 284, 81),
	'plan_check>planner': edge('M418 121H158', 'invalid', 284, 148),
	'plan_check>interviewer': edge('M482 110H740', 'valid', 615, 89),
	'interviewer>interviewer': edge('M759 82V42H801V78', 'retry', 780, 27),
	'interviewer>judge': edge('M810 110H1070', 'answer', 945, 89),
	'judge>guard': edge('M1140 110H1203V360H1150', 'verdict', 1160, 244),
	'guard>interviewer': edge(
		'M1110 328V243H877V155L812.5 132.5',
		'follow_up · next_topic',
		989,
		226
	),
	'guard>scorer': edge('M1078 360H820', 'finish', 945, 339),
	'scorer>evidence_check': edge('M748 348H490', 'scored', 615, 326),
	'evidence_check>scorer': edge('M482 372H742.5', 'retry', 615, 400),
	'evidence_check>authenticity': edge('M417 360H160', 'scored', 285, 339),
	'authenticity>fluency': edge('M90 360H6V595H80', 'scored', 54, 504),
	'fluency>recruiter_gate': edge('M150 595H400.5', 'scored', 285, 574),
	// Older runs end the scoring path without fluency, and runs recorded before server#81 without
	// authenticity too. Both edges stay so their replays still draw.
	'authenticity>recruiter_gate': edge('M90 360H6V595H400.5', 'scored', 54, 504),
	'evidence_check>recruiter_gate': edge('M417 372H340V595H400.5', 'scored', 295, 480)
};

const integer = new Intl.NumberFormat('en-US');
export const formatCount = (n: number) => integer.format(n);
export const formatNodeCost = (usd: number) => `$${usd.toFixed(5)}`;
export const formatDuration = (ms: number) => `${(ms / 1000).toFixed(2)} s`;

/** "+m:ss" from `run.started`. */
export function relativeTime(ts: string, startedAt: string | null): string {
	if (!startedAt) return '+0:00';
	const seconds = Math.max(0, Math.round((Date.parse(ts) - Date.parse(startedAt)) / 1000));
	return `+${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
}
