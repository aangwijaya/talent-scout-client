<script lang="ts">
	import type { RecruiterMessage, Score, Topic } from '$lib/server/api/types';
	import AnswerPlayer from './AnswerPlayer.svelte';
	import InterviewerAvatar from './InterviewerAvatar.svelte';
	import StatusBadge from './StatusBadge.svelte';
	import { entryLine } from './authenticity';
	import { evidenceByMessage, groupByTopic, highlight, speakerLabel } from './review';
	import { answerMode } from './voice-review';

	type Props = {
		messages: readonly RecruiterMessage[];
		topics: readonly Topic[];
		scores: readonly Score[];
		applicantName: string;
		/** The message a "Jump to message" link pointed at; highlighted for 2 seconds. */
		highlighted: string | null;
		/** The BFF route that streams a spoken answer's recording. */
		audioSrc: (messageId: string) => string;
	};

	let { messages, topics, scores, applicantName, highlighted, audioSrc }: Props = $props();

	const groups = $derived(groupByTopic(messages, topics));
	const quotes = $derived(evidenceByMessage(scores));
	/** "Answer 2" in the player labels counts the applicant's answers only. */
	const answerNumbers = $derived(
		new Map(
			messages.filter(({ role }) => role === 'applicant').map(({ id }, index) => [id, index + 1])
		)
	);

	// A jumped-to bubble turns `highlight` with a 2px `warning` outline; colour fades only with motion.
	const BOX =
		'scroll-mt-4 px-4 py-3 text-base leading-[1.55] whitespace-pre-line outline-2 outline-offset-2 [overflow-wrap:anywhere] focus-visible:outline-focus motion-safe:transition-colors';
</script>

{#snippet answerText(message: RecruiterMessage)}
	{#each highlight(message.content, quotes.get(message.id) ?? []) as segment, i (i)}
		{#if segment.quoted}<mark class="rounded-sm bg-highlight text-ink">{segment.text}</mark
			>{:else}{segment.text}{/if}
	{/each}
{/snippet}

<section class="flex flex-col gap-4" aria-labelledby="transcript-heading">
	<header class="flex flex-wrap items-center justify-between gap-2">
		<h2 id="transcript-heading" class="text-subheading font-bold text-ink">Transcript</h2>
		{#if quotes.size > 0}
			<p class="flex items-center gap-2 text-caption text-helper">
				Quoted as evidence:
				<mark class="rounded-sm bg-highlight px-0.5 text-ink">sample</mark>
			</p>
		{/if}
	</header>

	{#each groups as group, index (index)}
		{#if group.topic}
			<div
				class="flex items-center gap-3"
				role="separator"
				aria-label="Topic {group.topic.position}"
			>
				<span class="h-px flex-1 bg-line" aria-hidden="true"></span>
				<span
					class="min-w-0 text-center text-caption font-bold tracking-[0.4px] [overflow-wrap:anywhere] text-muted uppercase"
				>
					Topic {group.topic.position} · {group.topic.title}
				</span>
				<span class="h-px flex-1 bg-line" aria-hidden="true"></span>
			</div>
		{/if}
		{#each group.messages as message (message.id)}
			{@const lit = highlighted === message.id}
			{#if message.role === 'applicant'}
				{@const mode = answerMode(message)}
				{@const spoken = mode?.kind === 'spoken'}
				{@const line = spoken ? null : entryLine(message.entry)}
				<div class="flex flex-col items-end gap-1.5">
					<p class="text-caption font-semibold text-muted">
						{speakerLabel(message, applicantName)}
					</p>
					{#if message.audio}
						<div class="w-full max-w-[85%]">
							<AnswerPlayer
								src={audioSrc(message.id)}
								audio={message.audio}
								number={answerNumbers.get(message.id) ?? 0}
							/>
						</div>
					{/if}
					<p
						id={message.id}
						tabindex="-1"
						class={[
							'max-w-[85%] rounded-[20px_6px_20px_20px] bg-wash text-ink',
							BOX,
							lit ? 'bg-highlight! outline-warning' : 'outline-transparent'
						]}
					>
						{@render answerText(message)}
					</p>
					<p class="flex max-w-[85%] flex-wrap items-center justify-end gap-x-2 gap-y-1">
						<span data-mode={spoken ? 'spoken' : 'typed'} class="contents">
							<StatusBadge status={spoken ? 'spoken' : 'typed'} />
						</span>
						{#if mode?.caption}
							<span class={['text-caption text-helper', spoken && 'font-mono']}>
								{mode.caption}
							</span>
						{/if}
						{#if line}
							<span
								class={[
									'text-body-sm',
									line.pasted ? 'font-medium text-warning-text' : 'text-muted'
								]}
							>
								{line.text}
							</span>
						{/if}
					</p>
				</div>
			{:else}
				<div class="flex items-start gap-2.5">
					{#if message.role === 'assistant'}<InterviewerAvatar />{/if}
					<div class="flex min-w-0 flex-1 flex-col items-start gap-1">
						<p class="text-caption font-semibold text-muted">
							{speakerLabel(message, applicantName)}
						</p>
						<p
							id={message.id}
							tabindex="-1"
							class={[
								'max-w-[88%] rounded-[6px_20px_20px_20px] border border-line bg-card text-body',
								BOX,
								lit ? 'bg-highlight! outline-warning' : 'outline-transparent'
							]}
						>
							{message.content}
						</p>
					</div>
				</div>
			{/if}
		{/each}
	{/each}
</section>
