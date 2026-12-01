<script lang="ts">
	import ChevronRight from '@lucide/svelte/icons/chevron-right';
	import CircleCheck from '@lucide/svelte/icons/circle-check';
	import Mic from '@lucide/svelte/icons/mic';
	import Pencil from '@lucide/svelte/icons/pencil';
	import Search from '@lucide/svelte/icons/search';
	import Users from '@lucide/svelte/icons/users';
	import { resolve } from '$app/paths';
	import { navigating, page } from '$app/state';
	import Button from '$lib/components/Button.svelte';
	import CopyButton from '$lib/components/CopyButton.svelte';
	import EmptyState from '$lib/components/EmptyState.svelte';
	import JobDescription from '$lib/components/JobDescription.svelte';
	import OverallScore from '$lib/components/OverallScore.svelte';
	import StatusBadge from '$lib/components/StatusBadge.svelte';
	import TableSkeleton from '$lib/components/TableSkeleton.svelte';
	import { formatDate, sessionLabel } from '$lib/components/format';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();

	const labels = {
		applied: 'Applied',
		invited: 'Invited',
		in_session: 'In session',
		scoring: 'Scoring',
		review: 'Review',
		shortlisted: 'Shortlisted',
		rejected: 'Rejected',
		failed: 'Failed'
	} as const;
	const jobStatus = { open: 'Open', closed: 'Closed' } as const;

	const COPY = {
		copyLink: 'Copy apply link',
		copied: 'Apply link copied to the clipboard.',
		filterLabel: 'Filter by status',
		noneTitle: 'No applicants yet',
		noneDescription: 'Share the apply link and applications will show up here.',
		noMatchDescription: 'Try another status, or show everyone who applied.',
		showAll: 'Show all applicants',
		loading: 'Loading applicants',
		rubric: 'Rubric',
		weight: 'weight',
		editJob: 'Edit job',
		spokenEnglish: 'Spoken English'
	};
	const SAVED = { created: 'Job created', updated: 'Changes saved' } as const;
	const saved = $derived.by(() => {
		const value = page.url.searchParams.get('saved');
		return value === 'created' || value === 'updated' ? SAVED[value] : null;
	});

	const filters = $derived([
		{ status: null, label: 'All' },
		...data.statuses.map((status) => ({ status, label: labels[status] }))
	]);
	const count = $derived(data.job.application_count);
	const allHref = $derived(resolve('/dashboard/(recruiter)/jobs/[jobId]', { jobId: data.job.id }));
	// A filter change re-runs this page's load; show the skeleton in place of the rows meanwhile.
	const loading = $derived(navigating.to?.route.id === page.route.id);

	const applicationHref = (applicationId: string) =>
		resolve('/dashboard/(recruiter)/applications/[applicationId]', { applicationId });
</script>

<svelte:head><title>{data.job.title} · Applicants · Talent Scout</title></svelte:head>

