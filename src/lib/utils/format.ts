const dateTimeFormatter = new Intl.DateTimeFormat('en-GB', {
	dateStyle: 'medium',
	timeStyle: 'short'
});

const relativeTimeFormatter = new Intl.RelativeTimeFormat('en', {
	numeric: 'auto'
});

const quantityFormatter = new Intl.NumberFormat('en-US', {
	maximumFractionDigits: 3
});

const BYTE_UNITS = ['B', 'KB', 'MB', 'GB', 'TB'] as const;

export function formatDateTime(iso: string | null | undefined): string {
	if (!iso) return '—';
	const ms = Date.parse(iso);
	if (Number.isNaN(ms)) return '—';
	return dateTimeFormatter.format(ms);
}

export function formatRelativeTime(iso: string | null | undefined, nowMs = Date.now()): string {
	if (!iso) return '—';
	const ms = Date.parse(iso);
	if (Number.isNaN(ms)) return '—';

	const diffSeconds = Math.round((ms - nowMs) / 1000);
	const absSeconds = Math.abs(diffSeconds);

	if (absSeconds < 60) {
		return relativeTimeFormatter.format(diffSeconds, 'second');
	}
	if (absSeconds < 3600) {
		return relativeTimeFormatter.format(Math.round(diffSeconds / 60), 'minute');
	}
	if (absSeconds < 86_400) {
		return relativeTimeFormatter.format(Math.round(diffSeconds / 3600), 'hour');
	}
	if (absSeconds < 2_592_000) {
		return relativeTimeFormatter.format(Math.round(diffSeconds / 86_400), 'day');
	}
	if (absSeconds < 31_536_000) {
		return relativeTimeFormatter.format(Math.round(diffSeconds / 2_592_000), 'month');
	}
	return relativeTimeFormatter.format(Math.round(diffSeconds / 31_536_000), 'year');
}

export function formatBytes(bytes: number | null | undefined): string {
	if (bytes === null || bytes === undefined || !Number.isFinite(bytes) || bytes < 0) {
		return '—';
	}
	if (bytes < 1024) {
		return `${Math.round(bytes)} B`;
	}

	let value = bytes;
	let unitIndex = 0;
	while (value >= 1024 && unitIndex < BYTE_UNITS.length - 1) {
		value /= 1024;
		unitIndex += 1;
	}

	const decimals = value >= 100 ? 0 : 1;
	return `${value.toFixed(decimals)} ${BYTE_UNITS[unitIndex]}`;
}

export function formatQuantity(value: number | null | undefined, unit?: string): string {
	if (value === null || value === undefined || !Number.isFinite(value)) {
		return '—';
	}
	const formatted = quantityFormatter.format(value);
	return unit ? `${formatted} ${unit}` : formatted;
}
