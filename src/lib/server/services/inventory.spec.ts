import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
	createStockMovementSchema,
	createStockReceiptSchema,
	upsertStockLevelSchema
} from '../validation/inventory';

const { mockReturning, mockInsert, mockWhere, mockSelect } = vi.hoisted(() => {
	const returning = vi.fn();
	const values = vi.fn(() => ({ returning }));
	const insert = vi.fn(() => ({ values }));
	const where = vi.fn();
	const from = vi.fn(() => ({ where }));
	const select = vi.fn(() => ({ from }));

	return {
		mockReturning: returning,
		mockInsert: insert,
		mockWhere: where,
		mockSelect: select
	};
});

vi.mock('../db', () => ({
	db: {
		insert: mockInsert,
		select: mockSelect,
		transaction: vi.fn(
			async (
				fn: (tx: { insert: typeof mockInsert; select: typeof mockSelect }) => Promise<unknown>
			) => fn({ insert: mockInsert, select: mockSelect })
		)
	}
}));

import { computeStockBalance, createStockReceipt, recordStockMovement } from './inventory';

describe('Milestone 6: Inventory validation & stock_movements_route rules', () => {
	it('validates receipt lines and stock levels thresholds', () => {
		expect(
			upsertStockLevelSchema.safeParse({ locationId: 1, productId: 1, reorderAt: -1 }).success
		).toBe(false);
		expect(
			createStockReceiptSchema.safeParse({
				receivedOn: '2026-12-29',
				currencyCode: 'idr',
				toLocationId: 1,
				lines: [{ productId: 1, quantity: 5, unitCost: 10000, warrantyMonths: 12 }]
			}).success
		).toBe(true);
		expect(
			createStockReceiptSchema.safeParse({
				receivedOn: '2026-12-29',
				currencyCode: 'ID',
				toLocationId: 1,
				lines: [{ productId: 1, quantity: 5 }]
			}).success
		).toBe(false);
	});

	it('enforces transfer route rules (distinct fromLocationId and toLocationId)', () => {
		expect(
			createStockMovementSchema.safeParse({
				receiptLineId: 1,
				movementType: 'transfer',
				fromLocationId: 1,
				toLocationId: 1,
				quantity: 1
			}).success
		).toBe(false);

		expect(
			createStockMovementSchema.safeParse({
				receiptLineId: 1,
				movementType: 'transfer',
				fromLocationId: 1,
				toLocationId: 2,
				quantity: 2
			}).success
		).toBe(true);
	});

	it('enforces issue route rules (fromLocationId + serviceEventId, toLocationId null)', () => {
		expect(
			createStockMovementSchema.safeParse({
				receiptLineId: 1,
				movementType: 'issue',
				fromLocationId: 1,
				toLocationId: 2,
				serviceEventId: 1,
				quantity: 1
			}).success
		).toBe(false);

		expect(
			createStockMovementSchema.safeParse({
				receiptLineId: 1,
				movementType: 'issue',
				fromLocationId: 1,
				serviceEventId: 1,
				quantity: 1
			}).success
		).toBe(true);
	});

	it('enforces adjustment route rules (exclusively one location + required note)', () => {
		expect(
			createStockMovementSchema.safeParse({
				receiptLineId: 1,
				movementType: 'adjustment',
				fromLocationId: 1,
				toLocationId: 2,
				quantity: 1,
				note: 'Both set should fail'
			}).success
		).toBe(false);

		expect(
			createStockMovementSchema.safeParse({
				receiptLineId: 1,
				movementType: 'adjustment',
				fromLocationId: 1,
				quantity: 1
			}).success
		).toBe(false);

		expect(
			createStockMovementSchema.safeParse({
				receiptLineId: 1,
				movementType: 'adjustment',
				fromLocationId: 1,
				quantity: 1,
				note: 'Damaged in storage'
			}).success
		).toBe(true);
	});

	it('enforces receipt/return route rules (fromLocationId null, toLocationId set)', () => {
		expect(
			createStockMovementSchema.safeParse({
				receiptLineId: 1,
				movementType: 'return',
				fromLocationId: 1,
				toLocationId: 2,
				quantity: 1
			}).success
		).toBe(false);

		expect(
			createStockMovementSchema.safeParse({
				receiptLineId: 1,
				movementType: 'return',
				toLocationId: 1,
				quantity: 1
			}).success
		).toBe(true);
	});
});

describe('Milestone 6: Stock balance math & transactional movements', () => {
	beforeEach(() => {
		vi.clearAllMocks();
	});

	it('computes stock balance accurately with decimal quantities', () => {
		expect(computeStockBalance(10.5, 3.25)).toBe(7.25);
		expect(computeStockBalance(5, 5)).toBe(0);
	});

	it('creates receipt, lines, and receipt movements in one transaction', async () => {
		mockReturning
			.mockResolvedValueOnce([{ id: 10, invoiceRef: 'INV-001' }])
			.mockResolvedValueOnce([{ id: 21, receiptId: 10, productId: 1, quantity: '5.000' }])
			.mockResolvedValueOnce([
				{ id: 31, receiptLineId: 21, movementType: 'receipt', quantity: '5.000' }
			]);

		const result = await createStockReceipt(1, {
			receivedOn: '2026-12-29',
			currencyCode: 'IDR',
			invoiceRef: 'INV-001',
			toLocationId: 1,
			lines: [{ productId: 1, quantity: 5, unitCost: 500000, warrantyMonths: 12 }]
		});

		expect(mockInsert).toHaveBeenCalledTimes(3);
		expect(result.receipt.id).toBe(10);
		expect(result.lines).toHaveLength(1);
		expect(result.movements[0]?.movementType).toBe('receipt');
	});

	it('rejects outgoing movement when batch balance is insufficient', async () => {
		mockWhere.mockResolvedValueOnce([{ incoming: '3.000', outgoing: '2.000' }]);

		const res = await recordStockMovement(1, {
			receiptLineId: 21,
			movementType: 'issue',
			fromLocationId: 1,
			serviceEventId: 1,
			quantity: 2,
			installPart: false
		});

		expect(res).toEqual({
			error: 'INSUFFICIENT_STOCK',
			available: 1,
			data: null
		});
		expect(mockInsert).not.toHaveBeenCalled();
	});

	it('records issue movement and creates assetParts entry when installPart is true', async () => {
		mockWhere.mockResolvedValueOnce([{ incoming: '5.000', outgoing: '1.000' }]);
		mockReturning
			.mockResolvedValueOnce([{ id: 40, movementType: 'issue', quantity: '1.000' }])
			.mockResolvedValueOnce([{ id: 8, installedByMovementId: 40, serialNumber: 'SN-123' }]);

		const res = await recordStockMovement(1, {
			receiptLineId: 21,
			movementType: 'issue',
			fromLocationId: 1,
			serviceEventId: 1,
			quantity: 1,
			installPart: true,
			serialNumber: 'SN-123'
		});

		expect(res.error).toBeNull();
		expect(res.data?.movement.id).toBe(40);
		expect(res.data?.assetPart).toEqual({
			id: 8,
			installedByMovementId: 40,
			serialNumber: 'SN-123'
		});
	});
});
