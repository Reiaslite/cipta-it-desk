<script lang="ts">
	import type { PaginationMeta } from '#lib/types/api.ts';
	import Icon from './Icon.svelte';

	interface Props {
		meta: PaginationMeta;
		onPageChange: (page: number) => void;
	}

	let { meta, onPageChange }: Props = $props();
</script>

{#if meta.totalPages > 1 || meta.total > 0}
	<nav
		aria-label="Pagination"
		class="flex items-center justify-between gap-3 border-t border-zinc-200 pt-4 text-sm text-zinc-600"
	>
		<p class="text-xs sm:text-sm">
			Page <span class="font-semibold text-zinc-900">{meta.page}</span> of
			<span class="font-semibold text-zinc-900">{meta.totalPages}</span>
			<span class="hidden sm:inline"> ({meta.total} total)</span>
		</p>

		<div class="flex items-center gap-2">
			<button
				type="button"
				disabled={!meta.hasPrev}
				onclick={() => onPageChange(meta.page - 1)}
				class="inline-flex min-h-11 items-center gap-1 rounded-xl border border-zinc-300 bg-white px-3.5 text-sm font-medium text-zinc-800 transition-colors hover:bg-zinc-50 disabled:cursor-not-allowed disabled:opacity-40"
			>
				<Icon name="chevron-left" class="size-4" />
				<span>Prev</span>
			</button>

			<button
				type="button"
				disabled={!meta.hasNext}
				onclick={() => onPageChange(meta.page + 1)}
				class="inline-flex min-h-11 items-center gap-1 rounded-xl border border-zinc-300 bg-white px-3.5 text-sm font-medium text-zinc-800 transition-colors hover:bg-zinc-50 disabled:cursor-not-allowed disabled:opacity-40"
			>
				<span>Next</span>
				<Icon name="chevron-right" class="size-4" />
			</button>
		</div>
	</nav>
{/if}
