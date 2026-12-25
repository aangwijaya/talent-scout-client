<script lang="ts">
	import ArrowLeft from '@lucide/svelte/icons/arrow-left';
	import MessageSquare from '@lucide/svelte/icons/message-square';
	import Mic from '@lucide/svelte/icons/mic';
	import type { RecruiterMessage, Score, Topic } from '$lib/server/api/types';
	import { formatClock } from '$lib/voice/answer';
	import AnswerPlayer from './AnswerPlayer.svelte';
	import { entryLine } from './authenticity';
	import {
		answerNumbers,
		evidenceByMessage,
		groupByTopic,
		highlight,
		speakerLabel
	} from './review';
	import { answerMode } from './voice-review';

	type Props = {
		messages: readonly RecruiterMessage[];
		topics: readonly Topic[];
		scores: readonly Score[];
		applicantName: string;
		/** The answer and quote a "Jump to answer" link pointed at, until "Back to score". */
		pointed: { messageId: string; quote: string } | null;
		onback: () => void;
		/** The BFF route that streams a spoken answer's recording. */
		audioSrc: (messageId: string) => string;
	};

	let { messages, topics, scores, applicantName, pointed, onback, audioSrc }: Props = $props();

	const groups = $derived(groupByTopic(messages, topics));
	const quotes = $derived(evidenceByMessage(scores));
	const numbers = $derived(answerNumbers(messages));

	/** "Spoken · English", "Typed · Chose to type"; the length only when no player shows it. */
	function modeText(message: RecruiterMessage): string {
		const mode = answerMode(message);
		const { audio } = message;
		return [
			mode?.kind === 'spoken' ? 'Spoken' : 'Typed',
			mode?.caption,
			audio && audio.status !== 'available' && formatClock(audio.duration_ms)
		]
			.filter(Boolean)
			.join(' · ');
	}

	const BUBBLE =
		'max-w-full scroll-mt-20 px-3.5 py-[13px] text-base leading-[1.52] outline-offset-3 lg:px-5 lg:py-[17px] lg:text-[17px]';
	const BY_LINE = 'flex max-w-full flex-wrap items-center gap-x-2 text-body-sm text-swiss-muted';
</script>

{#snippet answerText(message: RecruiterMessage)}
	{#each highlight(message.content, quotes.get(message.id) ?? []) as segment, i (i)}
		{#if segment.quoted}<mark
				class={[
					'bg-swiss-highlight box-decoration-clone px-0.5 text-swiss-ink',
					pointed?.messageId === message.id &&
						segment.text.includes(pointed.quote) &&
						'underline decoration-2 underline-offset-3'
				]}>{segment.text}</mark
			>{:else}{segment.text}{/if}
	{/each}
{/snippet}

<section class="flex flex-col gap-[18px]" aria-labelledby="transcript-heading">
	<h2
		id="transcript-heading"
		class="text-[27px] leading-tight font-extrabold tracking-[-0.04em] text-swiss-ink max-lg:sr-only"
	>
		Transcript
	</h2>

	{#each groups as group, index (index)}
		{#if group.topic}
			<div class="mt-2 flex items-center gap-3">
				<h3 class="min-w-0 text-body-sm font-bold text-swiss-muted">{group.topic.title}</h3>
				<span class="h-px min-w-4 flex-1 bg-swiss-line" aria-hidden="true"></span>
			</div>
		{/if}
		{#each group.messages as message (message.id)}
			{@const speaker = speakerLabel(message, applicantName)}
			{@const isPointed = pointed?.messageId === message.id}
			{#if message.role === 'applicant'}
				{@const spoken = message.entry?.mode === 'spoken'}
				{@const line = spoken ? null : entryLine(message.entry)}
				<div class="flex w-[94%] flex-col items-end gap-1.5 self-end lg:w-[88%]">
					<p class={[BY_LINE, 'justify-end']}>
						<span class="min-w-0 font-bold text-swiss-ink">{speaker.name}</span>
						<span data-mode={spoken ? 'spoken' : 'typed'}>{modeText(message)}</span>
						{#if spoken}<Mic size={15} aria-hidden="true" class="text-swiss-stroke" />{/if}
					</p>
					<div
						id={message.id}
						tabindex="-1"
						data-pointed={isPointed ? '' : undefined}
						class={[
							BUBBLE,
							'review-dark rounded-[16px_2px_16px_16px] bg-swiss-ink text-swiss-card',
							message.audio && 'w-full',
							isPointed && 'outline-2 outline-orchid'
						]}
					>
						{#if message.audio}
							<AnswerPlayer
								src={audioSrc(message.id)}
								audio={message.audio}
								number={numbers.get(message.id) ?? 0}
							/>
						{/if}
						<p class="whitespace-pre-line">{@render answerText(message)}</p>
					</div>
					{#if line}
						<p class={['text-right text-body-sm', line.pasted ? 'font-bold' : 'text-swiss-muted']}>
							{line.text}
						</p>
					{/if}
					{#if isPointed}
						<button
							type="button"
							onclick={onback}
							class="inline-flex min-h-11 cursor-pointer items-center gap-1.5 text-body-sm font-bold text-swiss-brand hover:underline"
						>
							<ArrowLeft size={16} aria-hidden="true" />Back to score
						</button>
					{/if}
				</div>
			{:else}
				<div class="flex w-[94%] flex-col items-start gap-1.5 not-first:mt-1 lg:w-[88%]">
					<p class={BY_LINE}>
						<span class="inline-flex items-center gap-1.5 font-bold text-swiss-ink">
							{#if message.role === 'assistant'}
								<MessageSquare size={15} aria-hidden="true" class="text-swiss-stroke" />
							{/if}
							{speaker.name}
						</span>
						{#if speaker.kind}<span>{speaker.kind}</span>{/if}
					</p>
					<div
						id={message.id}
						tabindex="-1"
						data-pointed={isPointed ? '' : undefined}
						class={[
							BUBBLE,
							'rounded-[2px_16px_16px_16px] border border-swiss-line bg-swiss-card text-swiss-ink',
							isPointed && 'outline-2 outline-orchid'
						]}
					>
						<p class="whitespace-pre-line">{message.content}</p>
					</div>
					{#if isPointed}
						<button
							type="button"
							onclick={onback}
							class="inline-flex min-h-11 cursor-pointer items-center gap-1.5 text-body-sm font-bold text-swiss-brand hover:underline"
						>
							<ArrowLeft size={16} aria-hidden="true" />Back to score
						</button>
					{/if}
				</div>
			{/if}
		{/each}
	{/each}
</section>