{#snippet copyLink(className: string)}
	<CopyButton
		value={data.job.apply_url}
		label={COPY.copyLink}
		icon="link"
		variant="secondary"
		announcement={COPY.copied}
		class={className}
	/>
{/snippet}

{#snippet empty()}
	{#if data.status}
		<EmptyState
			icon={Search}
			title="No {labels[data.status].toLowerCase()} applicants"
			description={COPY.noMatchDescription}
		>
			{#snippet action()}
				<Button href={allHref}>{COPY.showAll}</Button>
			{/snippet}
		</EmptyState>
	{:else}
		<EmptyState icon={Users} title={COPY.noneTitle} description={COPY.noneDescription}>
			{#snippet action()}
				{@render copyLink('')}
			{/snippet}
		</EmptyState>
	{/if}
{/snippet}

<nav aria-label="Breadcrumb" class="text-body-sm">
	<ol class="flex flex-wrap items-center gap-1">
		<li>
			<a
				href={resolve('/dashboard/(recruiter)/jobs')}
				class="rounded-sm text-muted hover:text-ink focus-visible:ring-2 focus-visible:ring-focus focus-visible:ring-offset-2 focus-visible:outline-hidden"
				>Jobs</a
			>
		</li>
		<li aria-hidden="true" class="text-helper"><ChevronRight size={14} /></li>
		<li aria-current="page" class="[overflow-wrap:anywhere] text-ink">{data.job.title}</li>
	</ol>
</nav>

<div class="mt-2 mb-6 flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
	<div class="min-w-0">
		<h1 class="text-heading-sm font-semibold [overflow-wrap:anywhere] text-ink">
			{data.job.title}
		</h1>
		<div class="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1">
			<p class="text-body-sm text-muted">
				<span class="font-mono">{count}</span>
				{count === 1 ? 'applicant' : 'applicants'} · {jobStatus[data.job.status]}
			</p>
			{#if data.job.spoken_english_required}
				<span
					class="inline-flex items-center gap-1 rounded-full bg-subtle px-2.5 py-0.5 text-caption font-medium text-muted"
				>
					<Mic size={12} aria-hidden="true" />{COPY.spokenEnglish}
				</span>
			{/if}
		</div>
	</div>
	<div class="flex shrink-0 flex-col gap-2 sm:flex-row">
		<Button
			href={resolve('/dashboard/(recruiter)/jobs/[jobId]/edit', { jobId: data.job.id })}
			variant="secondary"
			class="max-sm:h-11 max-sm:w-full"
		>
			<Pencil size={16} aria-hidden="true" />{COPY.editJob}
		</Button>
		{@render copyLink('max-sm:h-11 max-sm:w-full')}
	</div>
</div>

{#if saved}
	<p
		role="status"
		class="mb-6 flex items-center gap-2 rounded-card border border-success bg-card p-3 text-body-sm text-success-text"
	>
		<CircleCheck size={16} aria-hidden="true" />{saved}
	</p>
{/if}

<div class="mb-6 grid gap-6 lg:grid-cols-[minmax(0,1fr)_360px] lg:items-start">
	<JobDescription source={data.job.description} size="sm" collapsedHeight={150} fade={56} />

	<section
		aria-labelledby="rubric-title"
		class="rounded-panel border border-line bg-card px-6 py-5"
	>
		<div class="flex items-baseline justify-between gap-3">
			<h2 id="rubric-title" class="text-base font-semibold text-ink">{COPY.rubric}</h2>
			<span class="text-caption text-muted">{COPY.weight}</span>
		</div>
		<ul class="mt-3">
			{#each data.job.rubric as criterion (criterion.key)}
				<li class="flex items-start justify-between gap-3 border-t border-line py-3 last:pb-0">
					<div class="min-w-0">
						<p class="text-body-sm font-medium text-body">{criterion.label}</p>
						<p class="mt-0.5 text-caption text-muted">{criterion.description}</p>
					</div>
					<span
						class={[
							'shrink-0 rounded-full px-2 py-0.5 font-mono text-caption',
							criterion.weight > 1 ? 'bg-wash text-brand-strong' : 'bg-subtle text-muted'
						]}
						><span aria-hidden="true">×{criterion.weight}</span><span class="sr-only"
							>Weight {criterion.weight}</span
						></span
					>
				</li>
			{/each}
		</ul>
	</section>
</div>

<!-- A GET form: each pill submits its status, and "All" submits none. -->
<form method="GET" class="mb-4">
	<div role="group" aria-label={COPY.filterLabel} class="-mx-1 flex gap-2 overflow-x-auto p-1">
		{#each filters as filter (filter.label)}
			{@const active = filter.status === data.status}
			<button
				name={filter.status ? 'status' : undefined}
				value={filter.status ?? undefined}
				aria-pressed={active}
				class={[
					'h-9 shrink-0 cursor-pointer rounded-full border px-3 text-body-sm font-medium whitespace-nowrap focus-visible:ring-2 focus-visible:ring-focus focus-visible:outline-hidden sm:h-8 touch:h-11',
					active
						? 'border-brand-strong bg-wash text-brand-strong'
						: 'border-line bg-card text-muted hover:bg-subtle'
				]}
			>
				{filter.label}
			</button>
		{/each}
	</div>
</form>

{#if loading}
	<TableSkeleton label={COPY.loading} />
{:else}
	<div class="overflow-x-auto rounded-panel border border-line bg-card max-lg:hidden">
		<table class="w-full text-left text-body-sm">
			<thead class="bg-subtle text-caption text-muted uppercase">
				<tr>
					<th scope="col" class="px-4 py-3 font-medium">Applicant</th>
					<th scope="col" class="px-4 py-3 font-medium">Status</th>
					<th scope="col" class="px-4 py-3 font-medium">Session</th>
					<th scope="col" class="px-4 py-3 text-right font-medium">Overall score</th>
					<th scope="col" class="px-4 py-3 font-medium">Applied</th>
				</tr>
			</thead>
			<tbody>
				{#each data.applications as application (application.id)}
					<tr class="border-t border-line hover:bg-wash">
						<td class="min-w-56 px-4 py-2.5">
							<a
								href={applicationHref(application.id)}
								class="rounded-sm font-medium [overflow-wrap:anywhere] text-ink hover:text-brand-strong focus-visible:ring-2 focus-visible:ring-focus focus-visible:outline-hidden"
							>
								{application.name}
							</a>
							<span class="block text-caption [overflow-wrap:anywhere] text-muted"
								>{application.email}</span
							>
						</td>
						<td class="px-4 py-2.5"><StatusBadge status={application.status} /></td>
						<td class="px-4 py-2.5 whitespace-nowrap text-muted">
							{sessionLabel(application.session_status)}
						</td>
						<td class="px-4 py-2.5 text-right">
							<OverallScore score={application.overall_score} />
						</td>
						<td class="px-4 py-2.5 whitespace-nowrap text-muted">
							{formatDate(application.created_at)}
						</td>
					</tr>
				{:else}
					<tr><td colspan="5">{@render empty()}</td></tr>
				{/each}
			</tbody>
		</table>
	</div>

	<!-- Below 1024px the table becomes a list: each row is one link with a 44px touch target. -->
	<ul class="overflow-hidden rounded-panel border border-line bg-card lg:hidden">
		{#each data.applications as application (application.id)}
			<li class="border-line not-first:border-t">
				<a
					href={applicationHref(application.id)}
					class="flex min-h-11 items-start justify-between gap-3 px-4 py-3 hover:bg-wash focus-visible:ring-2 focus-visible:ring-focus focus-visible:outline-hidden focus-visible:ring-inset"
				>
					<span class="flex min-w-0 flex-col gap-1">
						<span class="font-medium [overflow-wrap:anywhere] text-ink">{application.name}</span>
						<span class="text-caption [overflow-wrap:anywhere] text-muted">{application.email}</span
						>
						<StatusBadge status={application.status} />
					</span>
					<span class="shrink-0 text-right"><OverallScore score={application.overall_score} /></span
					>
				</a>
			</li>
		{:else}
			<li>{@render empty()}</li>
		{/each}
	</ul>
{/if}
