<script lang="ts">
	import ArrowLeft from '@lucide/svelte/icons/arrow-left';
	import ChevronLeft from '@lucide/svelte/icons/chevron-left';
	import ChevronRight from '@lucide/svelte/icons/chevron-right';
	import Pause from '@lucide/svelte/icons/pause';
	import Play from '@lucide/svelte/icons/play';
	import SkipBack from '@lucide/svelte/icons/skip-back';
	import { untrack } from 'svelte';
	import { MediaQuery } from 'svelte/reactivity';
	import { resolve } from '$app/paths';
	import { page } from '$app/state';
	import GraphView from '$lib/components/GraphView.svelte';
	import PageHeader from '$lib/components/PageHeader.svelte';
	import SegmentedControl from '$lib/components/SegmentedControl.svelte';
	import StatusBadge from '$lib/components/StatusBadge.svelte';
	import type { RunEvent } from '$lib/events';
	import { mockRunEvents } from '$lib/mock';
	import type { NodeId } from '$lib/server/api/types';
	import { initialRunState, reduceRun } from '$lib/stores/graph';
	import {
		createRunConnection,
		eventSourceOpener,
		loginSearch,
		mockReplayOpener,
		requestSseToken,
		type ConnectionStatus
	} from '$lib/stores/run-stream';
	import {
		connectionAlertText,
		isRunEnded,
		liveStatusText,
		showConnectionAlert,
		switchMode,
		type ViewMode
	} from '$lib/stores/run-view';
	import EventList from './EventList.svelte';
	import { createAnnouncer, latestAnnouncement, receivedSeq, runHeader } from './header';
	import NodeDetail from './NodeDetail.svelte';
	import RunNotices from './RunNotices.svelte';
	import StepList from './StepList.svelte';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();

	const PLAY_MS = 700;

	// Below 640px the graph becomes an overview map with a Steps list (DESIGN.md §4 Live graph).
	// One tree at a time, so ids like the detail heading stay unique. SSR renders the desktop tree.
	const phone = new MediaQuery('max-width: 639.98px', false);

	let events = $state.raw<RunEvent[]>([]);
	let connection = $state<ConnectionStatus>('connecting');
	// Live for a running run, else Replay at the last event; the effect below resets it per run.
	let mode = $state<ViewMode>(untrack(() => data.run.status) === 'running' ? 'live' : 'replay');
	/** Events shown in Replay; null follows the newest. */
	let position = $state<number | null>(null);
	let playing = $state(false);
	let pinned = $state<NodeId | null>(null);
	let reconnect = $state<(() => Promise<void>) | null>(null);

	const initial = $derived(initialRunState(data.run));
	const full = $derived(reduceRun(initial, events));
	const shownCount = $derived(mode === 'live' ? events.length : (position ?? events.length));
	const shown = $derived(events.slice(0, shownCount));
	const run = $derived(reduceRun(initial, shown));
	const ended = $derived(isRunEnded(data.run.status, full.status, connection));
	const lastSeq = $derived(receivedSeq(events));
	const header = $derived(runHeader(run));
	const detailId = $derived(pinned ?? run.activeNodeId ?? 'planner');
	const loading = $derived(events.length === 0 && !showConnectionAlert(connection));

	// The polite live region: node starts, failures, retries and the run's end, at most one
	// message per ANNOUNCE_MS so a burst of events doesn't flood a screen reader.
	const ANNOUNCE_MS = 1500;
	let announced = $state('');
	let seen = 0;
	const announcer = createAnnouncer(ANNOUNCE_MS, (text) => (announced = text));

	$effect(() => {
		if (events.length < seen) seen = 0;
		const fresh = events.slice(seen);
		seen = events.length;
		const text = mode === 'live' ? latestAnnouncement(fresh) : null;
		if (text) announcer.push(text);
	});
	// "Connection lost" is the alert banner; coming back from it is said here.
	let wasDown = false;
	$effect(() => {
		const down = showConnectionAlert(connection);
		if (wasDown && connection === 'live') announcer.push('Reconnected');
		wasDown = down;
	});
	$effect(() => () => announcer.dispose());

	const backHref = $derived(
		data.from
			? resolve('/dashboard/(recruiter)/applications/[applicationId]', { applicationId: data.from })
			: resolve('/dashboard/(recruiter)/jobs')
	);

	$effect(() => {
		const { run: snapshot, stream } = data;
		events = [];
		position = null;
		pinned = null;
		mode = snapshot.status === 'running' ? 'live' : 'replay';
		const append = (event: RunEvent) => (events = [...events, event]);

		const live = createRunConnection({
			// Mock mode: a running run arrives gradually, an ended one is already complete.
			openStream: stream
				? eventSourceOpener(stream.url)
				: mockReplayOpener(mockRunEvents[snapshot.id] ?? [], {
						gradual: snapshot.status === 'running'
					}),
			mintToken: () =>
				requestSseToken(
					resolve('/dashboard/(recruiter)/runs/[runId]/sse-token', { runId: snapshot.id })
				),
			onEvent: append,
			onStatus: (status) => (connection = status),
			// A full load: the session is gone, so nothing on this page is worth keeping.
			onSignedOut: () =>
				location.assign(
					`${resolve('/dashboard/login')}?${loginSearch(page.url.pathname + page.url.search)}`
				)
		});
		// The mock opener delivers an ended run synchronously; `append` reads `events`.
		untrack(() => live.open(stream?.sse_token ?? '', 0));
		reconnect = live.reconnect;
		return live.close;
	});

	$effect(() => {
		if (!playing) return;
		const timer = setInterval(() => {
			const next = (position ?? events.length) + 1;
			if (next >= events.length) {
				position = events.length;
				playing = false;
			} else position = next;
		}, PLAY_MS);
		return () => clearInterval(timer);
	});

	// Live is disabled once the run ends; move to Replay, held at the last event so nothing jumps.
	$effect(() => {
		if (ended && mode === 'live') untrack(() => setMode('replay'));
	});

	function setMode(requested: ViewMode) {
		const next = switchMode(requested, { ended, eventCount: events.length });
		if (!next) return;
		({ mode, position } = next);
		playing = false;
	}

	function seek(to: number) {
		position = Math.min(Math.max(to, 1), events.length);
		pinned = null;
	}

	function togglePlay() {
		if (!playing && shownCount >= events.length) position = 1;
		playing = !playing;
	}

	let stepList = $state<StepList>();

	function pickEvent(event: RunEvent, index: number) {
		if (mode === 'replay') {
			playing = false;
			seek(index + 1);
		} else if (event.node_id) pinned = event.node_id;
		// Phones have no detail panel: open the step's row in the Steps list instead.
		if (phone.current && event.node_id) stepList?.reveal(event.node_id);
	}

	const dateTime = new Intl.DateTimeFormat('en-US', {
		month: 'short',
		day: 'numeric',
		year: 'numeric',
		hour: '2-digit',
		minute: '2-digit',
		hour12: false,
		timeZone: 'UTC'
	});
	const startedLabel = $derived(
		full.startedAt ? `${dateTime.format(new Date(full.startedAt))} UTC` : null
	);
	const modeOptions = $derived<
		{ value: ViewMode; label: string; disabled?: boolean; describedby?: string; dot?: string }[]
	>([
		{
			value: 'live',
			label: 'Live',
			disabled: ended,
			describedby: ended ? 'live-ended' : undefined,
			dot: !ended && connection === 'live' ? 'bg-brand motion-safe:animate-pulse' : 'bg-helper'
		},
		{ value: 'replay', label: 'Replay' }
	]);
	const skeleton = 'inline-block rounded-full bg-subtle align-middle motion-safe:animate-pulse';
	const iconButton =
		'inline-flex size-9 cursor-pointer items-center justify-center rounded-full text-muted touch:size-11 max-sm:size-11 hover:bg-subtle focus-visible:ring-2 focus-visible:ring-focus focus-visible:outline-hidden disabled:cursor-not-allowed disabled:text-helper';
	const phoneCard = 'rounded-panel bg-card shadow-card';
