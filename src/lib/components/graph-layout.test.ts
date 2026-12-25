import { describe, expect, it } from 'vitest';
import type { NodeId } from '$lib/server/api/types';
import { NODE_IDS } from '$lib/stores/graph';
import { CANVAS_HEIGHT, CANVAS_WIDTH, EDGE_GEOMETRY, NODE_POSITIONS } from './graph-layout';

type Point = [number, number];

/** The corners of an `M x y H x V y L x y` path. */
function points(path: string): Point[] {
	let x = 0;
	let y = 0;
	return [...path.matchAll(/([MLHV])([\d.]+)(?: ([\d.]+))?/g)].map(([, command, a, b]) => {
		if (command !== 'V') x = Number(a);
		if (command === 'V') y = Number(a);
		if (b !== undefined) y = Number(b);
		return [x, y];
	});
}

/** A station's shape, its name and its status word. */
function block(id: NodeId) {
	const { x, y } = NODE_POSITIONS[id];
	return { left: x - 84, right: x + 84, top: y + 45, bottom: y + 100 };
}

const samples = (path: string): Point[] =>
	points(path).flatMap(([bx, by], i, all) => {
		if (i === 0) return [];
		const [ax, ay] = all[i - 1];
		return Array.from({ length: 101 }, (_, k): Point => {
			const at = k / 100;
			return [ax + (bx - ax) * at, ay + (by - ay) * at];
		});
	});

describe('graph layout', () => {
	it('keeps every step, its name and its status inside the canvas, apart from the others', () => {
		for (const id of NODE_IDS) {
			const { left, right, bottom } = block(id);
			expect(left, id).toBeGreaterThanOrEqual(0);
			expect(right, id).toBeLessThanOrEqual(CANVAS_WIDTH);
			expect(bottom, id).toBeLessThanOrEqual(CANVAS_HEIGHT);
			for (const other of NODE_IDS) {
				if (other === id) continue;
				const a = NODE_POSITIONS[id];
				const b = NODE_POSITIONS[other];
				expect(Math.abs(a.x - b.x) >= 168 || Math.abs(a.y - b.y) >= 140, `${id} ${other}`).toBe(
					true
				);
			}
		}
	});

	it('leaves the bottom right free for the detail sheet', () => {
		for (const id of NODE_IDS) {
			const { right, bottom } = block(id);
			expect(right <= 545 || bottom <= 470, id).toBe(true);
		}
		for (const [id, { path }] of Object.entries(EDGE_GEOMETRY))
			for (const [x, y] of points(path)) expect(x <= 545 || y <= 470, id).toBe(true);
	});

	// The older edges only appear in runs recorded without the steps they go around.
	const absent: Record<string, NodeId[]> = {
		'evidence_check>recruiter_gate': ['authenticity', 'fluency'],
		'authenticity>recruiter_gate': ['fluency']
	};

	it.each(Object.entries(EDGE_GEOMETRY))('%s crosses no step name', (id, { path }) => {
		const names = NODE_IDS.filter((node) => !absent[id]?.includes(node)).map(block);
		for (const [x, y] of samples(path))
			for (const box of names)
				expect(x > box.left && x < box.right && y > box.top && y < box.bottom, `${x},${y}`).toBe(
					false
				);
	});

	it.each(Object.entries(EDGE_GEOMETRY))('%s ends at its step', (id, { path }) => {
		const [from, to] = id.split('>') as [NodeId, NodeId];
		const corners = points(path);
		for (const [node, [x, y]] of [
			[from, corners[0]],
			[to, corners.at(-1)!]
		] as const) {
			const at = NODE_POSITIONS[node];
			expect(Math.hypot(x - at.x, y - at.y), node).toBeLessThan(50);
		}
	});
});
