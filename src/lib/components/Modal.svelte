<script lang="ts">
	import type { Snippet } from 'svelte';
	import Icon from './Icon.svelte';

	interface Props {
		open: boolean;
		title: string;
		id?: string;
		closeOnBackdrop?: boolean;
		onClose?: () => void;
		children: Snippet;
	}

	let {
		open = $bindable(),
		title,
		id = 'app-modal',
		closeOnBackdrop = true,
		onClose = undefined,
		children
	}: Props = $props();

	let dialogEl: HTMLDialogElement | undefined = $state();
	let pressedOutside = false;

	let titleId = $derived(`${id}-title`);

	function isOutsideDialog(event: PointerEvent, el: HTMLDialogElement): boolean {
		const r = el.getBoundingClientRect();
		return (
			event.clientX < r.left ||
			event.clientX > r.right ||
			event.clientY < r.top ||
			event.clientY > r.bottom
		);
	}

	$effect(() => {
		const el = dialogEl;
		if (!el) return;

		el.setAttribute('closedby', closeOnBackdrop ? 'any' : 'closerequest');

		if (open && !el.open) {
			el.showModal();
		} else if (!open && el.open) {
			el.close();
		}
	});

	function handleClose() {
		if (dialogEl) {
			dialogEl.returnValue = '';
		}
		open = false;
		onClose?.();
	}

	function handlePointerDown(event: PointerEvent) {
		if (!closeOnBackdrop || !dialogEl || 'closedBy' in HTMLDialogElement.prototype) return;
		pressedOutside = isOutsideDialog(event, dialogEl);
	}

	function handlePointerUp(event: PointerEvent) {
		if (!closeOnBackdrop || !dialogEl || 'closedBy' in HTMLDialogElement.prototype) return;
		if (pressedOutside && isOutsideDialog(event, dialogEl)) {
			dialogEl.close();
		}
		pressedOutside = false;
	}
</script>

<dialog
	bind:this={dialogEl}
	{id}
	aria-labelledby={titleId}
	onclose={handleClose}
	onpointerdown={handlePointerDown}
	onpointerup={handlePointerUp}
	class="fixed inset-x-0 top-auto bottom-0 m-0 max-h-[90dvh] w-full max-w-none rounded-t-3xl border border-zinc-200 bg-white p-0 text-zinc-900 shadow-2xl sm:inset-0 sm:m-auto sm:max-h-[85dvh] sm:max-w-lg sm:rounded-3xl"
>
	<div class="flex items-center justify-between border-b border-zinc-200 px-5 py-4">
		<h1 id={titleId} class="text-base font-semibold text-zinc-900">
			{title}
		</h1>
		<button
			type="button"
			onclick={() => dialogEl?.close()}
			aria-label="Close modal"
			class="flex size-10 items-center justify-center rounded-full text-zinc-500 transition-colors hover:bg-zinc-100 hover:text-zinc-900 focus-visible:outline-2 focus-visible:outline-zinc-900"
		>
			<Icon name="x" class="size-5" />
		</button>
	</div>

	<div class="overflow-y-auto px-5 py-4">
		{@render children()}
	</div>
</dialog>
