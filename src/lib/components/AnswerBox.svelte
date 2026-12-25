<script lang="ts">
	import AlertCircle from '@lucide/svelte/icons/circle-alert';
	import ArrowRight from '@lucide/svelte/icons/arrow-right';
	import { answerCounter, autosize, canSend, MAX_ANSWER } from './composer';
	import Button from './Button.svelte';
	import type { EntryCounter } from './entry-counter';

	type Props = {
		value: string;
		/** Waiting for the interviewer, or the session can no longer take answers. */
		locked: boolean;
		/** The stream is reconnecting: the draft stays editable but cannot be sent. */
		reconnecting: boolean;
		/** Counts how the answer is entered (FR-15). Paste is never blocked or altered. */
		entry?: EntryCounter;
		/** The voice session's text mode shows the counter from the first character. */
		alwaysCount?: boolean;
	};

	let { value = $bindable(), locked, reconnecting, entry, alwaysCount = false }: Props = $props();

	// Length the field would have after the selection is replaced, read before each input.
	let keptLength = 0;
	function onBeforeinput(event: InputEvent & { currentTarget: HTMLTextAreaElement }) {
		const { value: text, selectionStart, selectionEnd } = event.currentTarget;
		keptLength = text.length - (selectionEnd - selectionStart);
	}
	function onInput(event: Event & { currentTarget: HTMLTextAreaElement }) {
		if (!(event instanceof InputEvent)) return;
		entry?.record(event.inputType, event.currentTarget.value.length - keptLength);
	}

	const COPY = {
		label: 'Your answer',
		placeholder: 'Type your answer…',
		lockedPlaceholder: 'You can answer once the question arrives',
		send: 'Send answer',
		sendWaiting: 'Send answer (waiting for the connection)',
		hint: 'Enter to send · Shift+Enter for a new line'
	};
	const MAX_HEIGHT_RATIO = 0.4;

	let field = $state<HTMLTextAreaElement>();
	const counter = $derived(
		answerCounter(value.length) ??
			(alwaysCount ? { text: `${value.length} / ${MAX_ANSWER}`, atLimit: false } : null)
	);
	const sendable = $derived(canSend(value, locked || reconnecting));

	$effect(() => {
		void value;
		const el = field;
		if (!el) return;
		const fit = () => {
			// Measuring collapses the field, which can pull the page up; put it back.
			const top = window.scrollY;
			autosize(el, window.innerHeight * MAX_HEIGHT_RATIO);
			if (window.scrollY !== top) window.scrollTo({ top, behavior: 'instant' });
		};
		fit();
		window.addEventListener('resize', fit);
		return () => window.removeEventListener('resize', fit);
	});

	function onKeydown(event: KeyboardEvent & { currentTarget: HTMLTextAreaElement }) {
		if (event.key === 'Enter' && !event.shiftKey && !event.isComposing) {
			event.preventDefault();
			if (sendable) event.currentTarget.form?.requestSubmit();
		}
	}
</script>

<div class="flex flex-col gap-2">
	<label for="answer" class="leading-[1.2] font-[650] text-ink">{COPY.label}</label>
	<textarea
		bind:this={field}
		id="answer"
		name="content"
		rows="3"
		maxlength={MAX_ANSWER}
		placeholder={locked ? COPY.lockedPlaceholder : COPY.placeholder}
		aria-describedby={counter ? 'answer-counter' : undefined}
		bind:value
		onkeydown={onKeydown}
		onbeforeinput={onBeforeinput}
		oninput={onInput}
		disabled={locked}
		class={[
			'block w-full resize-none rounded-[3px] border px-[13px] py-[11px] text-base leading-normal text-body placeholder:text-helper disabled:text-helper [@media(height>=30rem)]:min-h-[132px] lg:[@media(height>=30rem)]:min-h-[140px]',
			counter?.atLimit ? 'border-danger' : 'border-line-strong',
			locked ? 'bg-subtle' : 'bg-card'
		]}></textarea>
	<div class="flex flex-wrap items-center gap-x-3 gap-y-2">
		<span class="hidden text-body-sm text-muted [@media(hover:hover)_and_(pointer:fine)]:inline">
			{COPY.hint}
		</span>
		{#if counter}
			<span
				id="answer-counter"
				class={[
					'flex items-center gap-1 text-body-sm tabular-nums',
					counter.atLimit ? 'text-danger-text' : 'text-muted'
				]}
			>
				{#if counter.atLimit}<AlertCircle size={14} aria-hidden="true" />{/if}{counter.text}
			</span>
		{/if}
		<Button
			type="submit"
			variant="primary"
			class="ml-auto"
			aria-label={reconnecting ? COPY.sendWaiting : undefined}
			disabled={!sendable}
		>
			{COPY.send}<ArrowRight size={18} aria-hidden="true" />
		</Button>
	</div>
</div>
