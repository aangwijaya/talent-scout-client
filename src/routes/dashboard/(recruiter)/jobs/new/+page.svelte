<script lang="ts">
	import { resolve } from '$app/paths';
	import JobForm from '$lib/components/JobForm.svelte';
	import { JOB_LIMIT } from '$lib/components/job-form';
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

<JobForm
	mode="create"
	{atLimit}
	initial={form?.values ?? blank}
	errors={form?.errors}
	cancelHref={jobsHref}
/>
