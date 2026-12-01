<script lang="ts">
	import Clipboard from '@lucide/svelte/icons/clipboard';
	import Keyboard from '@lucide/svelte/icons/keyboard';
	import Mic from '@lucide/svelte/icons/mic';
	import type { RecruiterMessage, Score, Topic } from '$lib/server/api/types';
	import AnswerPlayer from './AnswerPlayer.svelte';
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

	const BOX =
		'scroll-mt-4 outline-2 outline-offset-2 [overflow-wrap:anywhere] motion-safe:transition-colors';
</script>

{#snippet answerText(message: RecruiterMessage)}
	{#each highlight(message.content, quotes.get(message.id) ?? []) as segment, i (i)}
		{#if segment.quoted}<mark class="border-b-2 border-warning bg-highlight text-body"
				>{segment.text}</mark
			>{:else}{segment.text}{/if}
	{/each}
{/snippet}

<section class="rounded-panel border border-line bg-card" aria-labelledby="transcript-heading">
	<header
		class="flex flex-wrap items-center justify-between gap-2 border-b border-line px-4 py-3 sm:px-5"
	>
		<h2 id="transcript-heading" class="text-subheading font-semibold text-ink">Transcript</h2>
		{#if quotes.size > 0}
			<p class="flex items-center gap-2 text-caption text-helper">
				Quoted as evidence:
				<mark class="border-b-2 border-warning bg-highlight px-0.5 text-body">sample</mark>
			</p>
		{/if}
	</header>

	<!-- The region scrolls on its own, so it takes focus for keyboard scrolling. -->
	<!-- svelte-ignore a11y_no_noninteractive_tabindex -->
	<div
		role="region"
		aria-label="Transcript messages"
		tabindex="0"
		class="flex max-h-[calc(100dvh-12rem)] flex-col gap-4 overflow-y-auto p-4 focus-visible:ring-2 focus-visible:ring-focus focus-visible:outline-hidden sm:p-5"
	>
		{#each groups as group, index (index)}
			{#if group.topic}
				<div class="flex items-center gap-2 text-caption text-muted">
					<span class="rounded-full bg-subtle px-2 py-0.5 font-medium whitespace-nowrap">
						Topic {group.topic.position}
					</span>
					<span class="min-w-0 [overflow-wrap:anywhere]">{group.topic.title}</span>
					<span class="h-px flex-1 bg-line" aria-hidden="true"></span>
				</div>
			{/if}
			{#each group.messages as message (message.id)}
				{@const mine = message.role === 'applicant'}
				{@const mode = answerMode(message)}
				{@const lit = highlighted === message.id}
				<div class={['flex flex-col gap-1', mine ? 'items-end' : 'items-start']}>
					<p class="text-caption text-helper">{speakerLabel(message, applicantName)}</p>
					{#if mode}
						{@const spoken = mode.kind === 'spoken'}
						<div
							id={message.id}
							tabindex="-1"
							class={[
								'flex w-full max-w-[85%] flex-col gap-2 rounded-panel border border-line bg-card px-4 py-3',
								BOX,
								lit ? 'bg-highlight! outline-warning' : 'outline-transparent'
							]}
						>
							<p class="flex flex-wrap items-center gap-2 text-caption">
								<span
									data-mode={mode.kind}
									class={[
										'inline-flex items-center gap-1 rounded-full px-2 py-0.5 font-medium',
										spoken ? 'bg-wash text-brand-strong' : 'bg-subtle text-muted'
									]}
								>
									{#if spoken}<Mic size={12} aria-hidden="true" />Spoken{:else}<Keyboard
											size={12}
											aria-hidden="true"
										/>Typed{/if}
								</span>
								{#if mode.caption}
									<span class={['text-helper', spoken && 'font-mono']}>{mode.caption}</span>
								{/if}
							</p>
							<p class="text-base whitespace-pre-line text-body">{@render answerText(message)}</p>
							{#if message.audio}
								<AnswerPlayer
									src={audioSrc(message.id)}
									audio={message.audio}
									number={answerNumbers.get(message.id) ?? 0}
								/>
							{/if}
						</div>
					{:else}
						<p
							id={message.id}
							tabindex="-1"
							class={[
								'max-w-[85%] px-4 py-3 text-base whitespace-pre-line text-body',
								BOX,
								mine
									? 'rounded-panel rounded-tr-sm bg-wash'
									: 'rounded-panel rounded-tl-sm border border-line bg-card',
								lit ? 'bg-highlight! outline-warning' : 'outline-transparent'
							]}
						>
							{#if mine}{@render answerText(message)}{:else}{message.content}{/if}
						</p>
					{/if}
					{#if mine && mode?.kind !== 'spoken'}
						{@const line = entryLine(message.entry)}
						{#if line}
							<p
								role="note"
								aria-label={line.label}
								class={[
									'flex items-center gap-1.5 font-mono text-caption font-medium',
									line.pasted ? 'text-warning-text' : 'text-helper'
								]}
							>
								{#if line.pasted}<Clipboard size={13} aria-hidden="true" />{:else}<Keyboard
										size={13}
										aria-hidden="true"
									/>{/if}<span aria-hidden="true">{line.text}</span>
							</p>
						{/if}
					{/if}
				</div>
			{/each}
		{/each}
	</div>
</section>
