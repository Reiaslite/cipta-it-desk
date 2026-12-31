<script lang="ts">
	import { resolve } from '$app/paths';
	import { page } from '$app/state';
	import Icon from '#lib/components/Icon.svelte';

	let isNotFound = $derived(page.status === 404);
	let isForbidden = $derived(page.status === 403);

	let heading = $derived(
		isNotFound ? 'Page not found' : isForbidden ? 'Access denied' : 'Something went wrong'
	);

	let description = $derived(
		isNotFound
			? `We couldn't find "${page.url.pathname}". It may have moved or hasn't been built yet.`
			: isForbidden
				? 'Your role does not have permission to view this page.'
				: (page.error?.message ?? 'An unexpected error occurred. Please try again.')
	);
</script>

<svelte:head>
	<title>{page.status} — cipta it desk</title>
</svelte:head>

<div class="auth-dot-grid flex min-h-dvh flex-col items-center justify-center p-4 sm:p-6">
	<main class="w-full max-w-md overflow-hidden rounded-4xl bg-zinc-950 text-white shadow-2xl">
		<div class="p-6 sm:p-8">
			<div
				class="mb-5 inline-flex items-center gap-2 rounded-full border border-white/15 bg-zinc-900 px-3.5 py-1.5 font-mono text-xs font-medium text-zinc-300"
			>
				<Icon name="alert-circle" class="size-4 text-amber-400" />
				<span>Error {page.status}</span>
			</div>

			<h1 class="text-2xl font-bold tracking-tight text-white sm:text-3xl">
				{heading}
			</h1>
			<p class="mt-2.5 text-sm leading-relaxed text-zinc-400">
				{description}
			</p>

			<div class="mt-7 flex flex-col gap-3 sm:flex-row">
				<a
					href={resolve('/(app)')}
					class="flex min-h-12 flex-1 items-center justify-center rounded-full bg-white px-5 text-sm font-semibold text-zinc-950 transition hover:bg-zinc-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
				>
					Back to Overview
				</a>

				<button
					type="button"
					onclick={() => history.back()}
					class="flex min-h-12 flex-1 items-center justify-center rounded-full border border-white/15 bg-zinc-900 px-5 text-sm font-medium text-zinc-200 transition hover:bg-zinc-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
				>
					Go back
				</button>
			</div>
		</div>
	</main>
</div>
