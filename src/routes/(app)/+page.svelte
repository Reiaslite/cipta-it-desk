<script lang="ts">
	import { goto, invalidateAll } from '$app/navigation';
	import { resolve } from '$app/paths';
	import EmptyState from '#lib/components/EmptyState.svelte';
	import Icon from '#lib/components/Icon.svelte';
	import StatusBadge from '#lib/components/StatusBadge.svelte';
	import type { AssetStatus, BranchDto } from '#lib/types/models.ts';
	import {
		formatBytes,
		formatDateTime,
		formatQuantity,
		formatRelativeTime
	} from '#lib/utils/format.ts';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();

	let ticketTab = $state<'opened' | 'urgent'>('opened');
	let refreshing = $state(false);

	const ASSET_STATUS_META: readonly {
		status: AssetStatus;
		label: string;
		barClass: string;
		dotClass: string;
	}[] = [
		{
			status: 'active',
			label: 'Active',
			barClass: 'bg-emerald-500',
			dotClass: 'bg-emerald-500'
		},
		{
			status: 'in_repair',
			label: 'In Repair',
			barClass: 'bg-amber-500',
			dotClass: 'bg-amber-500'
		},
		{
			status: 'spare',
			label: 'Spare',
			barClass: 'bg-sky-500',
			dotClass: 'bg-sky-500'
		},
		{
			status: 'retired',
			label: 'Retired',
			barClass: 'bg-zinc-300',
			dotClass: 'bg-zinc-400'
		}
	];

	let branchLookup = $derived(
		Object.fromEntries(data.branches.items.map((branch) => [branch.branchId, branch])) as Record<
			number,
			BranchDto
		>
	);

	let activeScopeLabel = $derived.by(() => {
		if (data.canFilterBranch) {
			if (data.selectedBranchId === null) {
				return 'All Branches';
			}
			const selected = branchLookup[data.selectedBranchId];
			return selected ? `${selected.code} · ${selected.name}` : `Branch #${data.selectedBranchId}`;
		}
		const own = branchLookup[data.user.branchId];
		return own ? `${own.code} · ${own.name}` : `Branch #${data.user.branchId}`;
	});

	let assetStatusCards = $derived(
		ASSET_STATUS_META.map((item) => {
			const count = data.assetSummary.counts[item.status];
			return {
				...item,
				count,
				percent: percentOfFleet(count, data.assetSummary.total)
			};
		})
	);

	let activeTicketSection = $derived(
		ticketTab === 'opened' ? data.openedTickets : data.urgentTickets
	);

	let assetsHref = resolve('/(app)/[...section=planned]', { section: 'assets' });
	let ticketsHref = resolve('/(app)/[...section=planned]', { section: 'tickets' });
	let inventoryHref = resolve('/(app)/[...section=planned]', { section: 'inventory' });

	function formatBranchCode(branchId: number): string {
		return branchLookup[branchId]?.code ?? `#${branchId}`;
	}

	function percentOfFleet(count: number, total: number): number {
		if (total <= 0) return 0;
		return Math.round((count / total) * 100);
	}

	async function handleBranchChange(event: Event) {
		const select = event.currentTarget as HTMLSelectElement;
		const value = select.value;
		if (value) {
			await goto(resolve(`/(app)?branchId=${encodeURIComponent(value)}`));
			return;
		}
		await goto(resolve('/(app)'));
	}

	async function handleRefresh() {
		if (refreshing) return;
		refreshing = true;
		try {
			await invalidateAll();
		} finally {
			refreshing = false;
		}
	}
</script>

<svelte:head>
	<title>Overview — cipta it desk</title>
</svelte:head>

