<script lang="ts">
	import { enhance, type SubmitFunction } from '$app/forms';
	import Clock from '@lucide/svelte/icons/clock';
	import Lock from '@lucide/svelte/icons/lock';
	import MessageSquare from '@lucide/svelte/icons/message-square';
	import Mic from '@lucide/svelte/icons/mic';
	import RotateCcw from '@lucide/svelte/icons/rotate-ccw';
	import type { VoiceSession } from '$lib/server/api/types';
	import Button from './Button.svelte';
	import InlineError from './InlineError.svelte';
	import Notice from './Notice.svelte';

	type Props = {
		voice: VoiceSession | null;
		applicantName: string;
		maxMinutes: number;
		streamReady: boolean;
		submitting: boolean;
		formError: string | null;
		/** The page's `?/start` handler. */
		submit: SubmitFunction;
	};

	let { voice, applicantName, maxMinutes, streamReady, submitting, formError, submit }: Props =
		$props();

	const COPY = {
		greeting: (name: string) => `Hi ${name},`,
		heading: 'Before you start',
		rules: [
			{
				icon: Clock,
				text: (minutes: number) =>
					`The conversation takes about ${minutes} minutes. A timer starts when you press Start.`
			},
			{
				icon: MessageSquare,
				text: () =>
					'An AI interviewer asks a few questions about your experience. Answer in your own words.'
			},
			{
				icon: Lock,
				text: () =>
					'Wait for each question to finish before you reply. You cannot edit an answer once sent.'
			},
			{
				icon: RotateCcw,
				text: () => 'If you refresh or lose your connection, open this link again to continue.'
			}
		],
		entryNotice: 'We note whether answers were typed or pasted. A person reviews this.',
		voiceBody: (seconds: number) => {
			const minutes = Math.max(1, Math.round(seconds / 60));
			const limit = `${minutes} minute${minutes === 1 ? '' : 's'}`;
			return `This interview is spoken, in English. Questions are read aloud, and you answer by speaking, up to ${limit} per answer.`;
		},
		recordingsHeading: 'About your recordings',
		// FR-16 consent copy, word for word.
		voiceConsent:
			'Your spoken answers are recorded and transcribed by a third-party service (Groq). The recordings are kept for 30 days so the recruiter can listen, then deleted. You can answer in text instead.',
		// FR-15.
		voiceEntryNotice:
			'We note how answers were given (typed, pasted or spoken). A person reviews this.',
		startVoice: 'Start with voice',
		startText: 'Answer in text instead',
		start: 'Start screening',
		connecting: 'Connecting…'
	};

	const disabled = $derived(!streamReady || submitting);
</script>

<div class="mx-auto flex w-full max-w-[640px] flex-col gap-5">
	<div class="flex flex-col gap-2">
		<p class="text-body-sm text-muted">{COPY.greeting(applicantName)}</p>
		<h2 class="text-heading font-extrabold text-ink">{COPY.heading}</h2>
		{#if voice}<p class="text-base text-body">{COPY.voiceBody(voice.max_answer_seconds)}</p>{/if}
	</div>

	<ul class="flex flex-col gap-4 rounded-panel border border-line bg-card p-5 shadow-card">
		{#each COPY.rules as rule (rule.icon)}
			<li data-rule class="flex items-start gap-3 text-base text-body">
				<span
					aria-hidden="true"
					class="flex size-8 shrink-0 items-center justify-center rounded-card bg-wash text-brand-strong"
				>
					<rule.icon size={16} />
				</span>
				<span class="pt-1">{rule.text(maxMinutes)}</span>
			</li>
		{/each}
	</ul>

	{#if voice}
		<section
			aria-labelledby="recordings-heading"
			class="flex flex-col gap-3 rounded-panel bg-ai-tint p-5"
		>
			<div class="flex items-center gap-3">
				<span
					aria-hidden="true"
					class="flex size-8 shrink-0 items-center justify-center rounded-full bg-card text-ai-text"
				>
					<Mic size={16} />
				</span>
				<h3 id="recordings-heading" class="text-base font-bold text-ink">
					{COPY.recordingsHeading}
				</h3>
			</div>
			<p class="text-body-sm text-ink">{COPY.voiceConsent}</p>
			<p class="text-body-sm font-medium text-ai-text">{COPY.voiceEntryNotice}</p>
		</section>
	{:else}
		<Notice variant="info">{COPY.entryNotice}</Notice>
	{/if}

	{#if formError}<InlineError message={formError} />{/if}

	<form method="POST" action="?/start" use:enhance={submit} class="flex flex-col gap-3 sm:flex-row">
		{#if voice}
			<Button
				type="submit"
				name="recording_consent"
				value="true"
				variant="primary"
				size="lg"
				class="w-full sm:w-auto"
				{disabled}
			>
				{#if streamReady}<Mic
						size={18}
						aria-hidden="true"
					/>{COPY.startVoice}{:else}{COPY.connecting}{/if}
			</Button>
			<Button
				type="submit"
				name="recording_consent"
				value="false"
				variant="neutral"
				size="lg"
				class="w-full sm:w-auto"
				{disabled}
			>
				{COPY.startText}
			</Button>
		{:else}
			<Button
				type="submit"
				variant="primary"
				size="lg"
				class="w-full sm:w-auto"
				{disabled}
				loading={submitting}
			>
				{streamReady ? COPY.start : COPY.connecting}
			</Button>
		{/if}
	</form>
</div>
