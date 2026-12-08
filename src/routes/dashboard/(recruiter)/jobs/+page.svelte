<script lang="ts">
	import Briefcase from '@lucide/svelte/icons/briefcase';
	import ChevronRight from '@lucide/svelte/icons/chevron-right';
	import Pencil from '@lucide/svelte/icons/pencil';
	import Plus from '@lucide/svelte/icons/plus';
	import { resolve } from '$app/paths';
	import Button from '$lib/components/Button.svelte';
	import CopyButton from '$lib/components/CopyButton.svelte';
	import EmptyState from '$lib/components/EmptyState.svelte';
	import Notice from '$lib/components/Notice.svelte';
	import PageHeader from '$lib/components/PageHeader.svelte';
	import SpokenEnglishChip from '$lib/components/SpokenEnglishChip.svelte';
	import StatusBadge from '$lib/components/StatusBadge.svelte';
	import { formatDate, withoutScheme } from '$lib/components/format';
	import { JOB_LIMIT, LIMIT_MESSAGE } from '$lib/components/job-form';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();

	const COPY = {
		title: 'Jobs',
		description: "Share a job's apply link with candidates. Open a job to see its applicants.",
		copied: 'Apply link copied to the clipboard.',
		empty: 'No jobs yet',
		emptyDescription: 'Create a job and share its apply link to start screening.',
		newJob: 'New job',
		copy: 'Copy',
		edit: 'Edit'
	};

	const STATUS = { open: 'Open', closed: 'Closed' } as const;
	// Copy and Edit share one look: the small neutral button at 36px. They sit above the row's
	// stretched name link, so a click on them never opens the job.
	const ROW_ACTION = 'relative z-10 h-9';

	const criteria = (count: number) => `${count} ${count === 1 ? 'criterion' : 'criteria'}`;
	const summary = (job: PageProps['data']['jobs'][number]) =>
		`${job.application_count} ${job.application_count === 1 ? 'applicant' : 'applicants'} · ${STATUS[job.status]} · ${formatDate(job.created_at)}`;
	const jobHref = (jobId: string) => resolve('/dashboard/(recruiter)/jobs/[jobId]', { jobId });
	const atLimit = $derived(data.jobs.length >= JOB_LIMIT);
	const meta = $derived(`${data.jobs.length} of ${JOB_LIMIT} jobs · ${COPY.description}`);
</script>

<svelte:head><title>Jobs · Talent Scout</title></svelte:head>

