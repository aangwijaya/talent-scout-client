<script lang="ts">
	import ArrowDown from '@lucide/svelte/icons/arrow-down';
	import ChevronRight from '@lucide/svelte/icons/chevron-right';
	import CircleCheck from '@lucide/svelte/icons/circle-check';
	import Search from '@lucide/svelte/icons/search';
	import Users from '@lucide/svelte/icons/users';
	import { goto } from '$app/navigation';
	import { resolve } from '$app/paths';
	import { navigating, page } from '$app/state';
	import Button from '$lib/components/Button.svelte';
	import CopyButton from '$lib/components/CopyButton.svelte';
	import EmptyState from '$lib/components/EmptyState.svelte';
	import OverallScore from '$lib/components/OverallScore.svelte';
	import SegmentedControl from '$lib/components/SegmentedControl.svelte';
	import SpokenEnglishChip from '$lib/components/SpokenEnglishChip.svelte';
	import StatusBadge from '$lib/components/StatusBadge.svelte';
	import TableSkeleton from '$lib/components/TableSkeleton.svelte';
	import { formatJobDate, sessionLabel } from '$lib/components/format';
	import Markdown from '$lib/markdown/Markdown.svelte';
	import type { ApplicationStatus } from '$lib/server/api/types';
	import { parseStatus, sortApplications, STATUSES, type SortOrder } from './applicants';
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
		about: 'About this job',
		rubric: 'Rubric'
	};
	const SAVED = { created: 'Job created', updated: 'Changes saved' } as const;
	const saved = $derived.by(() => {
		const value = page.url.searchParams.get('saved');
		return value === 'created' || value === 'updated' ? SAVED[value] : null;
	});

	const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;
	const readyCount = $derived(
		data.counts && (data.counts.find((c) => c.status === 'review')?.count ?? 0)
	);

	const allHref = $derived(resolve('/dashboard/(recruiter)/jobs/[jobId]', { jobId: data.job.id }));
	const filters = $derived([
		{ value: 'all', label: COPY.all, count: data.total },
		...(data.counts && data.status && !data.counts.some((c) => c.status === data.status)
			? [{ value: data.status, label: labels[data.status], count: 0 }]
			: []),
		...(data.counts?.map(({ status, count }) => ({
			value: status,
			label: labels[status],
			count
		})) ?? STATUSES.map((status) => ({ value: status, label: labels[status] })))
	]);
	const pendingQueue = $derived(
		navigating.to?.route.id === page.route.id && navigating.to.url.pathname === page.url.pathname
			? navigating.to.url.searchParams
			: null
	);
	const queue = $derived(pendingQueue ?? page.url.searchParams);
	const status = $derived(pendingQueue ? parseStatus(pendingQueue.get('status')) : data.status);
	const order = $derived<SortOrder>(queue.get('sort') === 'applied' ? 'applied' : 'score');
	function queueSearch(status: string, sortOrder: SortOrder = order) {
		const query = [
			status === 'all' ? '' : `status=${encodeURIComponent(status)}`,
			sortOrder === 'applied' ? 'sort=applied' : ''
		]
			.filter(Boolean)
			.join('&');
		return query ? `?${query}` : '';
	}

	function filter(value: string) {
		// Kit 3: `reset: false` keeps focus on the segment and the scroll position.
		// eslint-disable-next-line svelte/no-navigation-without-resolve -- the path is resolved above
		void goto(`${allHref}${queueSearch(value)}`, { reset: false });
	}

	function sort(value: SortOrder) {
		if (value === order) return;
		// When replacing an unfinished filter request, keep the filter's intended history entry.
		const replace = status === data.status;
		// eslint-disable-next-line svelte/no-navigation-without-resolve -- the path is resolved above
		void goto(`${allHref}${queueSearch(status ?? 'all', value)}`, { replace, reset: false });
	}

	const rows = $derived(sortApplications(data.applications, order));

	// A filter change re-runs this page's load; show the skeleton in place of the rows meanwhile.
	const loading = $derived(
		navigating.to?.route.id === page.route.id &&
			navigating.to?.url.searchParams.get('status') !== page.url.searchParams.get('status')
	);

	const applicationHref = (applicationId: string) =>
		resolve('/dashboard/(recruiter)/applications/[applicationId]', { applicationId });
	const criteria = $derived(plural(data.job.rubric.length, 'criterion', 'criteria'));
	const WEIGHT = { 1: 'Low', 2: 'Normal', 3: 'High' } as Record<number, string>;
