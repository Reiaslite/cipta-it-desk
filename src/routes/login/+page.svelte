<script lang="ts">
	import { goto } from '$app/navigation';
	import { resolve } from '$app/paths';
	import { apiFetch, type FieldErrors } from '#lib/api/client.ts';
	import FormField from '#lib/components/FormField.svelte';
	import Icon from '#lib/components/Icon.svelte';
	import type { SessionUser } from '#lib/types/models.ts';

	let username = $state('');
	let password = $state('');
	let submitting = $state(false);
	let submitted = $state(false);
	let formError = $state<string | null>(null);
	let fieldErrors = $state<FieldErrors>({});

	function clearFieldError(field: string) {
		if (fieldErrors[field]) {
			const next = { ...fieldErrors };
			delete next[field];
			fieldErrors = next;
		}
		if (formError) formError = null;
	}

	async function handleSubmit(event: SubmitEvent) {
		event.preventDefault();
		if (submitting) return;

		submitting = true;
		formError = null;
		fieldErrors = {};

		const result = await apiFetch<SessionUser>('/api/auth/login', {
			method: 'POST',
			body: { username, password },
			redirectOnUnauthorized: false
		});

		submitted = true;
		submitting = false;

		if (result.ok) {
			await goto(resolve('/(app)'), { invalidateAll: true });
			return;
		}

		fieldErrors = result.fieldErrors;
		if (Object.keys(result.fieldErrors).length === 0) {
			formError = result.message;
		}

		const firstInvalidField =
			result.details[0]?.field ?? (!username.trim() ? 'username' : 'password');
		const target = document.getElementById(firstInvalidField);
		target?.focus();
	}
</script>

<svelte:head>
	<title>Sign in — cipta it desk</title>
</svelte:head>

<div
	class="auth-dot-grid flex min-h-dvh flex-col justify-between md:items-center md:justify-center md:p-6"
>
	<div
		class="flex w-full flex-1 flex-col justify-between md:max-w-md md:flex-none md:overflow-hidden md:rounded-4xl md:shadow-2xl"
	>
		<!-- Upper light dotted canvas with brand wordmark (logo slot reserved for later) -->
		<header
			class="flex min-h-[26dvh] flex-1 flex-col items-center justify-center px-6 py-8 md:min-h-44 md:flex-none"
		>
			<p class="text-4xl font-bold tracking-tight text-zinc-400">
				cipta <span class="text-zinc-950">it desk</span>
			</p>
		</header>

		<!-- Lower dark rounded-top sheet -->
		<main class="rounded-t-[2rem] bg-zinc-950 px-6 pt-8 pb-9 text-white sm:px-8">
			<div class="mb-6">
				<h1 class="text-3xl leading-tight font-light tracking-tight text-zinc-400">
					Welcome <span class="font-semibold text-white">back,</span>
					<br />
					<span class="text-zinc-300">operator</span>
				</h1>
				<p class="mt-2 text-sm text-zinc-400">Sign in to manage assets, tickets, and stock.</p>
			</div>

			{#if formError}
				<div
					role="alert"
					class="mb-4 flex items-center gap-2 rounded-2xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-300"
				>
					<Icon name="alert-circle" class="size-4.5 shrink-0" />
					<span>{formError}</span>
				</div>
			{/if}

			<form novalidate onsubmit={handleSubmit} class="flex flex-col gap-4">
				<FormField
					id="username"
					name="username"
					label="Username"
					srOnlyLabel
					variant="dark"
					icon="user"
					placeholder="Username"
					bind:value={username}
					error={fieldErrors.username}
					validated={submitted && !formError}
					autocomplete="username"
					autocorrect="off"
					autocapitalize="none"
					spellcheck={false}
					enterkeyhint="next"
					disabled={submitting}
					onInputClear={() => clearFieldError('username')}
				/>

				<FormField
					id="password"
					name="password"
					label="Password"
					srOnlyLabel
					variant="dark"
					type="password"
					icon="lock"
					placeholder="Password"
					bind:value={password}
					error={fieldErrors.password}
					validated={submitted && !formError}
					autocomplete="current-password"
					enterkeyhint="done"
					disabled={submitting}
					onInputClear={() => clearFieldError('password')}
				/>

				<p class="text-end text-xs text-zinc-500">Forgot password? Contact your branch admin.</p>

				<button
					type="submit"
					disabled={submitting}
					class="mt-2 flex min-h-12 w-full items-center justify-center rounded-full bg-white px-6 text-sm font-semibold text-zinc-950 transition hover:bg-zinc-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white disabled:cursor-not-allowed disabled:opacity-60"
				>
					{submitting ? 'Signing in...' : 'Sign in'}
				</button>
			</form>
		</main>
	</div>
</div>
