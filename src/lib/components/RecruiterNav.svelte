<script lang="ts">
	import Menu from '@lucide/svelte/icons/menu';
	import { resolve } from '$app/paths';
	import { page } from '$app/state';
	import { afterNavigate } from '$app/navigation';
	import Logo from './Logo.svelte';

	let open = $state(false);
	let nav: HTMLElement;
	let trigger: HTMLButtonElement;
	afterNavigate(() => (open = false));
	function dismiss(event: Event) {
		if (event.target instanceof Node && !nav.contains(event.target)) open = false;
	}
	function escape(event: KeyboardEvent) {
		if (open && event.key === 'Escape') {
			open = false;
			trigger.focus();
		}
	}
	const link =
		'inline-flex min-h-11 cursor-pointer items-center text-base font-bold hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-swiss-focus';
	const ticket =
		'ticket block min-w-11 cursor-pointer [--ticket-font-size:var(--text-base)] [--ticket-padding:6px_18px_6px_28px]';
</script>

<svelte:window onkeydown={escape} onpointerdown={dismiss} onfocusin={dismiss} />
<header class="relative z-30 border-b border-swiss-line bg-swiss-card text-swiss-ink shadow-hover">
	<nav
		bind:this={nav}
		aria-label="Recruiter"
		class="relative mx-auto flex min-h-[60px] w-[90%] max-w-[1320px] items-center gap-2 sm:min-h-[74px] sm:w-[89%] sm:gap-[30px]"
	>
		<a
			class={[link, 'min-w-0 [&>span]:whitespace-normal']}
			aria-label="Talent Scout, jobs"
			href={resolve('/dashboard/(recruiter)/jobs')}><Logo /></a
		>
		<button
			bind:this={trigger}
			class={[link, 'ml-auto shrink-0 gap-2 sm:hidden']}
			type="button"
			aria-expanded={open}
			aria-controls="recruiter-links"
			onclick={() => (open = !open)}>Menu<Menu size={19} aria-hidden="true" /></button
		>
		<div
			id="recruiter-links"
			class={[
				'flex grow items-center justify-between gap-2 max-sm:absolute max-sm:inset-x-0 max-sm:top-full max-sm:justify-end max-sm:border max-sm:border-swiss-line max-sm:bg-swiss-card max-sm:p-3 max-sm:shadow-card',
				!open && 'max-sm:hidden'
			]}
		>
			<a
				class={ticket}
				aria-current={page.url.pathname === '/dashboard/jobs' ? 'page' : undefined}
				href={resolve('/dashboard/(recruiter)/jobs')}
				onclick={() => (open = false)}><span class="ticket-face">Jobs</span></a
			>
			<form method="POST" action="/dashboard/logout">
				<button type="submit" class={ticket} data-tone="ink">
					<span class="ticket-face">Sign out</span>
				</button>
			</form>
		</div>
	</nav>
</header>
