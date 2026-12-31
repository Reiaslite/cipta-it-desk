import { describe, expect, it } from 'vitest';
import { formatBytes, formatDateTime, formatQuantity, formatRelativeTime } from './format';

describe('Dashboard formatting helpers', () => {
	it('formats bytes cleanly across units and nulls', () => {
		expect(formatBytes(null)).toBe('—');
		expect(formatBytes(512)).toBe('512 B');
		expect(formatBytes(1024)).toBe('1.0 KB');
		expect(formatBytes(16 * 1024 ** 3)).toBe('16.0 GB');
		expect(formatBytes(250 * 1024 ** 3)).toBe('250 GB');
	});

	it('formats stock quantities with optional unit', () => {
		expect(formatQuantity(null)).toBe('—');
		expect(formatQuantity(5, 'pcs')).toBe('5 pcs');
		expect(formatQuantity(2.5, 'box')).toBe('2.5 box');
	});

	it('formats valid and invalid timestamps safely', () => {
		expect(formatDateTime(null)).toBe('—');
		expect(formatDateTime('not-a-date')).toBe('—');
		expect(formatDateTime('2026-12-30T10:15:00.000Z')).not.toBe('—');

		const nowMs = Date.parse('2026-12-31T12:00:00.000Z');
		expect(formatRelativeTime('2026-12-31T11:45:00.000Z', nowMs)).toBe('15 minutes ago');
		expect(formatRelativeTime('2026-12-30T12:00:00.000Z', nowMs)).toBe('yesterday');
	});
});
