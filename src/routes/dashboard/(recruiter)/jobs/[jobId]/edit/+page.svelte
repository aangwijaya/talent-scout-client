<script lang="ts">
	import { resolve } from '$app/paths';
	import JobForm from '$lib/components/JobForm.svelte';
	import PageHeader from '$lib/components/PageHeader.svelte';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();

	const jobHref = $derived(resolve('/dashboard/(recruiter)/jobs/[jobId]', { jobId: data.job.id }));
	const crumbs = $derived([
		{ label: 'Jobs', href: resolve('/dashboard/(recruiter)/jobs') },
		{ label: data.job.title, href: jobHref },
		{ label: 'Edit' }
	]);
</script>

<svelte:head><title>Edit {data.job.title} · Talent Scout</title></svelte:head>

<div class="mx-auto max-w-[880px]">
	<div class="mb-6">
		<PageHeader
			title="Edit job"
			{crumbs}
			meta="Editing a job only affects interviews created after you save."
		/>
	</div>

	{#key data.job.id}
		<JobForm
			mode="edit"
			initial={form?.values ?? data.job}
			locked={data.locked}
			applicantCount={data.job.application_count}
			errors={form?.errors}
			cancelHref={jobHref}
		/>
	{/key}
</div>
