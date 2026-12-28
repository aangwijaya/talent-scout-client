<script lang="ts">
	import ApplyShellClip from './ApplyShellClip.svelte';
	import { enhance, type SubmitFunction } from '$app/forms';
	import Clock from '@lucide/svelte/icons/clock';
	import Lock from '@lucide/svelte/icons/lock';
	import MessageSquare from '@lucide/svelte/icons/message-square';
	import Mic from '@lucide/svelte/icons/mic';
	import RotateCcw from '@lucide/svelte/icons/rotate-ccw';
	import type { VoiceSession } from '$lib/server/api/types';
	import { browserSpeech, unlockSpeech } from '$lib/voice/speech';
	import Button from './Button.svelte';
	import InlineError from './InlineError.svelte';

	type Props = {
		voice: VoiceSession | null;
		jobTitle: string;
		applicantName: string;
		maxMinutes: number;
		streamReady: boolean;
		submitting: boolean;
		formError: string | null;
		/** The page's `?/start` handler. */
		submit: SubmitFunction;
	};

	let {
		voice,
		jobTitle,
		applicantName,
		maxMinutes,
		streamReady,
		submitting,
		formError,
		submit
	}: Props = $props();

	const COPY = {
		greeting: (name: string) => `Hi ${name},`,
		heading: 'Before you start',
		sheetHeading: 'AI interview',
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

	function unlockReading() {
		const { synth, Utterance } = browserSpeech();
		unlockSpeech(synth, Utterance);
	}
</script>

<div class="apply-columns">
	<div class="min-w-0">
		<h1 class="apply-hero">{COPY.heading}</h1>
		<p class="apply-lead mt-[18px] lg:mt-[22px]">{jobTitle}</p>
		<div class="mt-[18px] flex max-w-[680px] flex-col gap-3 leading-[1.45] lg:mt-[22px]">
			<p>{COPY.greeting(applicantName)}</p>
			{#if voice}<p>{COPY.voiceBody(voice.max_answer_seconds)}</p>{/if}
			<ul class="flex list-none flex-col">
				{#each COPY.rules as rule (rule.icon)}
					<li data-rule class="flex items-start gap-3 border-t border-line py-3">
						<rule.icon size={18} aria-hidden="true" class="mt-0.5 shrink-0 text-brand-strong" />
						<span class="min-w-0">{rule.text(maxMinutes)}</span>
					</li>
				{/each}
			</ul>
		</div>
	</div>

	<div class="apply-stack relative min-w-0">
		<div class="apply-sheet apply-sheet--clipped interview-sheet">
			<ApplyShellClip />
			<h2 class="apply-subhead">{COPY.sheetHeading}</h2>
			{#if voice}
				<section
					aria-labelledby="recordings-heading"
					class="flex flex-col gap-2 border-t border-line pt-4 leading-[1.45]"
				>
					<h3 id="recordings-heading" class="font-bold text-ink">{COPY.recordingsHeading}</h3>
					<p>{COPY.voiceConsent}</p>
				</section>
			{/if}
			<p role="status" class="border-t border-line pt-4 leading-[1.45]">
				{voice ? COPY.voiceEntryNotice : COPY.entryNotice}
			</p>

			{#if formError}<InlineError message={formError} />{/if}

			<form method="POST" action="?/start" use:enhance={submit} class="flex flex-col gap-3">
				{#if voice}
					<Button
						type="submit"
						name="recording_consent"
						value="true"
						variant="primary"
						class="w-full"
						onclick={unlockReading}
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
						variant="secondary"
						class="w-full"
						onclick={unlockReading}
						{disabled}
					>
						{COPY.startText}
					</Button>
				{:else}
					<Button type="submit" variant="primary" class="w-full" {disabled} loading={submitting}>
						{streamReady ? COPY.start : COPY.connecting}
					</Button>
				{/if}
			</form>
		</div>
	</div>
</div>
