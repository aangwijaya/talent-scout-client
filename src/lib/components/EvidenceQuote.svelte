<script lang="ts">
	import type { Evidence } from '$lib/server/api/types';

	type Props = { evidence: Evidence; onjump: (messageId: string) => void };

	let { evidence, onjump }: Props = $props();

	function jump(event: MouseEvent) {
		event.preventDefault();
		onjump(evidence.message_id);
	}
</script>

<blockquote class="rounded-card bg-highlight px-3 py-2.5 text-body-sm text-ink">
	<p class="[overflow-wrap:anywhere]">“{evidence.quote}”</p>
	<a
		href="#{evidence.message_id}"
		onclick={jump}
		class="mt-1 inline-flex min-h-6 items-center text-body-sm font-semibold text-brand-strong underline-offset-2 hover:underline focus-visible:rounded-sm focus-visible:ring-2 focus-visible:ring-focus focus-visible:outline-hidden touch:min-h-11"
	>
		Jump to message →
	</a>
</blockquote>
