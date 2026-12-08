<script lang="ts">
	import ArrowDown from '@lucide/svelte/icons/arrow-down';
	import ArrowUpDown from '@lucide/svelte/icons/arrow-up-down';
	import ChevronDown from '@lucide/svelte/icons/chevron-down';
	import CircleCheck from '@lucide/svelte/icons/circle-check';
	import Pencil from '@lucide/svelte/icons/pencil';
	import Search from '@lucide/svelte/icons/search';
	import Users from '@lucide/svelte/icons/users';
	import { goto } from '$app/navigation';
	import { resolve } from '$app/paths';
	import { navigating, page } from '$app/state';
	import Button from '$lib/components/Button.svelte';
	import CopyButton from '$lib/components/CopyButton.svelte';
	import EmptyState from '$lib/components/EmptyState.svelte';
	import OverallScore from '$lib/components/OverallScore.svelte';
	import PageHeader from '$lib/components/PageHeader.svelte';
	import SegmentedControl from '$lib/components/SegmentedControl.svelte';
	import SpokenEnglishChip from '$lib/components/SpokenEnglishChip.svelte';
	import StatusBadge from '$lib/components/StatusBadge.svelte';
	import TableSkeleton from '$lib/components/TableSkeleton.svelte';
	import { formatDate, sessionLabel } from '$lib/components/format';
	import Markdown from '$lib/markdown/Markdown.svelte';
	import type { ApplicationStatus } from '$lib/server/api/types';
	import { sortApplications, type SortOrder } from './applicants';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();

	// The StatusBadge wording, so a segment and the badges it filters read the same.
	const labels: Record<ApplicationStatus, string> = {
		applied: 'Applied',
		invited: 'Invited',
		in_session: 'In interview',
		scoring: 'Scoring',
		review: 'Ready to review',
		shortlisted: 'Shortlisted',
		rejected: 'Rejected',
		failed: 'Failed'
	};

	const COPY = {
		jobs: 'Jobs',
		copyLink: 'Copy apply link',
		copied: 'Apply link copied to the clipboard.',
		editJob: 'Edit job',
		filterLabel: 'Filter by status',
		all: 'All',
		noneTitle: 'No applicants yet',
		noneDescription: 'Share the apply link and applications will show up here.',
		noMatchDescription: 'Try another status, or show everyone who applied.',
		showAll: 'Show all applicants',
		loading: 'Loading applicants',
		score: 'Overall score',
		sortedByScore: 'Sorted by overall score',
		sortedByApplied: 'Sorted by applied date',
		sortByScore: 'Sort by overall score',
		sortByApplied: 'Sort by applied date',
		about: 'About this job',
		rubric: 'Rubric'
	};
	const SAVED = { created: 'Job created', updated: 'Changes saved' } as const;
	const saved = $derived.by(() => {
		const value = page.url.searchParams.get('saved');
		return value === 'created' || value === 'updated' ? SAVED[value] : null;
	});

	const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;
	const readyCount = $derived(data.counts.find((c) => c.status === 'review')?.count ?? 0);
	const meta = $derived(
		`${plural(data.total, 'applicant', 'applicants')} · ${readyCount} ready to review`
	);

	const allHref = $derived(resolve('/dashboard/(recruiter)/jobs/[jobId]', { jobId: data.job.id }));
	const filters = $derived([
		{ value: 'all', label: COPY.all, count: data.total },
		...data.counts.map(({ status, count }) => ({ value: status, label: labels[status], count }))
	]);
	function filter(value: string) {
		const href = value === 'all' ? allHref : `${allHref}?status=${value}`;
		// Kit 3: `reset: false` keeps focus on the segment and the scroll position.
		// eslint-disable-next-line svelte/no-navigation-without-resolve -- built from resolve() above
		void goto(href, { reset: false });
	}

	let order = $state<SortOrder>('score');
	const rows = $derived(sortApplications(data.applications, order));
	const toggleOrder = () => (order = order === 'score' ? 'applied' : 'score');

	// A filter change re-runs this page's load; show the skeleton in place of the rows meanwhile.
	const loading = $derived(navigating.to?.route.id === page.route.id);

	const applicationHref = (applicationId: string) =>
		resolve('/dashboard/(recruiter)/applications/[applicationId]', { applicationId });
	const criteria = $derived(plural(data.job.rubric.length, 'criterion', 'criteria'));
	const WEIGHT = { 1: 'Low', 2: 'Normal', 3: 'High' } as Record<number, string>;
