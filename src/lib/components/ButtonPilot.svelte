<script lang="ts">
	import Plus from '@lucide/svelte/icons/plus';
	import Button from './Button.svelte';
</script>

<Button variant="secondary"><Plus size={18} aria-hidden="true" />Create</Button>
<Button variant="primary" loading>Creating</Button>
<Button variant="primary" disabled><Plus size={18} aria-hidden="true" />Create</Button>
