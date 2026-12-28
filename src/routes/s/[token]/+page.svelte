<script lang="ts">
	import { onDestroy, onMount, tick } from 'svelte';
	import { enhance, type SubmitFunction } from '$app/forms';
	import { invalidateAll } from '$app/navigation';
	import { resolve } from '$app/paths';
	import { page } from '$app/state';
	import LoaderCircle from '@lucide/svelte/icons/loader-circle';
	import AnswerBox from '$lib/components/AnswerBox.svelte';
	import ApplyShell from '$lib/components/ApplyShell.svelte';
	import { canSend } from '$lib/components/composer';
	import InlineError from '$lib/components/InlineError.svelte';
	import MessageBubble from '$lib/components/MessageBubble.svelte';
	import SessionEnd from '$lib/components/SessionEnd.svelte';
	import SessionIntro from '$lib/components/SessionIntro.svelte';
	import VoiceTurn from '$lib/components/VoiceTurn.svelte';
	import TypingIndicator from '$lib/components/TypingIndicator.svelte';
	import { keepSessionStream, replayEvents, type SessionEvent } from '$lib/events';
	import { mockSessionTurns } from '$lib/mock';
	import { createEntryCounter } from '$lib/components/entry-counter';
	import { followEnd } from '$lib/scroll';
	import type { Message, MessageEntry, SessionInfo } from '$lib/server/api/types';
	import {
		answerHeld,
		initialChat,
		inputLocked as isChatLocked,
		rebuildChat,
		reduceChat,
		releaseHeld,
		sendingAnswer,
		typingIndicator
	} from '$lib/stores/chat';
	import type { PageProps } from './$types';

	const COPY = {
		heading: 'Interview',
		topic: (position: number, total: number) => `Topic ${position} of ${total}`,
		timeLeft: 'Time left',
		reconnecting: 'Reconnecting… your draft is kept.',
		timeUp: 'Time is up. Wrapping up your session…',
		retryError: 'The interviewer ran into a temporary problem.',
		fatalError: 'The interviewer ran into a problem. Please wait a moment.'
	};
	const STREAM_RETRY_MS = 5000;
	const LOW_TIME_MS = 2 * 60_000;
	/** A longer title takes a smaller size, so the timer under it stays on the screen. */
	const LONG_TITLE = 60;
	// After `message.completed` the server can still be closing its turn and answer 409
	// `invalid_state`; the held draft is resent on this schedule, then the box unlocks.
	const RESEND_MS = [500, 1000, 2000, 4000];

	let { data }: PageProps = $props();

	// One chat per page visit; the data props only seed it.
	// svelte-ignore state_referenced_locally
	let chat = $state(initialChat(data.session, data.messages));
	let formError = $state<string | null>(null);
	let streamReady = $state(false);
	let reconnecting = $state(false);
	let submitting = $state(false);
	let resendAttempts = 0;
	const entry = createEntryCounter();
	let heldEntry: MessageEntry | null = null;
	let resendTimer: ReturnType<typeof setTimeout> | undefined;
	onDestroy(() => clearTimeout(resendTimer));
	let now = $state(Date.now());
	let answerForm = $state<HTMLFormElement>();
	let retryForm = $state<HTMLFormElement>();

	const mock = $derived(data.sseUrl === null);
	let mockTurns: SessionEvent[][] = [];
	let stopReplay = () => {};

	const ended = $derived(chat.finish_reason !== null);
	const stage = $derived.by(() => {
		switch (chat.finish_reason) {
			case 'time_limit':
				return 'timeout';
			case 'failed':
				return 'interrupted';
			case 'completed':
			case 'question_limit':
			case 'abandoned':
				return 'finished';
			default:
				return chat.status === 'invited' ? 'intro' : 'interview';
		}
	});
	const remainingMs = $derived(
		chat.deadline_at ? Math.max(0, Date.parse(chat.deadline_at) - now) : null
	);
	const timeUp = $derived(remainingMs === 0);
	const lowTime = $derived(remainingMs !== null && remainingMs < LOW_TIME_MS);
	const inputLocked = $derived(isChatLocked(chat) || timeUp || submitting);
	const typing = $derived(timeUp ? null : typingIndicator(chat));
	const countdown = $derived.by(() => {
		if (remainingMs === null) return '';
		const total = Math.ceil(remainingMs / 1000);
		return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, '0')}`;
	});

	const apply = (event: SessionEvent) => (chat = reduceChat(chat, event));

	// svelte-ignore state_referenced_locally
	let voice = $state(data.session.voice);
	const uploadUrl = $derived(resolve('/s/[token]/audio', { token: page.params.token ?? '' }));
	const question = $derived.by(() => {
		if (chat.streaming) {
			return { id: chat.streaming.message_id, text: chat.streaming.text, complete: false };
		}
		const last = chat.messages.findLast((m) => m.role === 'assistant');
		return last ? { id: last.id, text: last.content, complete: true } : null;
	});

	function replayTurn(index: number) {
		const turn = mockTurns[index];
		if (!turn) return;
		stopReplay();
		stopReplay = replayEvents(turn, apply, { delayMs: () => 60 + Math.random() * 90 });
	}

	onMount(() => {
		const timer = setInterval(() => (now = Date.now()), 1000);
		if (mock) {
			streamReady = true;
			const deadline = data.session.deadline_at ?? new Date(Date.now() + 15 * 60_000).toISOString();
			mockTurns = mockSessionTurns(deadline);
			return () => {
				clearInterval(timer);
				stopReplay();
			};
		}
		const sseUrl = data.sseUrl;
		if (!sseUrl || ended) return () => clearInterval(timer);
		// Opened before `POST /start`: the stream accepts invited sessions, so no delta is lost.
		// When the browser gives up, the reload turns an ended/expired session into the 404/410
		// page; if the session is still live, the stream reopens after a pause.
		const { stop } = keepSessionStream(sseUrl, {
			onEvent: apply,
			rebuild: async () => {
				await invalidateAll();
				chat = rebuildChat(chat, data.messages);
			},
			onReady: (ready) => {
				streamReady = ready;
				reconnecting = !ready;
			},
			retryMs: STREAM_RETRY_MS
		});
		return () => {
			clearInterval(timer);
			stop();
		};
	});

	// The end screen replaces a long, scrolled page: show it from its heading.
	$effect(() => {
		if (ended) window.scrollTo({ top: 0, behavior: 'instant' });
	});

	const startSubmit: SubmitFunction = () => {
		submitting = true;
		formError = null;
		return async ({ result }) => {
			submitting = false;
			if (result.type === 'success' && result.data?.session) {
				const session = result.data.session as SessionInfo;
				voice = session.voice;
				chat = {
					...chat,
					status: session.status,
					deadline_at: session.deadline_at,
					current_topic: session.current_topic,
					question_count: session.question_count
				};
				if (mock) {
					mockTurns = mockSessionTurns(session.deadline_at ?? chat.deadline_at ?? '');
					replayTurn(0);
				}
			} else if (result.type === 'failure') {
				formError = String(result.data?.error ?? '');
			}
		};
	};

	const messageSubmit: SubmitFunction = ({ cancel, formData }) => {
		const spoken = formData.has('audio_id');
		if (spoken ? inputLocked || reconnecting : !canSend(chat.draft, inputLocked || reconnecting)) {
			return cancel();
		}
		submitting = true;
		formError = null;
		// An automatic resend keeps the entry measured at the applicant's own Send. In a voice
		// session the answer's form has already set it.
		const own = formData.get('entry');
		const sent: MessageEntry | null =
			heldEntry ?? (typeof own === 'string' ? JSON.parse(own) : entry.snapshot());
		heldEntry = null;
		if (sent) formData.set('entry', JSON.stringify(sent));
		return async ({ result }) => {
			submitting = false;
			if (result.type === 'success' && result.data?.message) {
				resendAttempts = 0;
				entry.reset();
				chat = sendingAnswer(chat, result.data.message as Message);
				if (mock) replayTurn(chat.messages.filter((m) => m.role === 'applicant').length);
			} else if (
				result.type === 'failure' &&
				result.data?.code === 'invalid_state' &&
				!chat.error &&
				resendAttempts < RESEND_MS.length
			) {
				chat = answerHeld(chat);
				heldEntry = sent;
				resendTimer = setTimeout(resendHeld, RESEND_MS[resendAttempts++]);
			} else if (result.type === 'failure') {
				resendAttempts = 0;
				chat = releaseHeld(chat);
				formError = String(result.data?.error ?? '');
			}
		};
	};

	async function resendHeld() {
		if (!chat.held) return;
		chat = releaseHeld(chat);
		// A disabled textarea is left out of the form data, so let it re-enable first.
		await tick();
		answerForm?.requestSubmit();
	}

	const retrySubmit: SubmitFunction = () => {
		formError = null;
		return async ({ result }) => {
			if (result.type === 'success') chat = { ...chat, error: null };
			else if (result.type === 'failure') formError = String(result.data?.error ?? '');
		};
	};
</script>

<svelte:head>
	<title>Screening: {data.session.job_title} · Talent Scout</title>
	<meta name="robots" content="noindex" />
</svelte:head>

{#snippet alerts()}
	{#if chat.error?.retryable}
		<InlineError message={COPY.retryError} onretry={() => retryForm?.requestSubmit()} />
	{:else if chat.error}
		<InlineError message={COPY.fatalError} />
	{/if}
	{#if formError}<InlineError message={formError} />{/if}
	<form
		bind:this={retryForm}
		method="POST"
		action="?/retry"
		use:enhance={retrySubmit}
		hidden
	></form>
	<p class="text-body-sm text-helper empty:hidden" aria-live="polite">
		{#if timeUp}{COPY.timeUp}{/if}
	</p>
{/snippet}

<ApplyShell {stage} space="interview">
	{#if ended}
		<SessionEnd reason={chat.finish_reason ?? 'completed'} jobTitle={data.session.job_title} />
	{:else if chat.status === 'invited'}
		<SessionIntro
			{voice}
			jobTitle={data.session.job_title}
			applicantName={data.session.applicant_name}
			maxMinutes={data.session.max_minutes}
			{streamReady}
			{submitting}
			{formError}
			submit={startSubmit}
		/>
	{:else}
		<div class="interview-columns">
			<!-- On a phone only the timer sticks, so its box must be the whole page. -->
			<div class="min-w-0 max-lg:contents lg:sticky lg:top-[26px]">
				<h1
					class={[
						'text-[18px] leading-[1.2] font-extrabold text-ink lg:leading-[1.08] lg:tracking-[-0.04em]',
						data.session.job_title.length > LONG_TITLE
							? 'lg:text-[27px]'
							: 'lg:text-[clamp(38px,3.6vw,60px)]'
					]}
				>
					{data.session.job_title}
				</h1>
				<div
					class="flex flex-col gap-1 bg-swiss-canvas py-2 max-lg:sticky max-lg:top-0 max-lg:z-10 lg:mt-[22px] lg:gap-[22px] lg:py-0"
				>
					{#if countdown}
						<div
							data-testid="time-left"
							class={[
								'flex items-center justify-between gap-4 px-3.5 py-[9px] leading-none font-bold lg:px-6 lg:py-5',
								lowTime ? 'bg-swiss-highlight text-ink' : 'bg-swiss-brand-strong text-swiss-card'
							]}
						>
							<span class={lowTime ? undefined : 'text-swiss-highlight'}>{COPY.timeLeft}</span>
							<span class="text-[24px] tracking-[-0.04em] tabular-nums lg:text-[48px]">
								{countdown}
							</span>
						</div>
					{/if}
					{#if chat.current_topic}
						<p class="text-body-sm lg:text-base">
							{COPY.topic(chat.current_topic.position, chat.current_topic.total)}
						</p>
					{/if}
					{#if reconnecting}
						<p role="status" class="flex items-center gap-2 text-body-sm text-muted">
							<LoaderCircle
								size={16}
								aria-hidden="true"
								class="shrink-0 text-brand-strong motion-safe:animate-spin"
							/>
							{COPY.reconnecting}
						</p>
					{/if}
				</div>
			</div>

			<div class="apply-stack relative min-w-0" {@attach followEnd}>
				<div class="apply-sheet interview-sheet">
					<h2 class="apply-subhead">{COPY.heading}</h2>
					{#if voice}
						<VoiceTurn
							{voice}
							{question}
							locked={inputLocked}
							{reconnecting}
							{typing}
							bind:draft={chat.draft}
							{entry}
							{uploadUrl}
							submit={messageSubmit}
							bind:form={answerForm}
							onended={() => invalidateAll()}
							{alerts}
						/>
					{:else}
						<div
							role="log"
							aria-live="polite"
							aria-label="Conversation"
							class="flex flex-col gap-[18px] lg:gap-[22px]"
						>
							{#each chat.messages as message (message.id)}
								{#if message.role !== 'system'}
									<MessageBubble role={message.role} content={message.content} />
								{/if}
							{/each}
							{#if chat.streaming}
								<MessageBubble role="assistant" content={chat.streaming.text} streaming />
							{:else if typing}
								<TypingIndicator first={typing === 'first'} />
							{/if}
						</div>
						{@render alerts()}
						<form
							bind:this={answerForm}
							method="POST"
							action="?/message"
							use:enhance={messageSubmit}
						>
							<AnswerBox bind:value={chat.draft} locked={inputLocked} {reconnecting} {entry} />
						</form>
					{/if}
				</div>
			</div>
		</div>
	{/if}
</ApplyShell>
