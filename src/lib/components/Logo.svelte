<script lang="ts">
	import UserCheck from '@lucide/svelte/icons/user-check';

	/** `lg` is the sign-in page's 32px circle and 20px wordmark. */
	let { size = 'md' }: { size?: 'md' | 'lg' } = $props();
</script>

<!-- DESIGN.md §3 Logo: a 26px `brand` circle with a white user-check, and the wordmark in 800 `ink`. -->
<span
	class={[
		'inline-flex items-center gap-2 leading-none font-extrabold text-ink',
		size === 'lg' ? 'text-[20px]' : 'text-[17px]'
	]}
>
	<span
		class={[
			'flex shrink-0 items-center justify-center rounded-full bg-brand text-card',
			size === 'lg' ? 'size-8' : 'size-6.5'
		]}
	>
		<UserCheck size={size === 'lg' ? 18 : 15} strokeWidth={2.5} aria-hidden="true" />
	</span>
	Talent Scout
</span>
