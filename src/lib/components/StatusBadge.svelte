<script lang="ts">
	interface Props {
		value: string;
		tone?: 'auto' | 'neutral' | 'success' | 'warning' | 'danger' | 'info';
	}

	let { value, tone = 'auto' }: Props = $props();

	const AUTO_TONES: Record<string, string> = {
		active: 'bg-emerald-50 text-emerald-700 ring-emerald-600/20',
		resolved: 'bg-emerald-50 text-emerald-700 ring-emerald-600/20',
		healthy: 'bg-emerald-50 text-emerald-700 ring-emerald-600/20',
		good: 'bg-emerald-50 text-emerald-700 ring-emerald-600/20',
		ok: 'bg-emerald-50 text-emerald-700 ring-emerald-600/20',
		passed: 'bg-emerald-50 text-emerald-700 ring-emerald-600/20',
		true: 'bg-emerald-50 text-emerald-700 ring-emerald-600/20',
		spare: 'bg-sky-50 text-sky-700 ring-sky-600/20',
		opened: 'bg-sky-50 text-sky-700 ring-sky-600/20',
		first_response: 'bg-indigo-50 text-indigo-700 ring-indigo-600/20',
		in_progress: 'bg-amber-50 text-amber-800 ring-amber-600/20',
		in_repair: 'bg-amber-50 text-amber-800 ring-amber-600/20',
		high: 'bg-amber-50 text-amber-800 ring-amber-600/20',
		warning: 'bg-amber-50 text-amber-800 ring-amber-600/20',
		degraded: 'bg-amber-50 text-amber-800 ring-amber-600/20',
		caution: 'bg-amber-50 text-amber-800 ring-amber-600/20',
		reopened: 'bg-orange-50 text-orange-800 ring-orange-600/20',
		urgent: 'bg-red-50 text-red-700 ring-red-600/20',
		critical: 'bg-red-50 text-red-700 ring-red-600/20',
		failing: 'bg-red-50 text-red-700 ring-red-600/20',
		failed: 'bg-red-50 text-red-700 ring-red-600/20',
		error: 'bg-red-50 text-red-700 ring-red-600/20',
		unhealthy: 'bg-red-50 text-red-700 ring-red-600/20',
		low_stock: 'bg-red-50 text-red-700 ring-red-600/20',
		retired: 'bg-zinc-100 text-zinc-600 ring-zinc-500/20',
		false: 'bg-zinc-100 text-zinc-600 ring-zinc-500/20',
		low: 'bg-zinc-100 text-zinc-600 ring-zinc-500/20',
		normal: 'bg-zinc-100 text-zinc-700 ring-zinc-500/20'
	};

	const EXPLICIT_TONES: Record<string, string> = {
		neutral: 'bg-zinc-100 text-zinc-700 ring-zinc-500/20',
		success: 'bg-emerald-50 text-emerald-700 ring-emerald-600/20',
		warning: 'bg-amber-50 text-amber-800 ring-amber-600/20',
		danger: 'bg-red-50 text-red-700 ring-red-600/20',
		info: 'bg-sky-50 text-sky-700 ring-sky-600/20'
	};

	let classes = $derived(
		tone === 'auto'
			? (AUTO_TONES[value.toLowerCase()] ?? EXPLICIT_TONES.neutral)
			: (EXPLICIT_TONES[tone] ?? EXPLICIT_TONES.neutral)
	);

	let label = $derived(value.replaceAll('_', ' '));
</script>

<span
	class="inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium capitalize ring-1 ring-inset {classes}"
>
	{label}
</span>
