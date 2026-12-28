<script lang="ts">
	import FileText from '@lucide/svelte/icons/file-text';
	import Upload from '@lucide/svelte/icons/upload';

	type Props = {
		name: string;
		label: string;
		error?: string;
		warningId?: string;
		/** Called with the chosen, dropped or removed (`null`) file. */
		onchange: (file: File | null) => void;
	};

	let { name, label, error, warningId, onchange }: Props = $props();

	const COPY = {
		drop: 'Drop your CV here or',
		choose: 'choose a file',
		hint: 'PDF, up to 2 MB',
		remove: 'Remove',
		removeLabel: (file: string) => `Remove ${file}`
	};
	const FIELD =
		'flex min-h-[47px] items-center rounded-badge border pl-[13px] peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-swiss-focus';

	const uid = $props.id();
	const ids = {
		input: `${uid}-input`,
		hint: `${uid}-hint`,
		file: `${uid}-file`,
		error: 'cv-error'
	};

	let input = $state<HTMLInputElement>();
	let file = $state<File | null>(null);
	let dragging = $state(false);

	const describedBy = $derived(
		[ids.hint, warningId, file && ids.file, error && ids.error].filter(Boolean).join(' ')
	);

	function formatSize(bytes: number): string {
		if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
		return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
	}
	function formatType(chosen: File): string {
		if (chosen.type === 'application/pdf') return 'PDF';
		return chosen.name.split('.').pop()?.toUpperCase() ?? 'File';
	}

	function choose(next: File | null) {
		file = next;
		onchange(next);
	}

	function onDrop(event: DragEvent) {
		event.preventDefault();
		dragging = false;
		const dropped = event.dataTransfer?.files[0];
		if (!dropped) return;
		// Put the dropped file on the real input so the form submits it.
		if (input && typeof DataTransfer !== 'undefined') {
			const transfer = new DataTransfer();
			transfer.items.add(dropped);
			input.files = transfer.files;
		}
		choose(dropped);
	}

	function remove() {
		if (input) input.value = '';
		choose(null);
		input?.focus();
	}
</script>

<div class="flex flex-col gap-1.5">
	<div class="flex flex-wrap items-baseline justify-between gap-x-3">
		<span class="text-base font-[650]" aria-hidden="true">{label}</span>
		<span id={ids.hint} class="text-body-sm text-muted">{COPY.hint}</span>
	</div>
	<div
		data-testid="cv-dropzone"
		role="presentation"
		class="relative"
		ondragover={(event) => {
			event.preventDefault();
			dragging = true;
		}}
		ondragleave={() => (dragging = false)}
		ondrop={onDrop}
	>
		<input
			bind:this={input}
			id={ids.input}
			type="file"
			{name}
			accept="application/pdf,.pdf"
			required
			aria-invalid={error ? true : undefined}
			aria-describedby={describedBy}
			onchange={(event) => choose(event.currentTarget.files?.[0] ?? null)}
			class="peer sr-only"
		/>
		{#if file}
			<div
				class={[
					FIELD,
					'gap-2.5',
					dragging && 'bg-wash',
					error ? 'border-danger' : 'border-line-strong'
				]}
			>
				<FileText size={18} aria-hidden="true" class="shrink-0 text-brand-strong" />
				<label for={ids.input} class="min-w-0 flex-1 cursor-pointer py-1.5">
					<span class="sr-only">{label}:</span>
					<span class="block truncate text-body-sm font-semibold">{file.name}</span>
					<span id={ids.file} class="block text-caption text-muted">
						{formatSize(file.size)} · {formatType(file)}
					</span>
				</label>
				<button
					type="button"
					onclick={remove}
					aria-label={COPY.removeLabel(file.name)}
					class="inline-flex h-11 shrink-0 cursor-pointer items-center rounded-badge px-3 text-body-sm font-semibold whitespace-nowrap text-danger-text hover:underline"
				>
					{COPY.remove}
				</button>
			</div>
		{:else}
			<label
				for={ids.input}
				class={[
					FIELD,
					'cursor-pointer gap-2.5 py-2 pr-[13px] hover:bg-wash',
					dragging && 'bg-wash',
					dragging ? 'border-brand-strong' : error ? 'border-danger' : 'border-line-strong'
				]}
			>
				<Upload size={18} aria-hidden="true" class="shrink-0 text-brand-strong" />
				<span>
					<span class="sr-only">{label}:</span>
					{COPY.drop}
					<span class="font-semibold text-brand-strong underline underline-offset-2">
						{COPY.choose}
					</span>
				</span>
			</label>
		{/if}
	</div>
	{#if error}
		<p id={ids.error} role="alert" class="text-body-sm text-danger-text">{error}</p>
	{/if}
</div>
