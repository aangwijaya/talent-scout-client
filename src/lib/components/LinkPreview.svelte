<script lang="ts">
	/** Tags that LinkedIn and chat apps read for a shared link. Only for public pages. */
	type Props = { title: string; description: string; path: string };

	let { title, description, path }: Props = $props();

	// The page and image URLs have to be absolute, and the apps cannot open a preview deploy.
	// The same domain as `routes` in wrangler.jsonc.
	const SITE = 'https://talentscout.wijayasakti.dev';
	const ALT =
		'Talent Scout, from answer to evidence: a candidate answer with the quoted words marked, and the score 4 out of 5 they support';
</script>

<svelte:head>
	<meta name="description" content={description} />
	<meta property="og:type" content="website" />
	<meta property="og:site_name" content="Talent Scout" />
	<meta property="og:url" content="{SITE}{path}" />
	<meta property="og:title" content={title} />
	<meta property="og:description" content={description} />
	<meta property="og:image" content="{SITE}/og.png" />
	<meta property="og:image:width" content="1200" />
	<meta property="og:image:height" content="627" />
	<meta property="og:image:alt" content={ALT} />
	<meta name="twitter:card" content="summary_large_image" />
</svelte:head>
