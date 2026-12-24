<script lang="ts">
	import ArrowRight from '@lucide/svelte/icons/arrow-right';
	import type { Evidence } from '$lib/server/api/types';

	type Props = {
		evidence: Evidence;
		/** The link's id, which "Back to score" returns to. */
		id: string;
		/** 1-based position of the quoted answer; missing when the quote is not from an answer. */
		answer?: number;
		onjump: (evidence: Evidence, quoteId: string) => void;
	};

	let { evidence, id, answer, onjump }: Props = $props();

	function jump(event: MouseEvent) {
		event.preventDefault();
		onjump(evidence, id);
	}
</script>

<blockquote class="rounded-sm bg-swiss-subtle px-3.5 pt-3 pb-1">
	<p>“{evidence.quote}”</p>
	<a
		{id}
		href="#{evidence.message_id}"
		onclick={jump}
		class="flex min-h-11 items-center justify-between gap-2 text-body-sm font-bold text-swiss-brand underline-offset-2 hover:underline"
	>
		{answer ? `Jump to answer ${answer}` : 'Jump to message'}
		<ArrowRight size={18} aria-hidden="true" class="shrink-0" />
	</a>
</blockquote>
