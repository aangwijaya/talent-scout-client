<script lang="ts">
	import Check from '@lucide/svelte/icons/check';
	import Mail from '@lucide/svelte/icons/mail';
	import TriangleAlert from '@lucide/svelte/icons/triangle-alert';
	import UserCheck from '@lucide/svelte/icons/user-check';
	import X from '@lucide/svelte/icons/x';

	type Props = { failed: boolean };

	let { failed }: Props = $props();

	const COPY = {
		doneHeading: 'Thank you',
		done: 'Your screening is complete. The recruiter will review it and get back to you.',
		nextHeading: 'What happens next',
		next: [
			{ icon: UserCheck, text: "A person reads your answers. The AI doesn't make the decision." },
			{ icon: Mail, text: 'The recruiter contacts you about the next step.' },
			{ icon: X, text: 'You can close this page now.' }
		],
		failedHeading: 'We could not finish your screening',
		failed:
			'Something went wrong on our side, not yours. The recruiter has been notified and will send you a new link.'
	};
</script>

<div
	class="mx-auto flex w-full max-w-[480px] flex-col gap-4 rounded-panel border border-line bg-card p-6 shadow-panel sm:p-8"
>
	{#if failed}
		<span
			aria-hidden="true"
			class="flex size-8 items-center justify-center rounded-full bg-danger-tint text-danger-text"
		>
			<TriangleAlert size={18} />
		</span>
		<h2 class="text-heading-sm font-extrabold text-ink">{COPY.failedHeading}</h2>
		<p role="status" class="text-base text-body">{COPY.failed}</p>
	{:else}
		<span
			aria-hidden="true"
			class="flex size-13 items-center justify-center rounded-full bg-success-tint text-success-text"
		>
			<Check size={26} strokeWidth={2.5} />
		</span>
		<h2 class="text-heading font-extrabold text-ink">{COPY.doneHeading}</h2>
		<p role="status" class="text-base text-body">{COPY.done}</p>
		<div class="flex flex-col gap-3 border-t border-line pt-4">
			<h3 class="text-base font-bold text-ink">{COPY.nextHeading}</h3>
			<ul class="flex flex-col gap-3">
				{#each COPY.next as item (item.text)}
					<li class="flex items-start gap-3 text-body-sm text-body">
						<item.icon size={18} aria-hidden="true" class="mt-px shrink-0 text-brand-strong" />
						{item.text}
					</li>
				{/each}
			</ul>
		</div>
	{/if}
</div>
