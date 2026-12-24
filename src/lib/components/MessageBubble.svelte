<script lang="ts">
	type Props = { role: 'assistant' | 'applicant'; content: string; streaming?: boolean };

	let { role, content, streaming = false }: Props = $props();

	const COPY = { assistant: 'AI interviewer', applicant: 'You' };
</script>

<!-- A streaming reply stays hidden from the live region until message.completed replaces it. -->
<div
	class="flex min-w-0 flex-col gap-2.5 border-t border-line pt-5"
	aria-hidden={streaming || undefined}
>
	<b class={['leading-[1.2]', role === 'assistant' ? 'text-brand-strong' : 'text-ink']}>
		{COPY[role]}
	</b>
	<p
		data-message
		class={['whitespace-pre-line text-ink', role === 'assistant' ? 'apply-lead' : 'text-base']}
	>
		{content}{#if streaming}<span
				class="ml-0.5 inline-block h-4 w-1.5 bg-helper align-middle motion-safe:animate-pulse"
			></span>{/if}
	</p>
</div>
