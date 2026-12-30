import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createDeviceReportSchema } from '../validation/device';

const mockReturning = vi.fn();
const mockOnConflictDoNothing = vi.fn(() => ({ returning: mockReturning }));
const mockInsertValues = vi.fn(() => ({ onConflictDoNothing: mockOnConflictDoNothing }));
const mockSelectWhere = vi.fn();
const mockSelectFrom = vi.fn(() => ({ where: mockSelectWhere }));

vi.mock('../db', () => ({
	db: {
		insert: vi.fn(() => ({ values: mockInsertValues })),
		select: vi.fn(() => ({ from: mockSelectFrom }))
	}
}));

import { hashDeviceToken, ingestDeviceReport } from './device';

describe('Milestone 4: Device token hashing & validation', () => {
	it('hashes raw device tokens deterministically with SHA-256', () => {
		const h1 = hashDeviceToken('dev_abc123');
		const h2 = hashDeviceToken('dev_abc123');
		const h3 = hashDeviceToken('dev_different');

		expect(h1).toHaveLength(64);
		expect(h1).toBe(h2);
		expect(h1).not.toBe(h3);
	});

	it('validates telemetry report payload and defaults hardwareDetails', () => {
		const parsed = createDeviceReportSchema.parse({
			reportId: '550e8400-e29b-41d4-a716-446655440000',
			collectedAt: '2026-12-29T05:00:00Z',
			totalRamBytes: 16_000_000_000
		});

		expect(parsed.collectedAt).toBeInstanceOf(Date);
		expect(parsed.hardwareDetails).toEqual({});
		expect(
			createDeviceReportSchema.safeParse({
				reportId: 'not-a-uuid',
				collectedAt: '2026-12-29T05:00:00Z'
			}).success
		).toBe(false);
	});
});

describe('Milestone 4: Idempotent deviceReports ingestion', () => {
	const sampleInput = createDeviceReportSchema.parse({
		reportId: '550e8400-e29b-41d4-a716-446655440000',
		collectedAt: '2026-12-29T05:00:00Z',
		hostname: 'GRH-PC-01'
	});

	beforeEach(() => {
		vi.clearAllMocks();
	});

	it('returns created=true on first report insert', async () => {
		const insertedRow = { reportId: sampleInput.reportId, assetId: 1, hostname: 'GRH-PC-01' };
		mockReturning.mockResolvedValueOnce([insertedRow]);

		const res = await ingestDeviceReport(1, sampleInput);
		expect(res).toEqual({
			created: true,
			conflictAsset: false,
			report: insertedRow
		});
		expect(mockSelectWhere).not.toHaveBeenCalled();
	});

	it('returns created=false cleanly on idempotent retry from same asset', async () => {
		const existingRow = { reportId: sampleInput.reportId, assetId: 1, hostname: 'GRH-PC-01' };
		mockReturning.mockResolvedValueOnce([]);
		mockSelectWhere.mockResolvedValueOnce([existingRow]);

		const res = await ingestDeviceReport(1, sampleInput);
		expect(res).toEqual({
			created: false,
			conflictAsset: false,
			report: existingRow
		});
	});

	it('flags conflictAsset=true when reportId belongs to a different asset', async () => {
		mockReturning.mockResolvedValueOnce([]);
		mockSelectWhere.mockResolvedValueOnce([{ reportId: sampleInput.reportId, assetId: 99 }]);

		const res = await ingestDeviceReport(1, sampleInput);
		expect(res).toEqual({
			created: false,
			conflictAsset: true,
			report: null
		});
	});
});
