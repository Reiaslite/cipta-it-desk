import { beforeEach, describe, expect, it, vi } from 'vitest';
import { z } from 'zod';
import { created, fail, ok, paginated, validationFail } from '../http/response';
import { assignAssetSchema, createAssetSchema, updateAssetSchema } from '../validation/asset';
import { createBranchSchema, updateBranchSchema } from '../validation/branch';
import { createUserSchema, resetPasswordSchema, updateUserSchema } from '../validation/user';

const mockReturning = vi.fn();
const mockWhereUpdate = vi.fn(() => ({ returning: mockReturning }));
const mockSet = vi.fn(() => ({ where: mockWhereUpdate }));
const mockValues = vi.fn(() => ({ returning: mockReturning }));

vi.mock('../db', () => ({
	db: {
		insert: vi.fn(() => ({ values: mockValues })),
		update: vi.fn(() => ({ set: mockSet }))
	}
}));

import { assignAsset, createAsset, retireAsset } from './asset';

describe('Milestone 3: Response helpers', () => {
	it('builds standardized success and paginated responses', async () => {
		const res = ok({ id: 1 }, 'Fetched');
		expect(res.status).toBe(200);
		await expect(res.json()).resolves.toEqual({
			statusCode: 200,
			success: true,
			message: 'Fetched',
			data: { id: 1 }
		});

		const createdRes = created({ id: 2 }, 'Created item');
		expect(createdRes.status).toBe(201);

		const pageRes = paginated([{ id: 1 }], { page: 2, limit: 10, total: 25 }, 'Page loaded');
		await expect(pageRes.json()).resolves.toMatchObject({
			statusCode: 200,
			success: true,
			meta: {
				page: 2,
				limit: 10,
				total: 25,
				totalPages: 3,
				hasNext: true,
				hasPrev: true
			}
		});
	});

	it('builds standardized error and validationFail responses', async () => {
		const errRes = fail('Not found', 404);
		expect(errRes.status).toBe(404);
		await expect(errRes.json()).resolves.toEqual({
			statusCode: 404,
			success: false,
			error: 'Not Found',
			message: 'Not found'
		});

		const parsed = z.object({ code: z.string().min(2) }).safeParse({ code: 'a' });
		expect(parsed.success).toBe(false);
		if (!parsed.success) {
			const valRes = validationFail(parsed.error);
			expect(valRes.status).toBe(400);
			await expect(valRes.json()).resolves.toMatchObject({
				statusCode: 400,
				success: false,
				error: 'Bad Request',
				message: 'Validation Failed',
				details: [{ field: 'code', message: expect.any(String) as string }]
			});
		}
	});
});

describe('Milestone 3: Branch, User & Asset validation schemas', () => {
	it('normalizes branch code to uppercase and requires non-empty updates', () => {
		const createdBranch = createBranchSchema.parse({ code: ' bdg ', name: 'Cipta Bandung' });
		expect(createdBranch).toEqual({ code: 'BDG', name: 'Cipta Bandung', isActive: true });
		expect(updateBranchSchema.safeParse({}).success).toBe(false);
	});

	it('normalizes username to lowercase and enforces user rules', () => {
		const createdUser = createUserSchema.parse({
			branchId: 1,
			username: ' TechUser ',
			password: 'password123',
			fullName: 'Tech User'
		});
		expect(createdUser.username).toBe('techuser');
		expect(createdUser.role).toBe('sales');
		expect(updateUserSchema.safeParse({}).success).toBe(false);
		expect(resetPasswordSchema.safeParse({ password: '123' }).success).toBe(false);
	});

	it('normalizes assetTag and allows null on assignAssetSchema', () => {
		const parsedAsset = createAssetSchema.parse({ assetTag: ' it-grh-01 ', branchId: 1 });
		expect(parsedAsset.assetTag).toBe('IT-GRH-01');
		expect(parsedAsset.status).toBe('active');
		expect(assignAssetSchema.parse({ assignedTo: null })).toEqual({ assignedTo: null });
		expect(updateAssetSchema.safeParse({}).success).toBe(false);
	});
});

describe('Milestone 3: Asset service lifecycle', () => {
	beforeEach(() => {
		vi.clearAllMocks();
	});

	it('sets retiredAt when creating an already-retired asset', async () => {
		mockReturning.mockResolvedValueOnce([{ assetId: 10, status: 'retired' }]);

		await createAsset({
			assetTag: 'IT-OLD-01',
			branchId: 1,
			status: 'retired'
		});

		expect(mockValues).toHaveBeenCalledWith(
			expect.objectContaining({
				assetTag: 'IT-OLD-01',
				status: 'retired',
				retiredAt: expect.any(Date) as Date
			})
		);
	});

	it('assigns and retires an asset', async () => {
		mockReturning.mockResolvedValueOnce([{ assetId: 1, assignedTo: 4 }]);
		const assigned = await assignAsset(1, 4);
		expect(assigned).toEqual({ assetId: 1, assignedTo: 4 });

		mockReturning.mockResolvedValueOnce([{ assetId: 1, status: 'retired' }]);
		const retired = await retireAsset(1);
		expect(mockSet).toHaveBeenLastCalledWith({
			status: 'retired',
			retiredAt: expect.any(Date) as Date
		});
		expect(retired).toEqual({ assetId: 1, status: 'retired' });
	});
});
