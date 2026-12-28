// What the graph, the controls and the event list draw. A real run and the landing sample both
// become these, so the drawing itself holds no data.
import type { EdgeLabel, RunEvent } from '$lib/events';
import type { NodeId } from '$lib/server/api/types';
import { edgeId, type NodeVisual, type RunState } from '$lib/stores/graph';
import { RUN_ORDER, eventLines } from './graph-copy';
import { relativeTime, statusLabel } from './graph-layout';
import { formatCost } from './review';

export type GraphStep = {
	id: NodeId;
	visual: NodeVisual;
	/** The state in words. */
	status: string;
	attempt?: number;
};
export type GraphLine = { id: string; state: 'idle' | 'taken' | 'latest'; retry: boolean };
export type Moment = {
	edge?: { from: NodeId; to: NodeId; label?: EdgeLabel };
	step: NodeId;
	title: string;
	/** The step's state at this event, when it differs from the step's own status. */
	state?: string;
	detail?: string | null;
	raw?: string;
	time?: string;
	/** The end of a failed run: the position of the last event before the skipped steps. */
	failedAt?: number;
};

/** A repeated path may carry more than one verdict in the same run. */
export function momentEdges(moments: readonly Moment[]) {
	const paths = new Map<string, { id: string; from: NodeId; to: NodeId; labels: EdgeLabel[] }>();
	for (const { edge } of moments) {
		if (!edge) continue;
		const { from, to, label } = edge;
		const id = edgeId(from, to);
		let path = paths.get(id);
		if (!path) {
			path = { id, from, to, labels: [] };
			paths.set(id, path);
		}
		if (label && !path.labels.includes(label)) path.labels.push(label);
	}
	return [...paths.values()];
}

/** Steps are numbered by their place in this run, so an older run has no gaps. */
export const stepNumber = (steps: readonly GraphStep[], id: NodeId) =>
	String(steps.findIndex((step) => step.id === id) + 1).padStart(2, '0');

export const runSteps = (run: RunState): GraphStep[] =>
	RUN_ORDER.filter((id) => id in run.nodes).map((id) => {
		const node = run.nodes[id];
		return {
			id,
			visual: node.visual,
			status: statusLabel(node),
			attempt: node.attempt ?? undefined
		};
	});

export const runLines = (run: RunState): GraphLine[] =>
	run.edges
		.filter(({ from, to }) => from in run.nodes && to in run.nodes)
		.map(({ id, taken, retryPath }) => ({
			id,
			state: id === run.latestEdgeId ? 'latest' : taken ? 'taken' : 'idle',
			retry: retryPath
		}));

export function runMoments(events: readonly RunEvent[], startedAt: string | null): Moment[] {
	const lines = eventLines(events, formatCost);
	let step: NodeId = 'planner';
	// The last event before the steps a failure skips.
	let reached: { step: NodeId; position: number } = { step, position: 1 };
	return events.map((event, i) => {
		// The same step as `activeNodeId` in the run state: a line belongs to the step it leaves,
		// except the last one, because your decision never starts by itself. A failed run ends at
		// the step that failed, not at the last skipped one.
		const failed = event.event === 'run.failed';
		const opensGate = event.event === 'edge.traversed' && event.data.to === 'recruiter_gate';
		if (failed) step = reached.step;
		else step = event.node_id ?? (opensGate ? 'recruiter_gate' : step);
		if (!failed && event.event !== 'node.skipped') reached = { step, position: i + 1 };
		const { sentence, detail, raw } = lines[i];
		return {
			step,
			edge: event.event === 'edge.traversed' ? event.data : undefined,
			title: sentence,
			detail,
			raw,
			time: relativeTime(event.ts, startedAt),
			failedAt: failed ? reached.position : undefined
		};
	});
}

/**
 * The nearest moments of another step on each side of `shown`: around its last event up to
 * `position`, or around its first one when it has not run yet.
 */
export function neighbours(
	moments: readonly Moment[],
	position: number,
	shown: NodeId
): [Moment | null, Moment | null] {
	const own = ({ step }: Moment) => step === shown;
	const other = (moment: Moment) => !own(moment);
	const end = moments[position - 1]?.failedAt ?? position;
	const last = moments.slice(0, end).findLastIndex(own);
	const at = last === -1 ? Math.max(moments.findIndex(own), 0) : last;
	return [moments.slice(0, at).findLast(other) ?? null, moments.slice(at).find(other) ?? null];
}

/** A finger's movement as a step: 1 forward, -1 back, 0 when it could be a scroll. */
export const swipeStep = (dx: number, dy: number): -1 | 0 | 1 =>
	Math.abs(dx) > 50 && Math.abs(dx) > 1.6 * Math.abs(dy) ? (dx < 0 ? 1 : -1) : 0;
