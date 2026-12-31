<script lang="ts">
	import { resolve } from '$app/paths';
	import EmptyState from '#lib/components/EmptyState.svelte';
	import StatusBadge from '#lib/components/StatusBadge.svelte';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
</script>

<svelte:head>
	<title>{data.title} — cipta it desk</title>
</svelte:head>

<section class="mx-auto max-w-3xl space-y-4">
	<div class="flex flex-wrap items-center justify-between gap-2">
		<h1 class="text-xl font-bold tracking-tight text-zinc-950 sm:text-2xl">{data.title}</h1>
		<StatusBadge value={data.milestone} tone="info" />
	</div>

	<EmptyState title="Page under construction" description={data.summary} icon="wrench">
		{#snippet action()}
			<a
				href={resolve('/(app)')}
				class="inline-flex min-h-11 items-center justify-center rounded-xl bg-zinc-950 px-5 text-sm font-medium text-white transition hover:bg-zinc-800"
			>
				Back to Overview
			</a>
		{/snippet}
	</EmptyState>
</section>