<section class="mx-auto max-w-6xl space-y-5 sm:space-y-6">
	<!-- Operations Header -->
	<header class="rounded-2xl border border-zinc-200 bg-white p-4 sm:p-6">
		<div class="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
			<div class="min-w-0">
				<div class="flex flex-wrap items-center gap-2">
					<p class="text-xs font-semibold tracking-wider text-zinc-500 uppercase">
						Operations Desk
					</p>
					<span
						class="inline-flex items-center rounded-md bg-stone-100 px-2 py-0.5 font-mono text-[11px] font-medium text-zinc-700"
					>
						{activeScopeLabel}
					</span>
					<StatusBadge value={data.user.role} tone="info" />
				</div>
				<h1 class="mt-1.5 text-xl font-bold tracking-tight text-balance text-zinc-950 sm:text-2xl">
					Operations Overview
				</h1>
				<p class="mt-1 text-sm text-pretty text-zinc-600">
					Welcome back, <span class="font-medium text-zinc-900">{data.user.fullName}</span>. Live
					summary of fleet status, service tickets, and stock alerts.
				</p>
			</div>

			<div class="flex flex-wrap items-center gap-2.5">
				{#if data.canFilterBranch && data.branches.items.length > 0}
					<div class="min-w-44 flex-1 sm:flex-none">
						<label for="dashboard-branch-filter" class="visually-hidden">
							Filter dashboard by branch
						</label>
						<select
							id="dashboard-branch-filter"
							value={data.selectedBranchId !== null ? String(data.selectedBranchId) : ''}
							onchange={handleBranchChange}
							class="min-h-11 w-full rounded-md border-zinc-300 bg-white pe-9 text-base text-zinc-900 focus:border-zinc-950 focus:ring-zinc-950 sm:text-sm"
						>
							<option value="">All branches</option>
							{#each data.branches.items as branch (branch.branchId)}
								<option value={String(branch.branchId)}>
									{branch.code} — {branch.name}
								</option>
							{/each}
						</select>
					</div>
				{/if}

				<button
					type="button"
					onclick={handleRefresh}
					disabled={refreshing}
					class="inline-flex min-h-11 items-center justify-center gap-2 rounded-md border border-zinc-300 bg-white px-3.5 text-sm font-medium text-zinc-700 transition-colors hover:bg-zinc-50 hover:text-zinc-950 focus-visible:outline-2 focus-visible:outline-zinc-950 disabled:opacity-60"
				>
					<Icon name="refresh" class="size-4 {refreshing ? 'motion-safe:animate-spin' : ''}" />
					<span>{refreshing ? 'Refreshing...' : 'Refresh'}</span>
				</button>
			</div>
		</div>
	</header>

	<!-- Top KPI Summary Cards -->
	<div class="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
		<a
			href={assetsHref}
			class="group flex min-w-0 flex-col justify-between rounded-2xl border border-zinc-200 bg-white p-4 transition hover:border-zinc-300 focus-visible:outline-2 focus-visible:outline-zinc-950 sm:p-5"
		>
			<div class="flex items-center justify-between gap-2">
				<span class="text-xs font-medium tracking-wide text-zinc-500 uppercase">Total Assets</span>
				<span
					class="flex size-8 items-center justify-center rounded-md bg-stone-100 text-zinc-700 group-hover:bg-zinc-950 group-hover:text-white"
				>
					<Icon name="laptop" class="size-4" />
				</span>
			</div>
			<div class="mt-3">
				<p class="text-2xl font-bold tracking-tight text-zinc-950 tabular-nums sm:text-3xl">
					{data.assetSummary.total}
				</p>
				<p class="mt-1 text-xs text-zinc-500">
					<span class="font-medium text-emerald-700 tabular-nums">
						{data.assetSummary.counts.active}
					</span> active
				</p>
			</div>
		</a>

		<a
			href={assetsHref}
			class="group flex min-w-0 flex-col justify-between rounded-2xl border p-4 transition focus-visible:outline-2 focus-visible:outline-zinc-950 sm:p-5 {data
				.assetSummary.counts.in_repair > 0
				? 'border-amber-200 bg-amber-50/40 hover:border-amber-300'
				: 'border-zinc-200 bg-white hover:border-zinc-300'}"
		>
			<div class="flex items-center justify-between gap-2">
				<span class="text-xs font-medium tracking-wide text-zinc-500 uppercase">In Repair</span>
				<span
					class="flex size-8 items-center justify-center rounded-md {data.assetSummary.counts
						.in_repair > 0
						? 'bg-amber-100 text-amber-800'
						: 'bg-stone-100 text-zinc-700 group-hover:bg-zinc-950 group-hover:text-white'}"
				>
					<Icon name="wrench" class="size-4" />
				</span>
			</div>
			<div class="mt-3">
				<p class="text-2xl font-bold tracking-tight text-zinc-950 tabular-nums sm:text-3xl">
					{data.assetSummary.counts.in_repair}
				</p>
				<p class="mt-1 text-xs text-zinc-500">
					<span class="font-medium text-sky-700 tabular-nums">
						{data.assetSummary.counts.spare}
					</span> spare available
				</p>
			</div>
		</a>

		<a
			href={ticketsHref}
			class="group flex min-w-0 flex-col justify-between rounded-2xl border p-4 transition focus-visible:outline-2 focus-visible:outline-zinc-950 sm:p-5 {data
				.urgentTickets.total > 0
				? 'border-red-200 bg-red-50/40 hover:border-red-300'
				: 'border-zinc-200 bg-white hover:border-zinc-300'}"
		>
			<div class="flex items-center justify-between gap-2">
				<span class="text-xs font-medium tracking-wide text-zinc-500 uppercase">
					Opened Tickets
				</span>
				<span
					class="flex size-8 items-center justify-center rounded-md {data.urgentTickets.total > 0
						? 'bg-red-100 text-red-700'
						: 'bg-stone-100 text-zinc-700 group-hover:bg-zinc-950 group-hover:text-white'}"
				>
					<Icon name="ticket" class="size-4" />
				</span>
			</div>
			<div class="mt-3">
				<p class="text-2xl font-bold tracking-tight text-zinc-950 tabular-nums sm:text-3xl">
					{data.openedTickets.total}
				</p>
				<p class="mt-1 text-xs text-zinc-500">
					<span
						class="font-medium tabular-nums {data.urgentTickets.total > 0
							? 'text-red-700'
							: 'text-zinc-700'}"
					>
						{data.urgentTickets.total}
					</span> urgent priority
				</p>
			</div>
		</a>

		{#if data.canViewInventory && data.lowStockAlerts}
			<a
				href={inventoryHref}
				class="group flex min-w-0 flex-col justify-between rounded-2xl border p-4 transition focus-visible:outline-2 focus-visible:outline-zinc-950 sm:p-5 {data
					.lowStockAlerts.total > 0
					? 'border-red-200 bg-red-50/40 hover:border-red-300'
					: 'border-zinc-200 bg-white hover:border-zinc-300'}"
			>
				<div class="flex items-center justify-between gap-2">
					<span class="text-xs font-medium tracking-wide text-zinc-500 uppercase">Low Stock</span>
					<span
						class="flex size-8 items-center justify-center rounded-md {data.lowStockAlerts.total > 0
							? 'bg-red-100 text-red-700'
							: 'bg-emerald-100 text-emerald-700'}"
					>
						<Icon name="package" class="size-4" />
					</span>
				</div>
				<div class="mt-3">
					<p class="text-2xl font-bold tracking-tight text-zinc-950 tabular-nums sm:text-3xl">
						{data.lowStockAlerts.total}
					</p>
					<p class="mt-1 text-xs text-zinc-500">
						{data.lowStockAlerts.total > 0 ? 'At or below reorder' : 'Stock levels healthy'}
					</p>
				</div>
			</a>
		{:else if data.canViewTelemetry && data.telemetryReports}
			<a
				href={assetsHref}
				class="group flex min-w-0 flex-col justify-between rounded-2xl border border-zinc-200 bg-white p-4 transition hover:border-zinc-300 focus-visible:outline-2 focus-visible:outline-zinc-950 sm:p-5"
			>
				<div class="flex items-center justify-between gap-2">
					<span class="text-xs font-medium tracking-wide text-zinc-500 uppercase">
						Telemetry Logs
					</span>
					<span
						class="flex size-8 items-center justify-center rounded-md bg-stone-100 text-zinc-700 group-hover:bg-zinc-950 group-hover:text-white"
					>
						<Icon name="activity" class="size-4" />
					</span>
				</div>
				<div class="mt-3">
					<p class="text-2xl font-bold tracking-tight text-zinc-950 tabular-nums sm:text-3xl">
						{data.telemetryReports.total}
					</p>
					<p class="mt-1 text-xs text-zinc-500">Latest fleet check-ins</p>
				</div>
			</a>
		{:else}
			<a
				href={assetsHref}
				class="group flex min-w-0 flex-col justify-between rounded-2xl border border-zinc-200 bg-white p-4 transition hover:border-zinc-300 focus-visible:outline-2 focus-visible:outline-zinc-950 sm:p-5"
			>
				<div class="flex items-center justify-between gap-2">
					<span class="text-xs font-medium tracking-wide text-zinc-500 uppercase">Spare Pool</span>
					<span
						class="flex size-8 items-center justify-center rounded-md bg-sky-50 text-sky-700 group-hover:bg-zinc-950 group-hover:text-white"
					>
						<Icon name="laptop" class="size-4" />
					</span>
				</div>
				<div class="mt-3">
					<p class="text-2xl font-bold tracking-tight text-zinc-950 tabular-nums sm:text-3xl">
						{data.assetSummary.counts.spare}
					</p>
					<p class="mt-1 text-xs text-zinc-500">Ready for deployment</p>
				</div>
			</a>
		{/if}
	</div>

	<!-- Asset Overview by Status -->
	<section
		aria-labelledby="asset-overview-heading"
		class="rounded-2xl border border-zinc-200 bg-white p-4 sm:p-6"
	>
		<div class="flex flex-wrap items-center justify-between gap-3">
			<div>
				<h2 id="asset-overview-heading" class="text-base font-semibold text-zinc-950 sm:text-lg">
					Asset Overview by Status
				</h2>
				<p class="text-xs text-zinc-500 sm:text-sm">
					Fleet distribution across <span class="font-medium text-zinc-700 tabular-nums">
						{data.assetSummary.total}
					</span> tracked assets
				</p>
			</div>

			<a
				href={assetsHref}
				class="inline-flex min-h-11 items-center gap-1.5 rounded-md border border-zinc-300 bg-white px-3 text-xs font-medium text-zinc-700 transition-colors hover:bg-zinc-50 hover:text-zinc-950 sm:min-h-9"
			>
				<span>View assets</span>
				<Icon name="arrow-right" class="size-3.5" />
			</a>
		</div>

		{#if data.assetSummary.error}
			<div
				role="alert"
				class="mt-4 flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-800"
			>
				<Icon name="alert-circle" class="size-4 shrink-0" />
				<span>Unable to load asset summary: {data.assetSummary.error}</span>
			</div>
		{/if}

		<!-- Fleet Proportion Bar -->
		<div
			class="mt-4 flex h-2.5 w-full overflow-hidden rounded-full bg-zinc-100"
			role="img"
			aria-label="Asset status breakdown: {data.assetSummary.counts.active} active, {data
				.assetSummary.counts.in_repair} in repair, {data.assetSummary.counts.spare} spare, {data
				.assetSummary.counts.retired} retired"
		>
			{#if data.assetSummary.total > 0}
				{#each assetStatusCards as item (item.status)}
					{#if item.count > 0}
						<div
							class="h-full transition-all {item.barClass}"
							style:width="{(item.count / data.assetSummary.total) * 100}%"
						></div>
					{/if}
				{/each}
			{/if}
		</div>

		<div class="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
			{#each assetStatusCards as item (item.status)}
				<div class="min-w-0 rounded-xl border border-zinc-200/80 bg-stone-50/70 p-3.5">
					<div class="flex items-center justify-between gap-2">
						<span class="flex items-center gap-1.5 text-xs font-medium text-zinc-600">
							<span class="size-2 rounded-full {item.dotClass}" aria-hidden="true"></span>
							<span>{item.label}</span>
						</span>
						<span class="font-mono text-[11px] text-zinc-500 tabular-nums">
							{item.percent}%
						</span>
					</div>
					<div class="mt-2 flex items-baseline justify-between gap-2">
						<p class="text-xl font-bold text-zinc-950 tabular-nums sm:text-2xl">{item.count}</p>
						<StatusBadge value={item.status} />
					</div>
				</div>
			{/each}
		</div>
	</section>

	<!-- Action Queues Grid -->
	<div
		class="grid grid-cols-1 gap-5 {data.canViewInventory && data.lowStockAlerts
			? 'lg:grid-cols-2 lg:grid-rows-[auto_1fr_auto] lg:gap-x-6 lg:gap-y-4'
			: ''}"
	>
		<!-- Open / Urgent Tickets Queue -->
		<section
			aria-labelledby="tickets-queue-heading"
			class="flex min-w-0 flex-col gap-4 rounded-2xl border border-zinc-200 bg-white p-4 sm:p-6 {data.canViewInventory &&
			data.lowStockAlerts
				? 'lg:row-span-3 lg:grid lg:grid-rows-subgrid lg:gap-y-4'
				: ''}"
		>
			<div class="flex flex-wrap items-start justify-between gap-3">
				<div class="min-w-0 flex-1">
					<h2 id="tickets-queue-heading" class="text-base font-semibold text-zinc-950 sm:text-lg">
						Tickets Queue
					</h2>
					<p class="text-xs text-zinc-500 sm:text-sm">
						Latest opened requests and urgent priority items
					</p>
				</div>

				<div class="flex shrink-0 items-center gap-1.5 rounded-md bg-stone-100 p-1">
					<button
						type="button"
						aria-pressed={ticketTab === 'opened'}
						onclick={() => (ticketTab = 'opened')}
						class="inline-flex min-h-10 items-center gap-1.5 rounded px-3 text-xs font-medium transition-colors sm:min-h-8 {ticketTab ===
						'opened'
							? 'bg-white text-zinc-950 shadow-xs'
							: 'text-zinc-600 hover:text-zinc-950'}"
					>
						<span>Opened</span>
						<span
							class="rounded bg-stone-100 px-1.5 py-0.5 font-mono text-[11px] text-zinc-700 tabular-nums"
						>
							{data.openedTickets.total}
						</span>
					</button>

					<button
						type="button"
						aria-pressed={ticketTab === 'urgent'}
						onclick={() => (ticketTab = 'urgent')}
						class="inline-flex min-h-10 items-center gap-1.5 rounded px-3 text-xs font-medium transition-colors sm:min-h-8 {ticketTab ===
						'urgent'
							? 'bg-white text-zinc-950 shadow-xs'
							: 'text-zinc-600 hover:text-zinc-950'}"
					>
						<span>Urgent</span>
						<span
							class="rounded px-1.5 py-0.5 font-mono text-[11px] tabular-nums {data.urgentTickets
								.total > 0
								? 'bg-red-100 text-red-700'
								: 'bg-stone-100 text-zinc-700'}"
						>
							{data.urgentTickets.total}
						</span>
					</button>
				</div>
			</div>

			<div class="flex min-w-0 flex-col">
				{#if activeTicketSection.error}
					<div
						role="alert"
						class="flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 px-3.5 py-3 text-sm text-red-800"
					>
						<Icon name="alert-circle" class="size-4 shrink-0" />
						<span>Unable to load tickets: {activeTicketSection.error}</span>
					</div>
				{:else if activeTicketSection.items.length === 0}
					<EmptyState
						class="flex-1"
						icon="ticket"
						title={ticketTab === 'opened' ? 'No opened tickets' : 'No urgent tickets'}
						description={ticketTab === 'opened'
							? 'Every reported issue in this scope has already been picked up or resolved.'
							: 'No urgent priority tickets are queued right now.'}
					/>
				{:else}
					<!-- Mobile Cards -->
					<div class="space-y-2.5 md:hidden">
						{#each activeTicketSection.items as ticket (ticket.id)}
							<article
								class="rounded-xl border border-zinc-200 bg-stone-50/60 p-3.5 {ticket.priority ===
								'urgent'
									? 'border-s-4 border-s-red-500'
									: ''}"
							>
								<div class="flex flex-wrap items-center justify-between gap-2">
									<div class="flex flex-wrap items-center gap-1.5">
										<span class="font-mono text-xs font-semibold text-zinc-900">
											#{ticket.id}
										</span>
										<span
											class="rounded bg-white px-1.5 py-0.5 font-mono text-[11px] font-medium text-zinc-700 ring-1 ring-zinc-200"
										>
											{ticket.assetTag}
										</span>
										{#if data.canFilterBranch && data.selectedBranchId === null}
											<span class="font-mono text-[11px] text-zinc-500">
												{formatBranchCode(ticket.branchId)}
											</span>
										{/if}
									</div>
									<div class="flex items-center gap-1.5">
										<StatusBadge value={ticket.priority} />
										<StatusBadge value={ticket.status} />
									</div>
								</div>

								<p class="mt-2 line-clamp-2 text-sm text-zinc-800">{ticket.issue}</p>

								<p class="mt-2 text-xs text-zinc-500">
									Opened
									<time datetime={ticket.createdAt} title={formatDateTime(ticket.createdAt)}>
										{formatRelativeTime(ticket.createdAt, data.loadedAt)}
									</time>
								</p>
							</article>
						{/each}
					</div>

					<!-- Desktop Table -->
					<div role="region" aria-label="Tickets queue" class="hidden overflow-x-auto md:block">
						<table class="min-w-full divide-y divide-zinc-200 text-left text-sm">
							<thead>
								<tr class="text-xs font-medium text-zinc-500 uppercase">
									<th scope="col" class="py-2.5 pe-3 font-medium">Ticket</th>
									<th scope="col" class="px-3 py-2.5 font-medium">Issue</th>
									<th scope="col" class="px-3 py-2.5 font-medium">Priority</th>
									<th scope="col" class="px-3 py-2.5 font-medium">Status</th>
									<th scope="col" class="py-2.5 ps-3 text-right font-medium">Opened</th>
								</tr>
							</thead>
							<tbody class="divide-y divide-zinc-100">
								{#each activeTicketSection.items as ticket (ticket.id)}
									<tr class="align-top transition-colors hover:bg-stone-50/80">
										<td class="py-3 pe-3 whitespace-nowrap">
											<div class="font-mono text-xs font-semibold text-zinc-950">#{ticket.id}</div>
											<div class="mt-0.5 font-mono text-[11px] text-zinc-500">
												{ticket.assetTag}
												{#if data.canFilterBranch && data.selectedBranchId === null}
													· {formatBranchCode(ticket.branchId)}
												{/if}
											</div>
										</td>
										<td class="px-3 py-3">
											<p class="line-clamp-2 max-w-xs text-sm text-zinc-800" title={ticket.issue}>
												{ticket.issue}
											</p>
										</td>
										<td class="px-3 py-3 whitespace-nowrap">
											<StatusBadge value={ticket.priority} />
										</td>
										<td class="px-3 py-3 whitespace-nowrap">
											<StatusBadge value={ticket.status} />
										</td>
										<td class="py-3 ps-3 text-right text-xs whitespace-nowrap text-zinc-500">
											<time datetime={ticket.createdAt} title={formatDateTime(ticket.createdAt)}>
												{formatRelativeTime(ticket.createdAt, data.loadedAt)}
											</time>
										</td>
									</tr>
								{/each}
							</tbody>
						</table>
					</div>
				{/if}
			</div>

			<div class="flex items-center justify-between border-t border-zinc-100 pt-3">
				<span class="text-xs text-zinc-500">
					Showing top {activeTicketSection.items.length} of
					<span class="font-medium text-zinc-700 tabular-nums">{activeTicketSection.total}</span>
				</span>
				<a
					href={ticketsHref}
					class="inline-flex min-h-11 items-center gap-1.5 rounded-md px-2 text-xs font-semibold text-zinc-900 hover:bg-stone-100 sm:min-h-9"
				>
					<span>Manage tickets</span>
					<Icon name="arrow-right" class="size-3.5" />
				</a>
			</div>
		</section>

		<!-- Low-Stock Alerts (Inventory-capable roles only) -->
		{#if data.canViewInventory && data.lowStockAlerts}
			<section
				aria-labelledby="low-stock-heading"
				class="flex min-w-0 flex-col gap-4 rounded-2xl border border-zinc-200 bg-white p-4 sm:p-6 lg:row-span-3 lg:grid lg:grid-rows-subgrid lg:gap-y-4"
			>
				<div class="flex flex-wrap items-start justify-between gap-3">
					<div class="min-w-0">
						<div class="flex items-center gap-2">
							<h2 id="low-stock-heading" class="text-base font-semibold text-zinc-950 sm:text-lg">
								Low-Stock Alerts
							</h2>
							{#if data.lowStockAlerts.total > 0}
								<span
									class="rounded-md bg-red-100 px-2 py-0.5 font-mono text-xs font-semibold text-red-700 tabular-nums"
								>
									{data.lowStockAlerts.total}
								</span>
							{/if}
						</div>
						<p class="text-xs text-zinc-500 sm:text-sm">
							Items at or below configured reorder threshold
						</p>
					</div>
				</div>

				<div class="flex min-w-0 flex-col">
					{#if data.lowStockAlerts.error}
						<div
							role="alert"
							class="flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 px-3.5 py-3 text-sm text-red-800"
						>
							<Icon name="alert-circle" class="size-4 shrink-0" />
							<span>Unable to load stock alerts: {data.lowStockAlerts.error}</span>
						</div>
					{:else if data.lowStockAlerts.items.length === 0}
						<EmptyState
							class="flex-1"
							icon="check-circle"
							title="All stock levels healthy"
							description="No products are currently at or below their reorder point."
						/>
					{:else}
						<!-- Mobile Cards -->
						<div class="space-y-2.5 md:hidden">
							{#each data.lowStockAlerts.items as item (`${item.locationId}-${item.productId}`)}
								<article class="rounded-xl border border-red-200/70 bg-red-50/30 p-3.5">
									<div class="flex items-start justify-between gap-2">
										<div class="min-w-0">
											<p class="truncate text-sm font-semibold text-zinc-950">
												{item.productName}
											</p>
											<p class="mt-0.5 font-mono text-xs text-zinc-500">{item.sku}</p>
										</div>
										<StatusBadge value="low_stock" tone="danger" />
									</div>

									<div class="mt-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
										<span class="text-zinc-600">
											{item.locationName}
											{#if data.canFilterBranch && data.selectedBranchId === null}
												· <span class="font-mono">{formatBranchCode(item.branchId)}</span>
											{/if}
										</span>
										<span class="font-mono font-semibold text-red-700 tabular-nums">
											{formatQuantity(item.balance, item.baseUnit)}
											<span class="font-normal text-zinc-500">
												/ min {formatQuantity(item.reorderAt)}
											</span>
										</span>
									</div>
								</article>
							{/each}
						</div>

						<!-- Desktop Table -->
						<div
							role="region"
							aria-label="Low-stock alerts"
							class="hidden overflow-x-auto md:block"
						>
							<table class="min-w-full divide-y divide-zinc-200 text-left text-sm">
								<thead>
									<tr class="text-xs font-medium text-zinc-500 uppercase">
										<th scope="col" class="py-2.5 pe-3 font-medium">Product</th>
										<th scope="col" class="px-3 py-2.5 font-medium">Location</th>
										<th scope="col" class="px-3 py-2.5 text-right font-medium">Available</th>
										<th scope="col" class="py-2.5 ps-3 text-right font-medium">Reorder At</th>
									</tr>
								</thead>
								<tbody class="divide-y divide-zinc-100">
									{#each data.lowStockAlerts.items as item (`${item.locationId}-${item.productId}`)}
										<tr class="transition-colors hover:bg-stone-50/80">
											<td class="py-3 pe-3">
												<div class="font-medium text-zinc-950">{item.productName}</div>
												<div class="font-mono text-xs text-zinc-500">{item.sku}</div>
											</td>
											<td class="px-3 py-3 text-zinc-700">
												<span>{item.locationName}</span>
												{#if data.canFilterBranch && data.selectedBranchId === null}
													<span class="ms-1 font-mono text-xs text-zinc-500">
														({formatBranchCode(item.branchId)})
													</span>
												{/if}
											</td>
											<td
												class="px-3 py-3 text-right font-mono text-xs font-semibold whitespace-nowrap text-red-700 tabular-nums"
											>
												{formatQuantity(item.balance, item.baseUnit)}
											</td>
											<td
												class="py-3 ps-3 text-right font-mono text-xs whitespace-nowrap text-zinc-600 tabular-nums"
											>
												{formatQuantity(item.reorderAt, item.baseUnit)}
											</td>
										</tr>
									{/each}
								</tbody>
							</table>
						</div>
					{/if}
				</div>

				<div class="flex items-center justify-between border-t border-zinc-100 pt-3">
					<span class="text-xs text-zinc-500">
						Showing top {data.lowStockAlerts.items.length} of
						<span class="font-medium text-zinc-700 tabular-nums">{data.lowStockAlerts.total}</span>
					</span>
					<a
						href={inventoryHref}
						class="inline-flex min-h-11 items-center gap-1.5 rounded-md px-2 text-xs font-semibold text-zinc-900 hover:bg-stone-100 sm:min-h-9"
					>
						<span>Open inventory</span>
						<Icon name="arrow-right" class="size-3.5" />
					</a>
				</div>
			</section>
		{/if}
	</div>

	<!-- Recent Device Telemetry Check-ins (super_admin, admin, operator, auditor) -->
	{#if data.canViewTelemetry && data.telemetryReports}
		<section
			aria-labelledby="telemetry-heading"
			class="flex min-w-0 flex-col rounded-2xl border border-zinc-200 bg-white p-4 sm:p-6"
		>
			<div class="flex flex-wrap items-start justify-between gap-3">
				<div>
					<div class="flex flex-wrap items-center gap-2">
						<h2 id="telemetry-heading" class="text-base font-semibold text-zinc-950 sm:text-lg">
							Recent Device Telemetry Check-ins
						</h2>
						{#if data.selectedBranchId !== null}
							<span
								class="rounded-md bg-stone-100 px-2 py-0.5 text-[11px] font-medium text-zinc-600"
							>
								Fleet-wide feed
							</span>
						{/if}
					</div>
					<p class="text-xs text-zinc-500 sm:text-sm">
						Latest hardware snapshots submitted by enrolled endpoints
					</p>
				</div>

				<a
					href={assetsHref}
					class="inline-flex min-h-11 items-center gap-1.5 rounded-md border border-zinc-300 bg-white px-3 text-xs font-medium text-zinc-700 transition-colors hover:bg-zinc-50 hover:text-zinc-950 sm:min-h-9"
				>
					<span>Asset telemetry</span>
					<Icon name="arrow-right" class="size-3.5" />
				</a>
			</div>

			<div class="mt-4 flex-1">
				{#if data.telemetryReports.error}
					<div
						role="alert"
						class="flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 px-3.5 py-3 text-sm text-red-800"
					>
						<Icon name="alert-circle" class="size-4 shrink-0" />
						<span>Unable to load telemetry reports: {data.telemetryReports.error}</span>
					</div>
				{:else if data.telemetryReports.items.length === 0}
					<EmptyState
						icon="activity"
						title="No device reports yet"
						description="Enrolled machines will appear here once their hardware agent pushes a report."
					/>
				{:else}
					<!-- Mobile Cards -->
					<div class="space-y-2.5 md:hidden">
						{#each data.telemetryReports.items as report (report.reportId)}
							<article class="rounded-xl border border-zinc-200 bg-stone-50/60 p-3.5">
								<div class="flex flex-wrap items-center justify-between gap-2">
									<div class="min-w-0">
										<p class="truncate text-sm font-semibold text-zinc-950">
											{report.hostname || `Asset #${report.assetId}`}
										</p>
										<p class="mt-0.5 font-mono text-xs text-zinc-500">
											Asset #{report.assetId}
										</p>
									</div>
									<StatusBadge value={report.diskHealth ?? 'unknown'} />
								</div>

								<dl class="mt-3 grid grid-cols-2 gap-x-3 gap-y-2 text-xs">
									<div class="min-w-0">
										<dt class="text-zinc-500">OS</dt>
										<dd class="truncate font-medium text-zinc-800">
											{[report.osName, report.osVersion].filter(Boolean).join(' ') || '—'}
										</dd>
									</div>
									<div>
										<dt class="text-zinc-500">RAM / Free Disk</dt>
										<dd class="font-mono font-medium text-zinc-800 tabular-nums">
											{formatBytes(report.totalRamBytes)} · {formatBytes(
												report.systemDriveFreeBytes
											)}
										</dd>
									</div>
								</dl>

								<p class="mt-2.5 text-xs text-zinc-500">
									Checked in
									<time datetime={report.collectedAt} title={formatDateTime(report.collectedAt)}>
										{formatRelativeTime(report.collectedAt, data.loadedAt)}
									</time>
								</p>
							</article>
						{/each}
					</div>

					<!-- Desktop Table -->
					<div
						role="region"
						aria-label="Recent device telemetry check-ins"
						class="hidden overflow-x-auto md:block"
					>
						<table class="min-w-full divide-y divide-zinc-200 text-left text-sm">
							<thead>
								<tr class="text-xs font-medium text-zinc-500 uppercase">
									<th scope="col" class="py-2.5 pe-3 font-medium">Host / Asset</th>
									<th scope="col" class="px-3 py-2.5 font-medium">Operating System</th>
									<th scope="col" class="px-3 py-2.5 font-medium">CPU / RAM</th>
									<th scope="col" class="px-3 py-2.5 text-right font-medium">Free Disk</th>
									<th scope="col" class="px-3 py-2.5 font-medium">Disk Health</th>
									<th scope="col" class="py-2.5 ps-3 text-right font-medium">Collected</th>
								</tr>
							</thead>
							<tbody class="divide-y divide-zinc-100">
								{#each data.telemetryReports.items as report (report.reportId)}
									<tr class="transition-colors hover:bg-stone-50/80">
										<td class="py-3 pe-3 whitespace-nowrap">
											<div class="font-medium text-zinc-950">
												{report.hostname || `Asset #${report.assetId}`}
											</div>
											<div class="font-mono text-xs text-zinc-500">Asset #{report.assetId}</div>
										</td>
										<td class="px-3 py-3 text-zinc-700">
											{[report.osName, report.osVersion].filter(Boolean).join(' ') || '—'}
										</td>
										<td class="px-3 py-3">
											<div class="max-w-xs truncate text-zinc-800" title={report.cpuModel ?? ''}>
												{report.cpuModel ?? '—'}
											</div>
											<div class="font-mono text-xs text-zinc-500 tabular-nums">
												RAM: {formatBytes(report.totalRamBytes)}
											</div>
										</td>
										<td
											class="px-3 py-3 text-right font-mono text-xs whitespace-nowrap text-zinc-800 tabular-nums"
										>
											{formatBytes(report.systemDriveFreeBytes)}
										</td>
										<td class="px-3 py-3 whitespace-nowrap">
											<StatusBadge value={report.diskHealth ?? 'unknown'} />
										</td>
										<td class="py-3 ps-3 text-right text-xs whitespace-nowrap text-zinc-500">
											<time
												datetime={report.collectedAt}
												title={formatDateTime(report.collectedAt)}
											>
												{formatRelativeTime(report.collectedAt, data.loadedAt)}
											</time>
										</td>
									</tr>
								{/each}
							</tbody>
						</table>
					</div>
				{/if}
			</div>
		</section>
	{/if}
</section>