</script>

<svelte:head><title>{data.job.title} · Applicants · Talent Scout</title></svelte:head>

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
		<EmptyState icon={Users} title={COPY.noneTitle} description={COPY.noneDescription} />
	{/if}
{/snippet}

{#snippet session(application: (typeof rows)[number])}
	<span class="text-caption whitespace-nowrap text-muted"
		>{sessionLabel(application.session_status)}</span
	>
{/snippet}

<div class="mb-6">
	<PageHeader
		title={data.job.title}
		crumbs={[
			{ label: COPY.jobs, href: resolve('/dashboard/(recruiter)/jobs') },
			{ label: data.job.title }
		]}
		{meta}
	>
		{#snippet badges()}
			<StatusBadge status={data.job.status} />
			{#if data.job.spoken_english_required}<SpokenEnglishChip />{/if}
		{/snippet}
		{#snippet actions()}
			<div class="grid w-full grid-cols-2 gap-2 sm:flex sm:w-auto">
				<CopyButton
					value={data.job.apply_url}
					label={COPY.copyLink}
					variant="primary"
					announcement={COPY.copied}
					class="max-sm:h-11 sm:order-2"
				/>
				<Button
					href={resolve('/dashboard/(recruiter)/jobs/[jobId]/edit', { jobId: data.job.id })}
					class="max-sm:h-11 sm:order-1"
				>
					<Pencil size={16} aria-hidden="true" />{COPY.editJob}
				</Button>
			</div>
		{/snippet}
	</PageHeader>
</div>

{#if saved}
	<p
		role="status"
		class="mb-6 flex items-center gap-2 rounded-card border border-success bg-card p-3 text-body-sm text-success-text"
	>
		<CircleCheck size={16} aria-hidden="true" />{saved}
	</p>
{/if}

{#if data.total > 0}
	<div class="-mx-1 mb-4 overflow-x-auto p-1">
		<SegmentedControl
			mode="radio"
			label={COPY.filterLabel}
			options={filters}
			value={data.status ?? 'all'}
			onchange={filter}
			class="max-w-none"
		/>
	</div>
{/if}

{#if loading}
	<TableSkeleton label={COPY.loading} />
{:else}
	<div class="overflow-x-auto rounded-panel border border-line bg-card shadow-card max-lg:hidden">
		<table class="w-full text-left text-body-sm">
			<thead class="bg-subtle text-caption text-muted">
				<tr>
					<th scope="col" class="px-4 py-3 font-semibold">Applicant</th>
					<th scope="col" class="px-4 py-3 font-semibold">Status</th>
					<th
						scope="col"
						aria-sort={order === 'score' ? 'descending' : 'none'}
						class="px-4 py-1.5 text-right font-semibold"
					>
						<button
							type="button"
							onclick={toggleOrder}
							class="ml-auto inline-flex h-9 cursor-pointer items-center gap-1 rounded-sm px-1 font-semibold outline-hidden hover:text-ink focus-visible:ring-2 focus-visible:ring-focus"
						>
							{COPY.score}
							{#if order === 'score'}
								<ArrowDown size={14} aria-hidden="true" />
							{:else}
								<ArrowUpDown size={14} aria-hidden="true" />
							{/if}
						</button>
					</th>
					<th
						scope="col"
						aria-sort={order === 'applied' ? 'descending' : 'none'}
						class="px-4 py-3 font-semibold">Applied</th
					>
				</tr>
			</thead>
			<tbody>
				{#each rows as application (application.id)}
					<!-- The name link's overlay covers the row, minus a 4px strip at top and bottom. -->
					<tr class="relative border-t border-line hover:bg-wash">
						<td class="min-w-56 px-4 py-3">
							<a
								href={applicationHref(application.id)}
								class="rounded-sm font-bold [overflow-wrap:anywhere] text-ink after:absolute after:inset-x-0 after:inset-y-1 hover:text-brand-strong focus-visible:ring-2 focus-visible:ring-focus focus-visible:outline-hidden"
							>
								{application.name}
							</a>
							<span class="block text-caption [overflow-wrap:anywhere] text-muted"
								>{application.email}</span
							>
						</td>
						<td class="px-4 py-3">
							<span class="flex flex-col items-start gap-1">
								<StatusBadge status={application.status} />
								{@render session(application)}
							</span>
						</td>
						<td class="px-4 py-3 text-right">
							<OverallScore score={application.overall_score} />
						</td>
						<td class="px-4 py-3 whitespace-nowrap text-muted">
							{formatDate(application.created_at)}
						</td>
					</tr>
				{:else}
					<tr><td colspan="4">{@render empty()}</td></tr>
				{/each}
			</tbody>
		</table>
	</div>

	<!-- Below 1024px the table becomes a list: each row is one link with a 44px touch target. -->
	<div class="lg:hidden">
		{#if rows.length > 1}
			<div class="mb-2 flex items-center justify-between gap-3">
				<p class="text-caption font-semibold text-muted">
					{order === 'score' ? COPY.sortedByScore : COPY.sortedByApplied}
				</p>
				<Button variant="ghost" size="sm" onclick={toggleOrder}>
					{order === 'score' ? COPY.sortByApplied : COPY.sortByScore}
				</Button>
			</div>
		{/if}
		<ul class="overflow-hidden rounded-panel border border-line bg-card shadow-card">
			{#each rows as application (application.id)}
				<li class="border-line not-first:border-t">
					<a
						href={applicationHref(application.id)}
						class="flex min-h-11 items-start justify-between gap-3 px-4 py-3 hover:bg-wash focus-visible:ring-2 focus-visible:ring-focus focus-visible:outline-hidden focus-visible:ring-inset"
					>
						<span class="flex min-w-0 flex-col gap-1">
							<span class="font-bold [overflow-wrap:anywhere] text-ink">{application.name}</span>
							<span class="text-caption [overflow-wrap:anywhere] text-muted"
								>{application.email}</span
							>
							<span class="flex flex-wrap items-center gap-2">
								<StatusBadge status={application.status} />
								{@render session(application)}
							</span>
						</span>
						<span class="shrink-0 text-right"
							><OverallScore score={application.overall_score} /></span
						>
					</a>
				</li>
			{:else}
				<li>{@render empty()}</li>
			{/each}
		</ul>
	</div>
{/if}

<details class="group mt-6 rounded-panel border border-line bg-card shadow-card">
	<summary
		class="flex min-h-11 cursor-pointer list-none items-center justify-between gap-3 rounded-panel px-6 py-4 outline-hidden focus-visible:ring-2 focus-visible:ring-focus [&::-webkit-details-marker]:hidden"
	>
		<span>
			<span class="block text-base font-bold text-ink">{COPY.about}</span>
			<span class="block text-caption text-muted">Description and rubric · {criteria}</span>
		</span>
		<ChevronDown
			size={18}
			aria-hidden="true"
			class="shrink-0 text-muted transition-transform group-open:rotate-180 motion-reduce:transition-none"
		/>
	</summary>
	<div class="grid gap-6 border-t border-line px-6 py-5 lg:grid-cols-[minmax(0,1fr)_320px]">
		<div class="min-w-0 text-body-sm"><Markdown source={data.job.description} /></div>
		<section aria-labelledby="rubric-title">
			<h2 id="rubric-title" class="text-base font-bold text-ink">{COPY.rubric}</h2>
			<ul class="mt-2">
				{#each data.job.rubric as criterion (criterion.key)}
					<li
						class="flex items-start justify-between gap-3 border-t border-line py-3 first:border-t-0"
					>
						<div class="min-w-0">
							<p class="text-body-sm font-semibold text-ink">{criterion.label}</p>
							<p class="mt-0.5 text-caption text-muted">{criterion.description}</p>
						</div>
						<span class="shrink-0 text-caption text-muted">{WEIGHT[criterion.weight]}</span>
					</li>
				{/each}
			</ul>
		</section>
	</div>
</details>
