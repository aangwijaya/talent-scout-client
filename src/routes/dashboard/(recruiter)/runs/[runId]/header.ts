import { PLAIN_NAMES } from '$lib/components/graph-copy';
import { formatCount } from '$lib/components/graph-layout';
import { formatCost } from '$lib/components/review';
import type { RunEvent } from '$lib/events';
import type { GraphRun } from '$lib/server/api/types';

/** Start with the REST totals, then count only work after that snapshot. */
export function runHeader(snapshot: GraphRun, events: readonly RunEvent[]) {
	let { status, cost_usd: cost, total_tokens_in: input, total_tokens_out: output } = snapshot;
	for (const event of events) {
		if (event.event === 'run.completed') {
			({ status, cost_usd: cost, total_tokens_in: input, total_tokens_out: output } = event.data);
		} else if (event.event === 'run.failed') {
			status = 'failed';
		} else if (event.seq > snapshot.last_seq && event.event === 'node.completed') {
			cost += event.data.cost_usd;
			input += event.data.tokens_in;
			output += event.data.tokens_out;
		}
	}
	return {
		status,
		cost: formatCost(cost),
		tokens: `${formatCount(input)} in · ${formatCount(output)} out`
	};
}

/**
 * What the live region says for an event: step starts, failures and retries, and the run's end.
 * Everything else (deltas, edges, checks) is too chatty for a screen reader, so it returns null.
 */
export function announcement(event: RunEvent): string | null {
	switch (event.event) {
		case 'node.started':
			return `${PLAIN_NAMES[event.node_id]} started`;
		case 'node.failed':
			return `${PLAIN_NAMES[event.node_id]} failed${event.data.will_retry ? ', trying again' : ''}`;
		case 'loop.retry':
			return `${PLAIN_NAMES[event.node_id]} runs again, attempt ${event.data.attempt} of ${event.data.max_attempts}`;
		case 'run.completed':
			return 'Run finished';
		case 'run.failed':
			return 'Run failed';
		default:
			return null;
	}
}

/** The newest announceable event among `events`, or null when none of them is worth saying. */
export function latestAnnouncement(events: readonly RunEvent[]): string | null {
	for (let i = events.length - 1; i >= 0; i--) {
		const text = announcement(events[i]);
		if (text) return text;
	}
	return null;
}

/** The seq of the newest received event, or 0 before the first one arrives. */
export const receivedSeq = (events: readonly RunEvent[]) => events.at(-1)?.seq ?? 0;

/**
 * Say at most one message per `ms`: the first at once, then the newest one that arrived meanwhile.
 * A burst of graph events would otherwise flood a screen reader.
 */
export function createAnnouncer(ms: number, say: (text: string) => void) {
	let pending: string | null = null;
	let timer: ReturnType<typeof setTimeout> | undefined;
	const flush = () => {
		if (pending === null) {
			timer = undefined;
			return;
		}
		say(pending);
		pending = null;
		timer = setTimeout(flush, ms);
	};
	return {
		push(text: string) {
			pending = text;
			if (!timer) flush();
		},
		dispose() {
			clearTimeout(timer);
			timer = undefined;
			pending = null;
		}
	};
}
