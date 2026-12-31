<script lang="ts">
	import type { Snippet } from 'svelte';
	import type { IconName } from '#lib/types/ui.ts';
	import Icon from './Icon.svelte';

	interface Props {
		title: string;
		description?: string;
		icon?: IconName;
		class?: string;
		action?: Snippet;
	}

	let {
		title,
		description = undefined,
		icon = 'package',
		class: className = '',
		action = undefined
	}: Props = $props();
</script>

<div
	class="flex flex-col items-center justify-center rounded-3xl border border-dashed border-zinc-300 bg-white px-6 py-12 text-center {className}"
>
	<div class="mb-3 flex size-12 items-center justify-center rounded-2xl bg-zinc-100 text-zinc-600">
		<Icon name={icon} class="size-6" />
	</div>
	<h2 class="text-base font-semibold text-zinc-900">{title}</h2>
	{#if description}
		<p class="mt-1 max-w-sm text-sm text-zinc-500">{description}</p>
	{/if}
	{#if action}
		<div class="mt-5">
			{@render action()}
		</div>
	{/if}
</div>
