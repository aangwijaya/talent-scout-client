<script lang="ts">
	import { enhance, type SubmitFunction } from '$app/forms';
	import ArrowDown from '@lucide/svelte/icons/arrow-down';
	import CircleCheck from '@lucide/svelte/icons/circle-check';
	import Mic from '@lucide/svelte/icons/mic';
	import Button from '$lib/components/Button.svelte';
	import CvDropzone from '$lib/components/CvDropzone.svelte';
	import InlineError from '$lib/components/InlineError.svelte';
	import Input from '$lib/components/Input.svelte';
	import JobDescription from '$lib/components/JobDescription.svelte';
	import Logo from '$lib/components/Logo.svelte';
	import Notice from '$lib/components/Notice.svelte';
	import { scrollToElement } from '$lib/scroll';
	import { validateApplication, validateCv, type ApplicationErrors } from './validate';
	import type { PageProps } from './$types';

	const COPY = {
		applyingFor: "You're applying for",
		stepsLabel: 'What happens next',
		steps: [
			{ title: 'Apply with your CV', body: 'Name, email and a PDF.' },
			{ title: 'Get your interview link', body: "Start whenever you're ready." },
			{ title: 'Talk for about 15 minutes', body: 'An AI interviewer asks about your experience.' },
			{ title: 'A person reviews it', body: 'The recruiter decides, not the AI.' }
		],
		about: 'About the role',
		submit: 'Submit application',
		submitting: 'Submitting…',
		next: "Next, you'll receive a link to start your interview.",
		apply: 'Apply',
		formHeading: 'Your details',
		name: 'Full name',
		email: 'Email',
		cv: 'CV',
		closed: 'This job is no longer accepting applications.',
		spoken:
			"The interview is spoken, in English. You'll need a microphone, or you can answer in text.",
		successHeading: 'Application received',
		demo: 'This is a public demo: anyone can read what you submit. Use a sample CV, not your real one.'
	};

	let { data, form }: PageProps = $props();

	let submitting = $state(false);
	let clientErrors = $state<ApplicationErrors>({});
	let collapsible = $state(false);
	let formCard = $state<HTMLDivElement>();
	let formInView = $state(false);

	$effect(() => {
		if (!formCard) return;
		const observer = new IntersectionObserver(([entry]) => (formInView = entry.isIntersecting));
		observer.observe(formCard);
		return () => observer.disconnect();
	});

	const errors = $derived<ApplicationErrors>({
		...(form && 'errors' in form ? form.errors : {}),
		...clientErrors
	});
	const values = $derived((form && 'values' in form && form.values) || { name: '', email: '' });
	const success = $derived(form && 'message' in form ? form.message : null);
	const apiError = $derived(form && 'error' in form ? form.error : null);
	const open = $derived(data.job.status !== 'closed');
	/** Phones only (hidden from 1024px), and only when a long description pushes the form down. */
	const applyBar = $derived(collapsible && open && !success);

	function goToForm(event: MouseEvent) {
		if (!formCard) return;
		event.preventDefault();
		scrollToElement(formCard, { focus: formCard.querySelector('input') });
	}

	function onCvChange(file: File | null) {
		clientErrors = { ...clientErrors, cv: file ? validateCv(file) : undefined };
	}

	const submit: SubmitFunction = ({ formData, cancel }) => {
		clientErrors = validateApplication(formData);
		if (Object.keys(clientErrors).length > 0) return cancel();
		submitting = true;
		return async ({ update }) => {
			await update({ reset: false });
			submitting = false;
		};
	};
</script>

<svelte:head>
	<title>Apply: {data.job.title} · Talent Scout</title>
</svelte:head>

