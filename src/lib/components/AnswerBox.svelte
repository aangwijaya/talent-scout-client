<script lang="ts">
	import AlertCircle from '@lucide/svelte/icons/circle-alert';
	import Send from '@lucide/svelte/icons/send';
	import { answerCounter, autosize, canSend, MAX_ANSWER } from './composer';
	import type { EntryCounter } from './entry-counter';

	type Props = {
		value: string;
		/** Waiting for the interviewer, or the session can no longer take answers. */
		locked: boolean;
		/** The stream is reconnecting: the draft stays editable but cannot be sent. */
		reconnecting: boolean;
		/** Counts how the answer is entered (FR-15). Paste is never blocked or altered. */
		entry?: EntryCounter;
		/** The voice session's text mode: a full-width Send sits below, and the counter always shows. */
		stacked?: boolean;
	};

	let { value = $bindable(), locked, reconnecting, entry, stacked = false }: Props = $props();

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
			(stacked ? { text: `${value.length} / ${MAX_ANSWER}`, atLimit: false } : null)
	);
	const sendable = $derived(canSend(value, locked || reconnecting));

	$effect(() => {
		void value;
		const el = field;
		if (!el) return;
		const fit = () => autosize(el, window.innerHeight * MAX_HEIGHT_RATIO);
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

<div class="flex flex-col gap-1.5">
	<label for="answer" class="text-body-sm font-semibold text-muted">{COPY.label}</label>
	<div class="flex items-end gap-2">
		<div
			class={[
				'min-w-0 flex-1 rounded-input border px-3 py-2 transition-colors focus-within:ring-2 focus-within:ring-focus',
				counter?.atLimit ? 'border-danger' : 'border-line-strong focus-within:border-brand-strong',
				locked ? 'bg-subtle' : 'bg-card'
			]}
		>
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
				class="block w-full resize-none bg-transparent py-1 text-base text-body outline-hidden placeholder:text-helper disabled:text-helper"
			></textarea>
		</div>
		{#if !stacked}<button
				type="submit"
				aria-label={reconnecting ? COPY.sendWaiting : COPY.send}
				disabled={!sendable}
				class={[
					'flex size-12 shrink-0 items-center justify-center rounded-full outline-hidden transition-colors [-webkit-tap-highlight-color:transparent] focus-visible:ring-2 focus-visible:ring-focus focus-visible:ring-offset-2',
					sendable
						? 'cursor-pointer bg-brand-strong text-card hover:shadow-hover active:bg-ink'
						: 'cursor-not-allowed bg-line text-muted'
				]}
			>
				<Send size={20} aria-hidden="true" />
			</button>{/if}
	</div>
	<div
		class={[
			'flex min-h-5 flex-wrap items-center gap-x-3',
			stacked ? 'justify-end' : 'justify-between'
		]}
	>
		{#if !stacked}
			<span class="hidden text-caption text-muted [@media(hover:hover)_and_(pointer:fine)]:inline">
				{COPY.hint}
			</span>
		{/if}
		{#if counter}
			<span
				id="answer-counter"
				class={[
					'flex items-center gap-1 font-mono text-caption tabular-nums',
					counter.atLimit ? 'text-danger-text' : 'text-muted'
				]}
			>
				{#if counter.atLimit}<AlertCircle size={14} aria-hidden="true" />{/if}{counter.text}
			</span>
		{/if}
	</div>
</div>