</script>

<svelte:head><title>{data.job.title} · Applicants · Talent Scout</title></svelte:head>

{#snippet empty()}
	{#if data.status}
		<EmptyState
			swiss
			icon={Search}
			title="No {labels[data.status].toLowerCase()} applicants"
			description={COPY.noMatchDescription}
		>
			{#snippet action()}
				<Button variant="secondary" href="{allHref}{queueSearch('all')}">{COPY.showAll}</Button>
			{/snippet}
		</EmptyState>
	{:else}
		<EmptyState
			swiss
			icon={Users}
			title={COPY.noneTitle}
			description={data.job.status === 'closed'
				? 'This job is closed to applications.'
				: COPY.noneDescription}
		/>
	{/if}
{/snippet}

{#snippet session(application: (typeof rows)[number])}
	<span class="text-caption whitespace-nowrap text-swiss-muted"
		>{sessionLabel(application.session_status)}</span
	>
{/snippet}

<header>
	<nav aria-label="Breadcrumb" class="mb-2 flex items-center gap-1 text-[15px]">
		<a
			class="inline-flex min-h-11 min-w-11 items-center font-semibold hover:underline focus-visible:outline-2 focus-visible:outline-swiss-focus"
			href={resolve('/dashboard/(recruiter)/jobs')}>{COPY.jobs}</a
		>
		<ChevronRight size={15} class="shrink-0" aria-hidden="true" />
		<span aria-current="page" class="truncate">{data.job.title}</span>
	</nav>
	<div class="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
		<div class="min-w-0">
			<h1 class="jobs-heading">{data.job.title}</h1>
			<div class="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-body-sm text-swiss-muted">
				<StatusBadge status={data.job.status} />
				{#if data.job.spoken_english_required}<SpokenEnglishChip />{/if}
				<span class="inline-flex flex-wrap items-center gap-x-2">
					<span
						>{plural(data.total, 'applicant', 'applicants')}{readyCount === null ? '' : ' ·'}</span
					>
					{#if readyCount}
						<a
							href="{allHref}{queueSearch('review')}"
							class="inline-flex min-h-11 items-center font-bold text-swiss-brand underline underline-offset-2 focus-visible:outline-2 focus-visible:outline-swiss-focus"
							>{readyCount} ready to review</a
						>
					{:else if readyCount === 0}
						<span>0 ready to review</span>
					{/if}
				</span>
			</div>
		</div>
		<div class="flex shrink-0 flex-wrap items-center gap-2 sm:gap-3 lg:mt-1.5">
			<Button
				variant="secondary"
				href={resolve('/dashboard/(recruiter)/jobs/[jobId]/edit', { jobId: data.job.id })}
				class="max-[356px]:px-3">{COPY.editJob}</Button
			>
			{#if data.job.status === 'open'}
				<CopyButton
					value={data.job.apply_url}
					label={COPY.copyLink}
					variant="primary"
					announcement={COPY.copied}
					class="max-[356px]:px-3"
				/>
			{/if}
		</div>
	</div>
</header>
{#if saved}
	<p role="status" class="mt-4 flex items-center gap-2 text-body-sm text-swiss-success-text">
		<CircleCheck size={16} aria-hidden="true" />{saved}
	</p>
{/if}
<details class="mt-3">
	<summary
		class="min-h-11 cursor-pointer py-2.5 text-base font-bold focus-visible:outline-2 focus-visible:outline-swiss-focus"
		>{COPY.about} · {criteria}</summary
	>
	<div
		class="grid gap-6 border-t border-swiss-line py-5 [overflow-wrap:anywhere] lg:grid-cols-[minmax(0,1fr)_320px]"
	>
		<div class="min-w-0 text-body-sm">
			<Markdown class="swiss-markdown" source={data.job.description} />
		</div>
		<section aria-labelledby="rubric-title">
			<h2 id="rubric-title" class="text-base font-bold text-swiss-ink">{COPY.rubric}</h2>
			<ul class="mt-2">
				{#each data.job.rubric as criterion (criterion.key)}
					<li
						class="flex items-start justify-between gap-3 border-t border-swiss-line py-3 first:border-t-0"
					>
						<div class="min-w-0">
							<p class="text-body-sm font-semibold text-swiss-ink">{criterion.label}</p>
							<p class="mt-0.5 text-caption text-swiss-muted">{criterion.description}</p>
						</div>
						<span class="shrink-0 text-caption text-swiss-muted">{WEIGHT[criterion.weight]}</span>
					</li>
				{/each}
			</ul>
		</section>
	</div>
</details>

{#if data.total > 0}
	<SegmentedControl
		mode="radio"
		tickets="calm"
		label={COPY.filterLabel}
		options={filters}
		value={status ?? 'all'}
		onchange={filter}
		class="mt-4 text-[15px]"
	/>
	<div class="mt-3 flex text-body-sm font-semibold lg:hidden">
		<label
			>Sort by
			<select
				class="mt-1 min-h-11 w-full rounded-sm border border-swiss-line-strong bg-swiss-card px-1.5 text-base font-normal focus-visible:outline-2 focus-visible:outline-swiss-focus"
				value={order}
				onchange={(event) => sort(event.currentTarget.value === 'applied' ? 'applied' : 'score')}
			>
				<option value="score">Top score</option><option value="applied">Latest</option>
			</select>
		</label>
	</div>
{/if}
{#snippet column(key: SortOrder, label: string)}
	<th scope="col" aria-sort={order === key ? 'descending' : 'none'}>
		<button
			type="button"
			class="inline-flex min-h-11 cursor-pointer items-center gap-1 whitespace-nowrap text-swiss-ink hover:underline focus-visible:outline-2 focus-visible:outline-swiss-focus"
			onclick={() => sort(key)}
		>
			{label}{#if order === key}<ArrowDown size={14} aria-hidden="true" />{/if}
		</button>
	</th>
{/snippet}
{#if loading || rows.length}
	<div class="jobs-sheet max-lg:hidden">
		<table>
			<thead
				><tr
					><th scope="col">Applicant</th><th scope="col">Status</th>
					{@render column('score', COPY.score)}
					{@render column('applied', 'Applied')}
					<th scope="col"><span class="sr-only">Actions</span></th>
				</tr></thead
			>
			<tbody>
				{#each loading ? [] : rows as application (application.id)}
					<tr>
						<td class="max-w-[32vw]">
							<a href={applicationHref(application.id)} class="jobs-link">{application.name}</a>
							<span class="block text-body-sm [overflow-wrap:anywhere] text-swiss-muted"
								>{application.email}</span
							>
						</td>
						<td
							><span class="flex flex-col items-start"
								><StatusBadge status={application.status} />{@render session(application)}</span
							></td
						>
						<td><OverallScore score={application.overall_score} /></td>
						<td class="whitespace-nowrap">{formatJobDate(application.created_at)}</td>
						<td class="text-right"
							><span aria-hidden="true" class="inline-flex items-center gap-1 font-semibold"
								>{application.overall_score === null ? 'View' : 'Review'}<ChevronRight
									size={18}
								/></span
							></td
						>
					</tr>
				{/each}
			</tbody>
		</table>
	</div>
{/if}
{#if loading}
	<div class="[&_[role=status]+div]:hidden"><TableSkeleton label={COPY.loading} /></div>
{:else if !rows.length}
	{@render empty()}
{:else}
	<div class="lg:hidden">
		<ul class="jobs-sheet">
			{#each rows as application (application.id)}
				<li>
					<a
						href={applicationHref(application.id)}
						class="block min-h-11 focus-visible:outline-2 focus-visible:outline-swiss-focus"
					>
						<span class="jobs-link"
							>{application.name}<ChevronRight
								size={18}
								class="shrink-0"
								aria-hidden="true"
							/></span
						>
						<span class="block text-body-sm [overflow-wrap:anywhere] text-swiss-muted"
							>{application.email}</span
						>
						<span class="my-2 flex flex-wrap items-center justify-between gap-2">
							<StatusBadge status={application.status} /><strong class="text-[18px]"
								><OverallScore score={application.overall_score} /></strong
							>
						</span>
						<span
							class="flex flex-wrap items-center justify-between gap-1 text-body-sm text-swiss-muted"
							>Applied {formatJobDate(application.created_at)} {@render session(application)}</span
						>
					</a>
				</li>
			{/each}
		</ul>
	</div>
{/if}