<main class={['min-h-dvh bg-canvas text-body', applyBar && 'max-lg:pb-28']}>
	<header class="bg-wash px-4 pt-7 pb-8 lg:px-6 lg:pb-10">
		<div class="mx-auto flex max-w-[1120px] flex-col gap-5">
			<Logo />
			<div class="flex flex-col gap-1">
				<p class="text-body-sm font-semibold text-muted">{COPY.applyingFor}</p>
				<h1 class="text-heading font-extrabold break-words text-ink lg:text-display">
					{data.job.title}
				</h1>
			</div>
			{#if data.job.spoken_english_required}
				<Notice variant="ai" icon={Mic} class="max-w-[640px]">{COPY.spoken}</Notice>
			{/if}
			<ol
				aria-label={COPY.stepsLabel}
				class="flex flex-col overflow-hidden rounded-card bg-card lg:flex-row lg:flex-wrap lg:gap-3 lg:overflow-visible lg:bg-transparent"
			>
				{#each COPY.steps as step, i (step.title)}
					<li
						class="flex items-center gap-3 border-line px-4 py-3 not-last:border-b lg:items-start lg:rounded-input lg:border-0 lg:bg-card lg:shadow-hover"
					>
						<span
							aria-hidden="true"
							class={[
								'flex size-6 shrink-0 items-center justify-center rounded-full text-caption font-bold lg:size-7 lg:text-body-sm',
								i === 0 ? 'bg-brand-strong text-card' : 'bg-wash text-brand-strong'
							]}
						>
							{i + 1}
						</span>
						<span class="flex flex-col">
							<span class="text-body-sm font-semibold text-ink">{step.title}</span>
							<span class="hidden text-caption text-muted lg:block">{step.body}</span>
						</span>
					</li>
				{/each}
			</ol>
		</div>
	</header>

	<!-- Same structure as the header: side padding outside, the 1120px column inside. -->
	<div class="px-4 py-8 lg:px-6">
		<div class="mx-auto flex max-w-[1120px] flex-col gap-6">
			{#if success}
				<div
					class="mx-auto flex w-full max-w-[640px] flex-col items-center gap-3 rounded-panel border border-line bg-card p-8 text-center shadow-panel"
				>
					<CircleCheck size={40} aria-hidden="true" class="text-success-text" />
					<h2 class="text-subheading font-semibold text-ink">{COPY.successHeading}</h2>
					<p role="status">{success}</p>
				</div>
			{:else}
				<div
					class="flex flex-col gap-6 lg:grid lg:grid-cols-[minmax(0,1fr)_400px] lg:items-start lg:gap-8"
				>
					<JobDescription
						source={data.job.description}
						title={COPY.about}
						toc
						bind:collapsible
						class="shadow-card"
					/>

					{#if !open}
						<Notice variant="neutral">{COPY.closed}</Notice>
					{:else}
						<div
							id="apply"
							bind:this={formCard}
							class="scroll-mt-6 rounded-panel border border-line bg-card p-5 shadow-panel sm:p-6 lg:sticky lg:top-6"
						>
							<form
								method="POST"
								enctype="multipart/form-data"
								novalidate
								use:enhance={submit}
								class="flex flex-col gap-4"
							>
								<h2 class="text-subheading font-bold text-ink">{COPY.formHeading}</h2>

								{#if data.demo}
									<Notice variant="info">{COPY.demo}</Notice>
								{/if}
								{#if apiError}
									<InlineError message={apiError} />
								{/if}

								<Input
									label={COPY.name}
									name="name"
									autocomplete="name"
									required
									minlength={2}
									maxlength={100}
									value={values.name}
									error={errors.name}
									class="h-12 lg:h-11"
								/>
								<Input
									label={COPY.email}
									name="email"
									type="email"
									autocomplete="email"
									required
									value={values.email}
									error={errors.email}
									class="h-12 lg:h-11"
								/>
								<CvDropzone name="cv" label={COPY.cv} error={errors.cv} onchange={onCvChange} />

								<div class="flex flex-col gap-2">
									<Button
										type="submit"
										variant="primary"
										size="lg"
										class="w-full lg:h-12"
										loading={submitting}
									>
										{submitting ? COPY.submitting : COPY.submit}
									</Button>
									<p class="text-center text-caption text-muted">{COPY.next}</p>
								</div>
							</form>
						</div>
					{/if}
				</div>
			{/if}
		</div>
	</div>

	{#if applyBar && !formInView}
		<div
			class="fixed inset-x-0 bottom-0 border-t border-line bg-card px-4 pt-3 pb-[calc(12px+env(safe-area-inset-bottom))] shadow-panel lg:hidden"
		>
			<Button href="#apply" variant="primary" size="lg" class="w-full" onclick={goToForm}>
				{COPY.apply}<ArrowDown size={18} aria-hidden="true" />
			</Button>
		</div>
	{/if}
</main>
