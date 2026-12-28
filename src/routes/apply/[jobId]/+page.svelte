<script lang="ts">
	import { enhance, type SubmitFunction } from '$app/forms';
	import ArrowRight from '@lucide/svelte/icons/arrow-right';
	import Mic from '@lucide/svelte/icons/mic';
	import { tick } from 'svelte';
	import ApplyShell from '$lib/components/ApplyShell.svelte';
	import ApplyShellClip from '$lib/components/ApplyShellClip.svelte';
	import Button from '$lib/components/Button.svelte';
	import CvDropzone from '$lib/components/CvDropzone.svelte';
	import InlineError from '$lib/components/InlineError.svelte';
	import Input from '$lib/components/Input.svelte';
	import JobDescription from '$lib/components/JobDescription.svelte';
	import LinkPreview from '$lib/components/LinkPreview.svelte';
	import Notice from '$lib/components/Notice.svelte';
	import { scrollToElement } from '$lib/scroll';
	import { validateApplication, validateCv, type ApplicationErrors } from './validate';
	import type { PageProps } from './$types';

	const COPY = {
		stepsLabel: 'What happens next',
		steps: [
			{ title: 'Apply with your CV', body: 'Name, email and a PDF.' },
			{ title: 'Get your interview link', body: "Start whenever you're ready." },
			{ title: 'Talk for about 15 minutes', body: 'An AI interviewer asks about your experience.' },
			{ title: 'A person reviews it', body: 'The recruiter decides, not the AI.' }
		],
		about: 'About the role',
		preview:
			'Apply with your CV, then take a 15-minute first interview with an AI interviewer. The recruiter decides, not the AI.',
		goToForm: 'Go to application',
		submit: 'Submit application',
		submitting: 'Submitting…',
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
	let sheet = $state<HTMLDivElement>();

	const errors = $derived<ApplicationErrors>({
		...(form && 'errors' in form ? form.errors : {}),
		...clientErrors
	});
	const values = $derived((form && 'values' in form && form.values) || { name: '', email: '' });
	const success = $derived(form && 'message' in form ? form.message : null);
	const apiError = $derived(form && 'error' in form ? form.error : null);
	const open = $derived(data.job.status !== 'closed');

	function goToForm(event: MouseEvent) {
		if (!sheet) return;
		event.preventDefault();
		scrollToElement(sheet, { focus: sheet.querySelector('input') });
	}

	function onCvChange(file: File | null) {
		clientErrors = { ...clientErrors, cv: file ? validateCv(file) : undefined };
	}

	/** The first field with an error, or the message when the whole application was refused. */
	async function focusError() {
		await tick();
		// A refusal from an earlier submit can still be shown above a field that is wrong now.
		const target =
			sheet?.querySelector<HTMLElement>('[aria-invalid="true"]') ??
			sheet?.querySelector<HTMLElement>('[data-form-error]');
		target?.focus();
	}

	const submit: SubmitFunction = async ({ formData, cancel }) => {
		clientErrors = validateApplication(formData);
		if (Object.keys(clientErrors).length > 0) {
			cancel();
			await focusError();
			return;
		}
		submitting = true;
		return async ({ update }) => {
			await update({ reset: false });
			submitting = false;
			await focusError();
		};
	};
</script>

<svelte:head>
	<title>
		{success ? COPY.successHeading : 'Apply'}: {data.job.title} · Talent Scout
	</title>
</svelte:head>
<LinkPreview
	title="Apply: {data.job.title}"
	description={COPY.preview}
	path="/apply/{data.job.id}"
/>

<ApplyShell stage={success ? 'received' : open ? 'form' : undefined}>
	<div class="apply-columns">
		{#if success}
			<div class="min-w-0">
				<!-- The scroll margin brings the top of the page back into view with the focus. -->
				<h1
					tabindex="-1"
					{@attach (heading) => heading.focus()}
					class="apply-hero scroll-mt-40 outline-hidden"
				>
					{COPY.successHeading}
				</h1>
				<p class="apply-lead mt-[18px] lg:mt-[22px]">{data.job.title}</p>
			</div>
			<div class="apply-stack relative min-w-0">
				<div class="apply-sheet apply-sheet--clipped">
					<ApplyShellClip />
					<h2 class="text-[24px] leading-[1.08] font-extrabold tracking-[-0.04em] lg:text-[27px]">
						{COPY.stepsLabel}
					</h2>
					<p role="status" class="mt-4">{success}</p>
				</div>
			</div>
		{:else}
			<div class="min-w-0">
				<h1 class="apply-hero">{data.job.title}</h1>
				{#if data.job.spoken_english_required}
					<Notice variant="ai" icon={Mic} class="mt-[18px] max-w-[640px]">{COPY.spoken}</Notice>
				{/if}
				<JobDescription
					source={data.job.description}
					title={COPY.about}
					toc
					class="mt-[18px] lg:mt-[22px]"
				/>
				{#if open}
					<Button href="#apply" variant="secondary" class="mt-[18px] lg:hidden" onclick={goToForm}>
						{COPY.goToForm}<ArrowRight size={18} aria-hidden="true" />
					</Button>
				{/if}
				<ol aria-label={COPY.stepsLabel} class="mt-[18px] list-none lg:mt-[22px]">
					{#each COPY.steps as step, i (step.title)}
						<li
							class="grid grid-cols-[30px_minmax(0,1fr)] items-baseline gap-3 border-t border-line py-3 lg:grid-cols-[48px_minmax(0,1fr)] lg:py-[17px]"
						>
							<span aria-hidden="true" class="text-[21px] leading-none font-bold">
								{String(i + 1).padStart(2, '0')}
							</span>
							<div>
								<p
									class="text-[18px] leading-[1.08] font-extrabold tracking-[-0.025em] lg:text-[20px]"
								>
									{step.title}
								</p>
								<p class="mt-[5px] leading-[1.45] text-muted">{step.body}</p>
							</div>
						</li>
					{/each}
				</ol>
			</div>

			<div
				id="apply"
				bind:this={sheet}
				class="apply-stack relative min-w-0 scroll-mt-6 lg:top-6 [@media(width>=64rem)_and_(height>=48rem)]:sticky"
			>
				<div class={['apply-sheet', open && 'apply-sheet--clipped']}>
					{#if !open}
						<Notice variant="neutral">{COPY.closed}</Notice>
					{:else}
						<ApplyShellClip />
						<form
							method="POST"
							enctype="multipart/form-data"
							novalidate
							use:enhance={submit}
							class="flex flex-col gap-[18px] lg:gap-[22px]"
						>
							<h2 class="apply-subhead">{COPY.formHeading}</h2>

							{#if apiError}
								<div data-form-error tabindex="-1" class="scroll-mt-6">
									<InlineError message={apiError} />
								</div>
							{/if}

							<Input
								look="swiss"
								label={COPY.name}
								name="name"
								autocomplete="name"
								required
								minlength={2}
								maxlength={100}
								value={values.name}
								error={errors.name}
							/>
							<Input
								look="swiss"
								label={COPY.email}
								name="email"
								type="email"
								autocomplete="email"
								required
								value={values.email}
								error={errors.email}
							/>
							<div class="flex flex-col gap-2">
								{#if data.demo}
									<div id="cv-demo-warning"><Notice variant="info">{COPY.demo}</Notice></div>
								{/if}
								<CvDropzone
									name="cv"
									label={COPY.cv}
									error={errors.cv}
									onchange={onCvChange}
									warningId={data.demo ? 'cv-demo-warning' : undefined}
								/>
							</div>

							<Button type="submit" variant="primary" class="mt-[22px] w-full" loading={submitting}>
								{#if submitting}
									{COPY.submitting}
								{:else}
									{COPY.submit}<ArrowRight size={18} aria-hidden="true" />
								{/if}
							</Button>
						</form>
					{/if}
				</div>
			</div>
		{/if}
	</div>
</ApplyShell>