</script>

<svelte:head><title>Graph run · Talent Scout</title></svelte:head>

<div class="min-w-0">
	<div class="border-b border-line bg-card px-6 pt-3.5 pb-4 max-sm:px-4">
		<a
			href={backHref}
			class="inline-flex items-center gap-1 rounded-sm text-body-sm font-semibold text-brand-strong hover:underline focus-visible:ring-2 focus-visible:ring-focus focus-visible:outline-hidden max-sm:min-h-11"
		>
			<ArrowLeft size={16} aria-hidden="true" />
			{data.from ? 'Application review' : 'Jobs'}
		</a>
		<div class="mt-1">
			<PageHeader title="Graph run">
				{#snippet badges()}
					<span class="font-mono text-body-sm text-muted">{data.run.id.slice(0, 8)}</span>
					<span class="max-sm:basis-full">
						{#if loading}
							<span aria-hidden="true" class={[skeleton, 'h-6 w-20']}></span>
						{:else}
							<StatusBadge status={header.status} />
						{/if}
					</span>
				{/snippet}
				{#snippet details()}
					<p class="mt-1 max-w-[760px] text-[15px] text-body max-sm:hidden">
						Each box is one step the system took for this interview. Steps tagged <span
							class="font-semibold text-ai-text">AI step</span
						>
						use a language model; <span class="font-semibold text-muted">Code check</span> steps are plain
						rules. Select a step to see what it did.
					</p>
					<p class="mt-1 text-[15px] text-body sm:hidden">
						Each step the system took for this interview. Tap a step to see what it did.
					</p>
					<p class="mt-1 text-body-sm text-muted">
						Session <span class="font-mono">{data.run.session_id.slice(0, 8)}</span
						>{#if startedLabel}
							· started <span class="font-mono">{startedLabel}</span>{/if}
						· Cost
						<span class="font-mono text-ink"
							>{#if loading}<span aria-hidden="true" class={[skeleton, 'h-4 w-16']}
								></span>{:else}{header.cost}{/if}</span
						>
						· Tokens
						<span class="font-mono text-ink"
							>{#if loading}<span aria-hidden="true" class={[skeleton, 'h-4 w-28']}
								></span>{:else}{header.tokens}{/if}</span
						>
					</p>
				{/snippet}
			</PageHeader>
		</div>

		<div class="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2">
			<SegmentedControl
				mode="radio"
				label="View mode"
				options={modeOptions}
				value={mode}
				onchange={setMode}
				class="max-sm:flex max-sm:w-full max-sm:*:h-11 max-sm:*:flex-1"
			/>
			{#if ended}
				<p id="live-ended" class="text-caption text-muted">
					The run has ended, so only replay is available.
				</p>
			{/if}

			{#if mode === 'replay'}
				<div class="flex flex-wrap items-center gap-3 max-sm:w-full">
					<div class="flex items-center gap-1">
						<button
							type="button"
							aria-label="First event"
							class={iconButton}
							disabled={shownCount <= 1}
							onclick={() => seek(1)}><SkipBack size={18} aria-hidden="true" /></button
						>
						<button
							type="button"
							aria-label="Previous event"
							class={iconButton}
							disabled={shownCount <= 1}
							onclick={() => seek(shownCount - 1)}
							><ChevronLeft size={18} aria-hidden="true" /></button
						>
						<button
							type="button"
							aria-label={playing ? 'Pause' : 'Play'}
							disabled={events.length === 0}
							onclick={togglePlay}
							class="inline-flex size-9 cursor-pointer items-center justify-center rounded-full bg-brand-strong text-card hover:shadow-hover focus-visible:ring-2 focus-visible:ring-focus focus-visible:ring-offset-2 focus-visible:outline-hidden disabled:cursor-not-allowed disabled:bg-subtle disabled:text-helper max-sm:size-11 touch:size-11"
						>
							{#if playing}<Pause size={16} fill="currentColor" aria-hidden="true" />{:else}<Play
									size={16}
									fill="currentColor"
									aria-hidden="true"
								/>{/if}
						</button>
						<button
							type="button"
							aria-label="Next event"
							class={iconButton}
							disabled={shownCount >= events.length}
							onclick={() => seek(shownCount + 1)}
							><ChevronRight size={18} aria-hidden="true" /></button
						>
					</div>
					<label class="sr-only" for="replay-position">Replay position</label>
					<input
						id="replay-position"
						type="range"
						min="1"
						max={Math.max(events.length, 1)}
						value={shownCount}
						disabled={events.length === 0}
						oninput={(e) => {
							playing = false;
							seek(Number(e.currentTarget.value));
						}}
						class="w-40 accent-brand-strong max-sm:order-last max-sm:w-full"
					/>
					<span class="text-caption text-muted max-sm:ml-auto">
						Event <span class="font-mono">{shown.at(-1)?.seq ?? 0}</span> of
						<span class="font-mono">{lastSeq}</span>
					</span>
				</div>
			{:else}
				<!-- Not live: it changes on every event. The announcer below speaks for it. -->
				<p class="text-caption text-muted">
					{liveStatusText(connection, ended, lastSeq)}
				</p>
			{/if}
		</div>
		<p role="status" class="sr-only">{announced}</p>
	</div>

	<RunNotices
		connection={showConnectionAlert(connection) ? connectionAlertText(mode, lastSeq) : null}
		reconnecting={connection === 'reconnecting'}
		onreconnect={() => reconnect?.()}
		runError={run.status === 'failed' ? (run.error ?? '') : null}
	/>

	{#if phone.current}
		<div class="flex flex-col gap-4 bg-canvas px-4 py-4">
			<section aria-labelledby="overview-title" class={[phoneCard, 'p-4']}>
				<div class="flex flex-wrap items-baseline justify-between gap-x-2">
					<h2 id="overview-title" class="text-body-sm font-bold text-ink">Overview</h2>
					<p class="text-caption text-muted">The step list below is the same graph</p>
				</div>
				{#if !loading}
					<div class="mt-2">
						<GraphView {run} selectedId={null} onselect={() => {}} decorative />
					</div>
				{/if}
			</section>
			<section aria-labelledby="steps-title" class={[phoneCard, 'overflow-hidden']}>
				<h2 id="steps-title" class="px-4 pt-4 pb-2 text-body-sm font-bold text-ink">Steps</h2>
				<StepList bind:this={stepList} {run} applicationId={data.from} />
			</section>
			<div class={phoneCard}>
				<EventList events={shown} startedAt={full.startedAt} onpick={pickEvent} collapseTo={5} />
			</div>
		</div>
	{:else}
		<div class="flex flex-wrap">
			<section
				aria-label="Graph"
				class="min-w-0 shrink grow-[999] basis-[640px] bg-canvas px-6 pt-7 pb-6"
			>
				{#if loading}
					<div role="status" aria-label="Loading graph run" class="overflow-hidden">
						<div class="flex flex-wrap gap-6">
							{#each [0, 1, 2, 3, 4, 5, 6, 7] as i (i)}
								<span class="h-16 w-[200px] rounded-panel bg-subtle motion-safe:animate-pulse"
								></span>
							{/each}
						</div>
					</div>
				{:else}
					<GraphView {run} selectedId={pinned} onselect={(id) => (pinned = id)} />
				{/if}
			</section>
			<aside
				class="flex max-h-[calc(100dvh-3.5rem)] min-w-0 grow basis-[360px] flex-col border-line bg-card min-[1000px]:border-l"
			>
				{#if loading}
					<div class="flex flex-col gap-3 p-6" aria-hidden="true">
						{#each [48, 32, 64, 40, 56] as w (w)}
							<span class="h-4 rounded-full bg-subtle motion-safe:animate-pulse" style:width="{w}%"
							></span>
						{/each}
					</div>
				{:else}
					<NodeDetail
						node={run.nodes[detailId]}
						pinned={pinned !== null}
						applicationId={data.from}
						onfollow={() => (pinned = null)}
					/>
					<EventList events={shown} startedAt={full.startedAt} onpick={pickEvent} />
				{/if}
			</aside>
		</div>
	{/if}
</div>
