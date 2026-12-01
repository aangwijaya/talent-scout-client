<script lang="ts">
	import FileText from '@lucide/svelte/icons/file-text';
	import Upload from '@lucide/svelte/icons/upload';

	type Props = {
		name: string;
		label: string;
		error?: string;
		/** Called with the chosen, dropped or removed (`null`) file. */
		onchange: (file: File | null) => void;
	};

	let { name, label, error, onchange }: Props = $props();

	const COPY = {
		drop: 'Drop your CV here or',
		choose: 'choose a file',
		hint: 'PDF, up to 2 MB',
		remove: 'Remove',
		removeLabel: (file: string) => `Remove ${file}`
	};

	const uid = $props.id();
	const ids = { input: `${uid}-input`, hint: `${uid}-hint`, error: 'cv-error' };

	let input = $state<HTMLInputElement>();
	let file = $state<File | null>(null);
	let dragging = $state(false);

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
	<span class="text-body-sm font-semibold text-ink" aria-hidden="true">{label}</span>
	<div
		data-testid="cv-dropzone"
		role="presentation"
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
			aria-describedby={error ? `${ids.hint} ${ids.error}` : ids.hint}
			onchange={(event) => choose(event.currentTarget.files?.[0] ?? null)}
			class="peer sr-only"
		/>
		{#if file}
			<div
				class={[
					'flex items-center gap-3 rounded-input border bg-card p-3 peer-focus-visible:ring-2 peer-focus-visible:ring-focus peer-focus-visible:ring-offset-2',
					error ? 'border-danger' : 'border-line-strong'
				]}
			>
				<span
					class="flex size-9 shrink-0 items-center justify-center rounded-card bg-wash text-brand-strong"
					aria-hidden="true"
				>
					<FileText size={18} />
				</span>
				<label for={ids.input} class="min-w-0 flex-1 cursor-pointer">
					<span class="sr-only">{label}:</span>
					<span class="block truncate text-body-sm font-semibold text-ink">{file.name}</span>
					<span id={ids.hint} class="block text-caption text-muted">
						{formatSize(file.size)} · {formatType(file)}
					</span>
				</label>
				<button
					type="button"
					onclick={remove}
					aria-label={COPY.removeLabel(file.name)}
					class="inline-flex h-11 shrink-0 cursor-pointer items-center rounded-full px-3 text-body-sm font-semibold whitespace-nowrap text-danger-text outline-hidden hover:bg-danger-tint focus-visible:ring-2 focus-visible:ring-focus focus-visible:ring-offset-2"
				>
					{COPY.remove}
				</button>
			</div>
		{:else}
			<label
				for={ids.input}
				class={[
					'flex min-h-28 cursor-pointer flex-col items-center justify-center gap-1.5 rounded-input border-[1.5px] border-dashed p-4 text-center transition-colors peer-focus-visible:ring-2 peer-focus-visible:ring-focus peer-focus-visible:ring-offset-2',
					dragging
						? 'border-brand-strong bg-wash'
						: error
							? 'border-danger bg-canvas'
							: 'border-line-strong bg-canvas hover:bg-wash'
				]}
			>
				<Upload size={24} aria-hidden="true" class="text-brand-strong" />
				<span class="text-body-sm text-ink">
					<span class="sr-only">{label}:</span>
					{COPY.drop}
					<span class="font-semibold text-brand-strong underline underline-offset-2">
						{COPY.choose}
					</span>
				</span>
				<span id={ids.hint} class="text-caption text-muted">{COPY.hint}</span>
			</label>
		{/if}
	</div>
	{#if error}
		<p id={ids.error} role="alert" class="text-caption text-danger-text">{error}</p>
	{/if}
</div>
