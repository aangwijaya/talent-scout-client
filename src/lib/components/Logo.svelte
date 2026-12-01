<script lang="ts">
	import UserCheck from '@lucide/svelte/icons/user-check';
</script>

<!-- DESIGN.md §3 Logo: a 26px `brand` circle with a white user-check, and the wordmark in 800 `ink`. -->
<span class="inline-flex items-center gap-2 text-[17px] leading-none font-extrabold text-ink">
	<span class="flex size-6.5 shrink-0 items-center justify-center rounded-full bg-brand text-card">
		<UserCheck size={15} strokeWidth={2.5} aria-hidden="true" />
	</span>
	Talent Scout
</span>
