<script lang="ts">
	import Briefcase from '@lucide/svelte/icons/briefcase';
	import ChevronRight from '@lucide/svelte/icons/chevron-right';
	import Plus from '@lucide/svelte/icons/plus';
	import { resolve } from '$app/paths';
	import Button from '$lib/components/Button.svelte';
	import CopyButton from '$lib/components/CopyButton.svelte';
	import EmptyState from '$lib/components/EmptyState.svelte';
	import Notice from '$lib/components/Notice.svelte';
	import SegmentedControl from '$lib/components/SegmentedControl.svelte';
	import SpokenEnglishChip from '$lib/components/SpokenEnglishChip.svelte';
	import StatusBadge from '$lib/components/StatusBadge.svelte';
	import { formatJobDate } from '$lib/components/format';
	import { JOB_LIMIT, LIMIT_MESSAGE } from '$lib/components/job-form';
	import type { Job } from '$lib/server/api/types';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
	let status = $state<'all' | Job['status']>('all');
	const total = $derived(data.jobs.length);
	const open = $derived(data.jobs.filter((job) => job.status === 'open').length);
	const options = $derived([
		{ value: 'all', label: 'All', count: total },
		{ value: 'open', label: 'Open', count: open },
		{ value: 'closed', label: 'Closed', count: total - open }
	] as const);
	const rows = $derived(data.jobs.filter((job) => status === 'all' || job.status === status));
	const jobHref = (jobId: string) => resolve('/dashboard/(recruiter)/jobs/[jobId]', { jobId });
</script>

<svelte:head><title>Jobs · Talent Scout</title></svelte:head>

{#snippet create()}
	<Button href={resolve('/dashboard/(recruiter)/jobs/new')} variant="primary" class="px-5"
		><Plus size={18} aria-hidden="true" />Create</Button
	>
{/snippet}
{#snippet copy(job: Job, phone = false)}
	{#if job.status === 'open'}
		<CopyButton
			value={job.apply_url}
			variant="ghost"
			label={phone ? 'Copy apply link' : 'Copy link'}
			class="relative z-10 px-0! text-[15px] font-semibold! text-swiss-muted! hover:bg-transparent! hover:underline"
			ariaLabel="Copy apply link for {job.title}"
			announcement="Apply link copied to the clipboard."
		/>
	{:else}
		<span class="text-swiss-muted">{phone ? 'Applications closed' : 'Closed'}</span>
	{/if}
{/snippet}
{#snippet edit(job: Job, phone = false)}
	<Button
		href={resolve('/dashboard/(recruiter)/jobs/[jobId]/edit', { jobId: job.id })}
		variant="ghost"
		class={[
			'relative z-10 min-w-11 px-0! text-[15px] font-semibold! text-swiss-muted! underline underline-offset-2 hover:bg-transparent!',
			!phone && 'justify-end'
		]}
		aria-label="Edit {job.title}">Edit</Button
	>
{/snippet}
<header class="flex flex-wrap items-center justify-between gap-2">
	<h1 class="jobs-heading">Jobs</h1>
	<span class="sr-only">{total} of {JOB_LIMIT} jobs</span>
	{#if total > 0 && total < JOB_LIMIT}{@render create()}{/if}
</header>
{#if total >= JOB_LIMIT}<Notice variant="neutral" class="mt-4">{LIMIT_MESSAGE}</Notice>{/if}
{#if !total}
	<EmptyState
		swiss
		icon={Briefcase}
		title="No jobs yet"
		description="Create a job and share its apply link to start screening."
	>
		{#snippet action()}{@render create()}{/snippet}
	</EmptyState>
{:else}
	<SegmentedControl
		tickets="colored"
		mode="radio"
		label="Filter jobs by status"
		{options}
		bind:value={status}
		class="mt-6 text-base sm:mt-8"
	/>
	{#if !rows.length}
		<EmptyState
			swiss
			icon={Briefcase}
			title="No {status} jobs"
			description="Choose another status to see jobs."
		/>
	{:else}
		<ul class="jobs-sheet lg:hidden">
			{#each rows as job (job.id)}
				<li>
					<div class="flex items-center justify-between gap-2 text-body-sm">
						<StatusBadge status={job.status} /><span class="text-swiss-muted"
							>{formatJobDate(job.created_at)}</span
						>
					</div>
					<a href={jobHref(job.id)} class="job-title jobs-link my-1"
						>{job.title}<ChevronRight size={18} class="shrink-0" aria-hidden="true" /></a
					>
					<div class="flex flex-wrap items-center gap-2 text-body-sm text-swiss-muted">
						{`${job.application_count} ${job.application_count === 1 ? 'applicant' : 'applicants'}`}
						{#if job.spoken_english_required}<SpokenEnglishChip />{/if}
					</div>
					<div class="mt-1 flex flex-wrap items-center justify-between gap-1">
						{@render copy(job, true)}{@render edit(job, true)}
					</div>
				</li>
			{/each}
		</ul>
		<div class="jobs-sheet max-lg:hidden">
			<table>
				<thead
					><tr>
						<th scope="col">Job</th><th scope="col">Status</th><th scope="col">Applicants</th><th
							scope="col">Created</th
						><th scope="col">Apply link</th><th scope="col"><span class="sr-only">Actions</span></th
						>
					</tr></thead
				>
				<tbody>
					{#each rows as job (job.id)}
						<tr>
							<td class="max-w-[32vw]"
								><a href={jobHref(job.id)} class="job-title jobs-link">{job.title}</a>
								{#if job.spoken_english_required}<div><SpokenEnglishChip /></div>{/if}
							</td>
							<td><StatusBadge status={job.status} /></td>
							<td class="tabular-nums">{job.application_count}</td>
							<td class="whitespace-nowrap">{formatJobDate(job.created_at)}</td>
							<td>{@render copy(job)}</td>
							<td class="text-right">{@render edit(job)}</td>
						</tr>
					{/each}
				</tbody>
			</table>
		</div>
	{/if}
{/if}

<style>
	.job-title {
		font-size: 18px;
		text-decoration: underline;
		text-decoration-color: var(--color-swiss-stroke);
		text-underline-offset: 3px;
	}
</style>
