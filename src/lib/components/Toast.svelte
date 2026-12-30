<script lang="ts">
	import Icon from './Icon.svelte';

	interface Props {
		message: string | null;
		tone?: 'success' | 'error' | 'info';
		onDismiss?: () => void;
	}

	let { message, tone = 'info', onDismiss = undefined }: Props = $props();

	let styles = $derived(
		tone === 'success'
			? 'border-emerald-200 bg-emerald-50 text-emerald-900'
			: tone === 'error'
				? 'border-red-200 bg-red-50 text-red-900'
				: 'border-zinc-200 bg-white text-zinc-900'
	);
</script>

{#if message}
	<div
		role="status"
		aria-live="polite"
		class="flex items-center justify-between gap-3 rounded-2xl border px-4 py-3 text-sm shadow-sm {styles}"
	>
		<div class="flex items-center gap-2.5">
			<Icon name={tone === 'error' ? 'alert-circle' : 'check-circle'} class="size-4.5 shrink-0" />
			<span>{message}</span>
		</div>

		{#if onDismiss}
			<button
				type="button"
				onclick={onDismiss}
				aria-label="Dismiss notification"
				class="flex size-8 shrink-0 items-center justify-center rounded-full hover:bg-black/5"
			>
				<Icon name="x" class="size-4" />
			</button>
		{/if}
	</div>
{/if}
