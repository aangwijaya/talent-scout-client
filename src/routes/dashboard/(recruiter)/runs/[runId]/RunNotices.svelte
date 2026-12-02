<script lang="ts">
	import WifiOff from '@lucide/svelte/icons/wifi-off';
	import Notice from '$lib/components/Notice.svelte';

	type Props = {
		/** The connection-lost text, or null while the stream is fine. */
		connection: string | null;
		reconnecting: boolean;
		onreconnect: () => void;
		/** The run's error once it failed, else null. */
		runError: string | null;
	};

	let { connection, reconnecting, onreconnect, runError }: Props = $props();
</script>

{#if connection !== null}
	<div class="px-6 pt-3 max-sm:px-4">
		<Notice
			variant="warning"
			role="alert"
			icon={WifiOff}
			action={{
				label: reconnecting ? 'Reconnecting…' : 'Reconnect',
				onclick: onreconnect,
				loading: reconnecting
			}}
		>
			{connection}
		</Notice>
	</div>
{/if}
{#if runError !== null}
	<div class="px-6 pt-3 max-sm:px-4">
		<Notice variant="danger">
			The run failed with <code class="font-mono">{runError}</code>. The steps after it were
			skipped.
		</Notice>
	</div>
{/if}
