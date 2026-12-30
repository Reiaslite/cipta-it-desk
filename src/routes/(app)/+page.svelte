<script lang="ts">
	import StatusBadge from '#lib/components/StatusBadge.svelte';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
</script>

<svelte:head>
	<title>Overview — cipta it desk</title>
</svelte:head>

<section class="mx-auto max-w-5xl space-y-6">
	<div class="rounded-3xl border border-zinc-200 bg-white p-5 sm:p-6">
		<div class="flex flex-wrap items-center justify-between gap-3">
			<div>
				<p class="text-xs font-medium tracking-wide text-zinc-500 uppercase">Operations Desk</p>
				<h1 class="mt-1 text-xl font-bold tracking-tight text-zinc-950 sm:text-2xl">
					Welcome back, {data.user.fullName}
				</h1>
			</div>
			<StatusBadge value={data.user.role} tone="info" />
		</div>
		<p class="mt-3 text-sm text-zinc-600">
			Signed in as <span class="font-mono text-xs text-zinc-800">@{data.user.username}</span> on
			branch <span class="font-mono text-xs text-zinc-800">#{data.user.branchId}</span>. Dashboard
			metrics and queues will be added in Frontend Milestone 2.
		</p>
	</div>
</section>
