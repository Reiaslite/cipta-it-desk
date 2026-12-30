<script lang="ts">
	import { goto } from '$app/navigation';
	import { resolve } from '$app/paths';
	import { page } from '$app/state';
	import { apiFetch } from '#lib/api/client.ts';
	import Icon from '#lib/components/Icon.svelte';
	import Modal from '#lib/components/Modal.svelte';
	import { getNavForRole } from '#lib/config/navigation.ts';
	import type { LayoutProps } from './$types';

	let { data, children }: LayoutProps = $props();

	let moreOpen = $state(false);
	let loggingOut = $state(false);

	let navItems = $derived(
		getNavForRole(data.user.role).map((item) => ({
			...item,
			active: isActiveRoute(item.href)
		}))
	);
	let mobilePrimaryItems = $derived(navItems.filter((item) => item.primaryMobile).slice(0, 4));
	let mobileSecondaryItems = $derived(
		navItems.filter((item) => !mobilePrimaryItems.some((p) => p.href === item.href))
	);

	function isActiveRoute(href: string): boolean {
		const path = page.url.pathname;
		return href === '/' ? path === '/' : path.startsWith(href);
	}

	async function handleLogout() {
		if (loggingOut) return;
		loggingOut = true;
		await apiFetch('/api/auth/logout', {
			method: 'POST',
			redirectOnUnauthorized: false
		});
		moreOpen = false;
		loggingOut = false;
		await goto(resolve('/login'), { invalidateAll: true });
	}
</script>

<div class="min-h-dvh bg-stone-50 text-zinc-900 md:flex">
	<!-- Desktop Sidebar -->
	<aside
		class="hidden md:sticky md:top-0 md:flex md:h-dvh md:w-64 md:shrink-0 md:flex-col md:border-e md:border-zinc-200 md:bg-white"
	>
		<div class="flex h-16 items-center border-b border-zinc-200 px-5">
			<a href={resolve('/(app)')} class="text-lg font-bold tracking-tight text-zinc-400">
				cipta <span class="text-zinc-950">it desk</span>
			</a>
		</div>

		<nav aria-label="Primary" class="flex-1 space-y-1 overflow-y-auto p-3">
			{#each navItems as item (item.href)}
				<a
					href={item.href === '/' ? resolve('/(app)') : resolve(item.href.slice(1) as 'login')}
					aria-current={item.active ? 'page' : undefined}
					class="flex min-h-11 items-center gap-3 rounded-xl px-3.5 text-sm font-medium transition-colors {item.active
						? 'bg-zinc-950 text-white'
						: 'text-zinc-600 hover:bg-zinc-100 hover:text-zinc-950'}"
				>
					<Icon name={item.icon} class="size-4.5 shrink-0" />
					<span>{item.label}</span>
				</a>
			{/each}
		</nav>

		<div class="border-t border-zinc-200 p-4">
			<div class="mb-3 rounded-2xl bg-stone-100 px-3.5 py-2.5">
				<p class="truncate text-sm font-semibold text-zinc-900">{data.user.fullName}</p>
				<p class="truncate text-xs text-zinc-500">
					@{data.user.username} ·
					<span class="capitalize">{data.user.role.replaceAll('_', ' ')}</span>
				</p>
			</div>
			<button
				type="button"
				onclick={handleLogout}
				disabled={loggingOut}
				class="flex min-h-11 w-full items-center justify-center gap-2 rounded-xl border border-zinc-300 bg-white px-3 text-sm font-medium text-zinc-700 transition-colors hover:bg-zinc-50 hover:text-zinc-950 disabled:opacity-60"
			>
				<Icon name="log-out" class="size-4" />
				<span>{loggingOut ? 'Signing out...' : 'Sign out'}</span>
			</button>
		</div>
	</aside>

	<!-- Main Content Area -->
	<div class="flex min-w-0 flex-1 flex-col">
		<!-- Mobile Topbar -->
		<header
			class="sticky top-0 z-20 flex h-14 items-center justify-between border-b border-zinc-200 bg-white/95 px-4 backdrop-blur md:hidden"
		>
			<a href={resolve('/(app)')} class="text-base font-bold tracking-tight text-zinc-400">
				cipta <span class="text-zinc-950">it desk</span>
			</a>
			<div class="flex items-center gap-2">
				<span
					class="max-w-36 truncate rounded-full bg-stone-100 px-2.5 py-1 text-xs font-medium text-zinc-700"
				>
					{data.user.fullName}
				</span>
			</div>
		</header>

		<main class="flex-1 px-4 pt-4 pb-24 sm:px-6 md:px-8 md:py-6">
			{@render children()}
		</main>
	</div>

	<!-- Mobile Bottom Navigation -->
	<nav
		aria-label="Mobile navigation"
		class="fixed inset-x-0 bottom-0 z-20 flex border-t border-zinc-200 bg-white/95 backdrop-blur md:hidden"
	>
		{#each mobilePrimaryItems as item (item.href)}
			<a
				href={item.href === '/' ? resolve('/(app)') : resolve(item.href.slice(1) as 'login')}
				aria-current={item.active ? 'page' : undefined}
				class="flex min-h-14 flex-1 flex-col items-center justify-center gap-0.5 px-1 text-[11px] font-medium transition-colors {item.active
					? 'text-zinc-950'
					: 'text-zinc-500 hover:text-zinc-900'}"
			>
				<Icon name={item.icon} class="size-5" />
				<span class="truncate">{item.label}</span>
			</a>
		{/each}

		<button
			type="button"
			onclick={() => (moreOpen = true)}
			aria-haspopup="dialog"
			class="flex min-h-14 flex-1 flex-col items-center justify-center gap-0.5 px-1 text-[11px] font-medium text-zinc-500 hover:text-zinc-900"
		>
			<Icon name="menu" class="size-5" />
			<span>More</span>
		</button>
	</nav>

	<!-- Mobile More Drawer (native <dialog> bottom sheet) -->
	<Modal id="mobile-more-modal" title="Menu" bind:open={moreOpen}>
		<div class="space-y-4">
			<div class="rounded-2xl bg-stone-100 px-4 py-3">
				<p class="text-sm font-semibold text-zinc-900">{data.user.fullName}</p>
				<p class="text-xs text-zinc-500">
					@{data.user.username} · Branch #{data.user.branchId} ·
					<span class="capitalize">{data.user.role.replaceAll('_', ' ')}</span>
				</p>
			</div>

			{#if mobileSecondaryItems.length > 0}
				<div class="space-y-1">
					{#each mobileSecondaryItems as item (item.href)}
						<a
							href={item.href === '/' ? resolve('/(app)') : resolve(item.href.slice(1) as 'login')}
							aria-current={item.active ? 'page' : undefined}
							onclick={() => (moreOpen = false)}
							class="flex min-h-11 items-center gap-3 rounded-xl px-3.5 text-sm font-medium {item.active
								? 'bg-zinc-950 text-white'
								: 'text-zinc-700 hover:bg-zinc-100'}"
						>
							<Icon name={item.icon} class="size-4.5" />
							<span>{item.label}</span>
						</a>
					{/each}
				</div>
			{/if}

			<button
				type="button"
				onclick={handleLogout}
				disabled={loggingOut}
				class="flex min-h-11 w-full items-center justify-center gap-2 rounded-xl border border-red-200 bg-red-50 px-4 text-sm font-medium text-red-700 hover:bg-red-100 disabled:opacity-60"
			>
				<Icon name="log-out" class="size-4" />
				<span>{loggingOut ? 'Signing out...' : 'Sign out'}</span>
			</button>
		</div>
	</Modal>
</div>
