<script lang="ts">
	import ApplyShellClip from './ApplyShellClip.svelte';
	import Mail from '@lucide/svelte/icons/mail';
	import UserCheck from '@lucide/svelte/icons/user-check';
	import X from '@lucide/svelte/icons/x';
	import type { FinishReason } from '$lib/server/api/types';

	type Props = { reason: FinishReason; jobTitle: string };

	let { reason, jobTitle }: Props = $props();

	const COPY = {
		done: {
			heading: 'Interview complete',
			text: 'Your screening is complete. The recruiter will review it and get back to you.'
		},
		time_limit: {
			heading: "Time's up",
			text: 'The answers you gave so far were sent. The recruiter will review them and get back to you.'
		},
		failed: {
			heading: 'We could not finish your screening',
			text: 'Something went wrong on our side, not yours. Your recruiter can send you a new interview link.'
		},
		nextHeading: 'What happens next',
		next: [
			{ icon: UserCheck, text: "A person reads your answers. The AI doesn't make the decision." },
			{ icon: Mail, text: 'The recruiter contacts you about the next step.' },
			{ icon: X, text: 'You can close this page now.' }
		]
	};
	const copy = $derived(reason === 'failed' || reason === 'time_limit' ? COPY[reason] : COPY.done);
</script>

<div class="apply-columns">
	<div class="min-w-0">
		<h1 class="apply-hero">{copy.heading}</h1>
		<p class="apply-lead mt-[18px] lg:mt-[22px]">{jobTitle}</p>
		<p role="status" class="mt-[18px] max-w-[680px] leading-[1.45] lg:mt-[22px]">{copy.text}</p>
	</div>
	{#if reason !== 'failed'}
		<div class="apply-stack relative min-w-0">
			<div class="apply-sheet apply-sheet--clipped">
				<ApplyShellClip />
				<h2 class="apply-subhead">{COPY.nextHeading}</h2>
				<ul class="mt-[18px] list-none lg:mt-[22px]">
					{#each COPY.next as item (item.text)}
						<li class="flex items-start gap-3 border-t border-line py-3 leading-[1.45] last:pb-0">
							<item.icon size={18} aria-hidden="true" class="mt-0.5 shrink-0 text-brand-strong" />
							{item.text}
						</li>
					{/each}
				</ul>
			</div>
		</div>
	{/if}
</div>
