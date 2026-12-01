<script lang="ts">
	import { resolve } from '$app/paths';
	import JobForm from '$lib/components/JobForm.svelte';
	import Notice from '$lib/components/Notice.svelte';
	import PageHeader from '$lib/components/PageHeader.svelte';
	import { JOB_LIMIT, LIMIT_MESSAGE } from '$lib/components/job-form';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();

	const jobsHref = resolve('/dashboard/(recruiter)/jobs');
	const atLimit = $derived(data.jobCount >= JOB_LIMIT);
	const blank = {
		title: '',
		description: '',
		status: 'open' as const,
		spoken_english_required: false,
		rubric: []
	};
</script>

<svelte:head><title>New job · Talent Scout</title></svelte:head>

<div class="mx-auto max-w-[880px]">
	<div class="mb-6">
		<PageHeader
			title="New job"
			crumbs={[{ label: 'Jobs', href: jobsHref }, { label: 'New job' }]}
		/>
		{#if atLimit}
			<Notice variant="neutral" class="mt-4">{LIMIT_MESSAGE}</Notice>
		{/if}
	</div>

	<JobForm
		mode="create"
		initial={form?.values ?? blank}
		errors={form?.errors}
		cancelHref={jobsHref}
	/>
</div>
