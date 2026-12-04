<script lang="ts">
	import MessageSquare from '@lucide/svelte/icons/message-square';

	/** `sm` is the 20px mark beside an "AI interviewer" label on the landing. */
	let { size = 'md' }: { size?: 'md' | 'sm' } = $props();
</script>

<span
	class={[
		'flex shrink-0 items-center justify-center rounded-full bg-ai-tint text-ai-text',
		size === 'md' ? 'size-7.5' : 'size-5'
	]}
	aria-hidden="true"
>
	<MessageSquare size={size === 'md' ? 16 : 12} />
</span>
