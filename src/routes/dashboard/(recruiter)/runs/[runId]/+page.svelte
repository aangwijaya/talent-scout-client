<script lang="ts">
	import ChevronRight from '@lucide/svelte/icons/chevron-right';
	import { untrack } from 'svelte';
	import { resolve } from '$app/paths';
	import { page } from '$app/state';
	import Button from '$lib/components/Button.svelte';
	import ReplayStage from '$lib/components/ReplayStage.svelte';
	import SegmentedControl from '$lib/components/SegmentedControl.svelte';
	import StatusBadge from '$lib/components/StatusBadge.svelte';
	import { runLines, runMoments, runSteps } from '$lib/components/graph-replay';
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
	import { createAnnouncer, latestAnnouncement, receivedSeq, runHeader } from './header';
	import NodeDetail from './NodeDetail.svelte';
	import RunNotices from './RunNotices.svelte';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();

	const PLAY_MS = 700;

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
	const steps = $derived(runSteps(run));
	const lines = $derived(runLines(run));
	const moments = $derived(runMoments(events, full.startedAt));
	const loading = $derived(events.length === 0 && !showConnectionAlert(connection));
	const liveText = $derived(mode === 'live' ? liveStatusText(connection, ended, lastSeq) : null);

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

	/** Choosing an event of a live run leaves Live and holds the replay at that event. */
	function seek(to: number) {
		if (mode === 'live') setMode('replay');
		playing = false;
		position = Math.min(Math.max(to, 1), events.length);
		pinned = null;
	}

	function togglePlay() {
		if (!playing && shownCount >= events.length) position = 1;
		playing = !playing;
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
			dot:
				!ended && connection === 'live'
					? 'bg-swiss-brand motion-safe:animate-pulse'
					: 'bg-swiss-line-strong'
		},
		{ value: 'replay', label: 'Replay' }
	]);
	const skeleton = 'inline-block bg-swiss-line align-middle motion-safe:animate-pulse';
	const crumb = 'inline-flex min-h-11 min-w-11 items-center font-semibold hover:underline';
</script>

<svelte:head><title>Graph run · Talent Scout</title></svelte:head>

<div class="run min-w-0">
	<header class="pb-4">
		<nav aria-label="Breadcrumb" class="mb-1 flex flex-wrap items-center gap-x-1 text-[15px]">
			<a href={resolve('/dashboard/(recruiter)/jobs')} class={crumb}>Jobs</a>
			<ChevronRight size={15} aria-hidden="true" class="shrink-0 text-swiss-muted" />
			{#if data.from}
				<a
					href={resolve('/dashboard/(recruiter)/applications/[applicationId]', {
						applicationId: data.from
					})}
					class={crumb}>Application review</a
				>
				<ChevronRight
					size={15}
					aria-hidden="true"
					class="shrink-0 text-swiss-muted max-sm:hidden"
				/>
			{/if}
			<span aria-current="page" class={['text-swiss-muted', data.from && 'max-sm:hidden']}
				>Graph run</span
			>
		</nav>

		<div class="flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
			<div class="flex min-w-0 flex-wrap items-center gap-x-4 gap-y-1.5">
				<h1
					class="text-[32px] leading-[1.08] font-extrabold tracking-[-0.04em] lg:text-[clamp(36px,3vw,48px)]"
				>
					Graph run
				</h1>
				<span class="font-mono text-[15px] text-swiss-muted">{data.run.id.slice(0, 8)}</span>
				{#if loading}
					<span aria-hidden="true" class={[skeleton, 'h-6 w-20']}></span>
				{:else}
					<StatusBadge status={header.status} />
				{/if}
			</div>
			{#if data.from}
				<Button
					href={resolve('/dashboard/(recruiter)/applications/[applicationId]', {
						applicationId: data.from
					})}
					class="max-lg:hidden">Back to review</Button
				>
			{/if}
		</div>

		<div class="mt-2 flex flex-wrap items-end justify-between gap-x-8 gap-y-1">
			<dl class="flex flex-wrap gap-x-5 gap-y-1 py-2 text-[15px]">
				{#snippet fact(label: string, value: string | null, width: string)}
					<div class="flex gap-1.5">
						<dt class="text-swiss-muted">{label}</dt>
						<dd class="font-mono">
							{#if value === null}
								<span aria-hidden="true" class={[skeleton, 'h-4', width]}></span>
							{:else}{value}{/if}
						</dd>
					</div>
				{/snippet}
				{@render fact('Session', data.run.session_id.slice(0, 8), '')}
				{#if startedLabel}{@render fact('Started', startedLabel, '')}{/if}
				{@render fact('Cost', loading ? null : header.cost, 'w-16')}
				{@render fact('Tokens', loading ? null : header.tokens, 'w-28')}
			</dl>
			<div class="flex flex-wrap items-center gap-x-4">
				{#if ended}
					<p id="live-ended" class="text-[14px] text-swiss-muted">
						The run has ended, so only replay is available.
					</p>
				{/if}
				<SegmentedControl
					mode="radio"
					label="View mode"
					options={modeOptions}
					value={mode}
					onchange={setMode}
					underline
				/>
			</div>
		</div>
		<p role="status" class="sr-only">{announced}</p>
	</header>

	<RunNotices
		connection={showConnectionAlert(connection) ? connectionAlertText(mode, lastSeq) : null}
		reconnecting={connection === 'reconnecting'}
		onreconnect={() => reconnect?.()}
		runError={run.status === 'failed' ? (run.error ?? '') : null}
	/>

	<!-- Phones: the dark plot runs to both edges of the screen. -->
	<section aria-label="Graph" class="max-sm:-mx-[5.5556%] sm:max-lg:-mx-[6.1798%]">
		{#if loading}
			<div class="h-[560px] bg-obsidian px-8 py-5 text-paper max-lg:px-5">
				<p class="text-[15px]">{liveText ?? 'Loading the events of this run'}</p>
				<div role="status" aria-label="Loading graph run" class="mt-6 grid grid-cols-4 gap-6">
					{#each [1, 2, 3, 4, 5, 6, 7, 8] as i (i)}
						<span class="h-14 bg-paper/15 motion-safe:animate-pulse"></span>
					{/each}
				</div>
			</div>
		{:else}
			<ReplayStage
				title={mode === 'live' ? 'Live run' : 'Run replay'}
				{steps}
				{lines}
				{moments}
				position={shownCount}
				current={run.status === 'failed'
					? (moments[shownCount - 1]?.step ?? null)
					: run.activeNodeId}
				selected={pinned}
				{playing}
				{ended}
				failed={full.status === 'failed' || data.run.status === 'failed'}
				live={liveText}
				onselect={(id) => (pinned = id)}
				onseek={seek}
				ontoggle={togglePlay}
			>
				{#snippet sheet(id)}
					<NodeDetail node={run.nodes[id]} applicationId={data.from} />
				{/snippet}
			</ReplayStage>
		{/if}
	</section>
</div>
