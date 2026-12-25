<script lang="ts">
	import { resolve } from '$app/paths';
	import JobForm from '$lib/components/JobForm.svelte';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();

	const jobHref = $derived(resolve('/dashboard/(recruiter)/jobs/[jobId]', { jobId: data.job.id }));
</script>

<svelte:head><title>Edit {data.job.title} · Talent Scout</title></svelte:head>

{#key data.job.id}
	<JobForm
		mode="edit"
		jobTitle={data.job.title}
		initial={form?.values ?? data.job}
		locked={data.locked}
		applicantCount={data.job.application_count}
		errors={form?.errors}
		cancelHref={jobHref}
	/>
{/key}
