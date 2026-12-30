<script lang="ts">
	import type { HTMLInputAttributes } from 'svelte/elements';
	import type { IconName } from '#lib/types/ui.ts';
	import Icon from './Icon.svelte';

	interface Props {
		id: string;
		name: string;
		label: string;
		value: string;
		type?: 'text' | 'password' | 'email' | 'search' | 'date';
		placeholder?: string;
		error?: string;
		validated?: boolean;
		variant?: 'light' | 'dark';
		icon?: IconName;
		hint?: string;
		srOnlyLabel?: boolean;
		autocomplete?: HTMLInputAttributes['autocomplete'];
		enterkeyhint?: HTMLInputAttributes['enterkeyhint'];
		inputmode?: HTMLInputAttributes['inputmode'];
		autocorrect?: HTMLInputAttributes['autocorrect'];
		autocapitalize?: HTMLInputAttributes['autocapitalize'];
		spellcheck?: boolean;
		disabled?: boolean;
		onInputClear?: () => void;
	}

	let {
		id,
		name,
		label,
		value = $bindable(),
		type = 'text',
		placeholder = '',
		error = undefined,
		validated = false,
		variant = 'light',
		icon = undefined,
		hint = undefined,
		srOnlyLabel = false,
		autocomplete = undefined,
		enterkeyhint = undefined,
		inputmode = undefined,
		autocorrect = undefined,
		autocapitalize = undefined,
		spellcheck = undefined,
		disabled = false,
		onInputClear = undefined
	}: Props = $props();

	let showPassword = $state(false);

	let effectiveType = $derived(type === 'password' && showPassword ? 'text' : type);
	let isInvalid = $derived(Boolean(error));
	let isValid = $derived(validated && !error);
	let errorId = $derived(`${id}-error`);
	let hintId = $derived(`${id}-hint`);

	let describedBy = $derived.by(() => {
		const ids: string[] = [];
		if (hint) ids.push(hintId);
		if (isInvalid) ids.push(errorId);
		return ids.length > 0 ? ids.join(' ') : undefined;
	});

	let inputClasses = $derived.by(() => {
		const base =
			'w-full min-h-12 text-base sm:text-sm transition-colors focus:outline-none disabled:opacity-50';
		const padding = [
			icon ? 'ps-11' : variant === 'dark' ? 'ps-5' : 'ps-3.5',
			type === 'password' ? 'pe-12' : variant === 'dark' ? 'pe-5' : 'pe-3.5'
		].join(' ');

		if (variant === 'dark') {
			const stateRing = isInvalid
				? 'is-invalid border-red-500/80 focus:border-red-400 focus:ring-2 focus:ring-red-500/25'
				: isValid
					? 'is-valid border-emerald-500/70 focus:border-emerald-400 focus:ring-2 focus:ring-emerald-500/25'
					: 'border-white/12 focus:border-white/40 focus:ring-2 focus:ring-white/15';
			return `${base} ${padding} rounded-full border bg-zinc-900/90 text-zinc-100 placeholder:text-zinc-500 ${stateRing}`;
		}

		const stateRing = isInvalid
			? 'is-invalid border-red-500 bg-red-50/40 focus:border-red-600 focus:ring-2 focus:ring-red-500/20'
			: isValid
				? 'is-valid border-emerald-500 bg-emerald-50/30 focus:border-emerald-600 focus:ring-2 focus:ring-emerald-500/20'
				: 'border-zinc-300 bg-white focus:border-zinc-900 focus:ring-2 focus:ring-zinc-900/10';
		return `${base} ${padding} rounded-xl border text-zinc-900 placeholder:text-zinc-400 ${stateRing}`;
	});
</script>

<div class="flex flex-col gap-1.5">
	<label
		for={id}
		class={srOnlyLabel
			? 'visually-hidden'
			: variant === 'dark'
				? 'ps-2 text-xs font-medium text-zinc-300'
				: 'text-sm font-medium text-zinc-700'}
	>
		{label}
	</label>

	<div class="relative flex items-center">
		{#if icon}
			<span
				class="pointer-events-none absolute start-4 flex items-center {variant === 'dark'
					? isInvalid
						? 'text-red-400'
						: 'text-zinc-500'
					: isInvalid
						? 'text-red-500'
						: 'text-zinc-400'}"
			>
				<Icon name={icon} class="size-4.5" />
			</span>
		{/if}

		<input
			{id}
			{name}
			type={effectiveType}
			bind:value
			{placeholder}
			{autocomplete}
			{enterkeyhint}
			{inputmode}
			{autocorrect}
			{autocapitalize}
			{spellcheck}
			{disabled}
			aria-invalid={isInvalid ? 'true' : 'false'}
			aria-describedby={describedBy}
			oninput={() => onInputClear?.()}
			class={inputClasses}
		/>

		{#if type === 'password'}
			<button
				type="button"
				onclick={() => (showPassword = !showPassword)}
				aria-pressed={showPassword}
				aria-label={showPassword ? 'Hide password' : 'Show password'}
				class="absolute end-2 flex size-9 items-center justify-center rounded-full transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 {variant ===
				'dark'
					? 'text-zinc-400 hover:text-zinc-200 focus-visible:outline-white'
					: 'text-zinc-500 hover:text-zinc-800 focus-visible:outline-zinc-900'}"
			>
				<Icon name={showPassword ? 'eye-off' : 'eye'} class="size-4.5" />
			</button>
		{/if}
	</div>

	{#if hint && !isInvalid}
		<p
			id={hintId}
			class={variant === 'dark' ? 'ps-3 text-xs text-zinc-400' : 'text-xs text-zinc-500'}
		>
			{hint}
		</p>
	{/if}

	{#if isInvalid}
		<p
			id={errorId}
			role="alert"
			class="flex items-center gap-1.5 {variant === 'dark'
				? 'ps-3 text-xs text-red-400'
				: 'text-xs text-red-600'}"
		>
			<Icon name="alert-circle" class="size-3.5 shrink-0" />
			<span>{error}</span>
		</p>
	{/if}
</div>