<div class="mb-6">
	<PageHeader title={COPY.title} {meta}>
		{#snippet actions()}
			<!-- With no jobs the empty state's New job is the screen's one primary action (DESIGN.md). -->
			{#if data.jobs.length > 0 && !atLimit}
				<Button
					href={resolve('/dashboard/(recruiter)/jobs/new')}
					variant="primary"
					class="max-sm:h-11"
				>
					<Plus size={16} aria-hidden="true" />{COPY.newJob}
				</Button>
			{/if}
		{/snippet}
	</PageHeader>
	{#if atLimit}
		<Notice variant="neutral" class="mt-4">{LIMIT_MESSAGE}</Notice>
	{/if}
</div>

{#snippet empty()}
	<EmptyState icon={Briefcase} title={COPY.empty} description={COPY.emptyDescription}>
		{#snippet action()}
			<Button href={resolve('/dashboard/(recruiter)/jobs/new')} variant="primary">
				<Plus size={16} aria-hidden="true" />{COPY.newJob}
			</Button>
		{/snippet}
	</EmptyState>
{/snippet}

{#if data.jobs.length === 0}
	<div class="overflow-hidden rounded-panel border border-line bg-card shadow-card">
		<div class="h-10 bg-subtle" aria-hidden="true"></div>
		<div class="border-t border-line">{@render empty()}</div>
	</div>
{:else}
	<!-- Below 1024px each job is one list row (no sideways scroll); Edit lives on the job page. -->
	<ul class="overflow-hidden rounded-panel border border-line bg-card shadow-card lg:hidden">
		{#each data.jobs as job (job.id)}
			<li
				class="flex items-center gap-2 pr-2 not-first:border-t not-first:border-line hover:bg-wash"
			>
				<a
					href={jobHref(job.id)}
					class="flex min-h-11 min-w-0 flex-1 items-center gap-3 py-3 pl-4 focus-visible:ring-2 focus-visible:ring-focus focus-visible:outline-hidden focus-visible:ring-inset"
				>
					<span class="flex min-w-0 flex-1 flex-col gap-1">
						<span class="font-bold [overflow-wrap:anywhere] text-ink">{job.title}</span>
						<span class="text-caption text-muted">{summary(job)}</span>
						{#if job.spoken_english_required}<span><SpokenEnglishChip /></span>{/if}
					</span>
					<ChevronRight size={16} aria-hidden="true" class="shrink-0 text-muted" />
				</a>
				<CopyButton
					value={job.apply_url}
					iconOnly
					ariaLabel="Copy apply link for {job.title}"
					announcement={COPY.copied}
				/>
			</li>
		{/each}
	</ul>

	<div class="overflow-x-auto rounded-panel border border-line bg-card shadow-card max-lg:hidden">
		<table class="w-full text-left text-body-sm">
			<thead class="bg-subtle text-caption text-muted">
				<tr>
					<th scope="col" class="px-4 py-3 font-semibold">Job</th>
					<th scope="col" class="px-4 py-3 font-semibold">Status</th>
					<th scope="col" class="px-4 py-3 text-right font-semibold">Applicants</th>
					<th scope="col" class="px-4 py-3 font-semibold">Apply link</th>
					<th scope="col" class="px-4 py-3 font-semibold">Created</th>
					<th scope="col" class="px-4 py-3"><span class="sr-only">Actions</span></th>
				</tr>
			</thead>
			<tbody>
				{#each data.jobs as job (job.id)}
					<!-- The name link's overlay covers the row, minus a 4px strip at top and bottom so a
					     click on the line between two rows opens nothing. -->
					<tr class="relative border-t border-line hover:bg-wash">
						<td class="min-w-56 px-4 py-3">
							<a
								href={jobHref(job.id)}
								class="rounded-sm text-[15px] font-bold [overflow-wrap:anywhere] text-ink after:absolute after:inset-x-0 after:inset-y-1 hover:text-brand-strong focus-visible:ring-2 focus-visible:ring-focus focus-visible:outline-hidden"
								>{job.title}</a
							>
							<span class="mt-1 flex flex-wrap items-center gap-2 text-caption text-muted">
								{criteria(job.rubric.length)}
								{#if job.spoken_english_required}<SpokenEnglishChip />{/if}
							</span>
						</td>
						<td class="px-4 py-3"><StatusBadge status={job.status} /></td>
						<td class="px-4 py-3 text-right font-mono text-ink">{job.application_count}</td>
						<td class="px-4 py-3">
							<div class="flex items-center gap-3">
								<span
									title={job.apply_url}
									class="max-w-[220px] truncate font-mono text-caption text-muted"
								>
									{withoutScheme(job.apply_url)}
								</span>
								<CopyButton
									value={job.apply_url}
									label={COPY.copy}
									size="sm"
									class={ROW_ACTION}
									ariaLabel="Copy apply link for {job.title}"
									announcement={COPY.copied}
								/>
							</div>
						</td>
						<td class="px-4 py-3 whitespace-nowrap text-muted">{formatDate(job.created_at)}</td>
						<td class="px-4 py-3 text-right">
							<Button
								href={resolve('/dashboard/(recruiter)/jobs/[jobId]/edit', { jobId: job.id })}
								size="sm"
								class={ROW_ACTION}
								aria-label="Edit {job.title}"
							>
								<Pencil size={14} aria-hidden="true" />{COPY.edit}
							</Button>
						</td>
					</tr>
				{/each}
			</tbody>
		</table>
	</div>
{/if}
