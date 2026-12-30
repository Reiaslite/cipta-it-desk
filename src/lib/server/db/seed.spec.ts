import { afterEach, describe, expect, it, vi } from 'vitest';

const mockEnd = vi.fn().mockResolvedValue(undefined);
const mockWhere = vi.fn().mockResolvedValue([{ branchId: 1, code: 'GRH', name: 'Cipta Graha' }]);
const mockOnConflictDoNothing = vi.fn().mockResolvedValue(undefined);
const mockValues = vi.fn(() => ({ onConflictDoNothing: mockOnConflictDoNothing }));
const mockInsert = vi.fn(() => ({ values: mockValues }));
const mockFrom = vi.fn(() => ({ where: mockWhere }));
const mockSelect = vi.fn(() => ({ from: mockFrom }));

vi.mock('postgres', () => ({
	default: vi.fn(() => ({ end: mockEnd }))
}));

vi.mock('drizzle-orm/postgres-js', () => ({
	drizzle: vi.fn(() => ({
		insert: mockInsert,
		select: mockSelect
	}))
}));

describe('Milestone 1: seed script', () => {
	afterEach(() => {
		vi.unstubAllEnvs();
		vi.clearAllMocks();
	});

	it('seeds the 6 branches, super_admin user, and default stock location and closes client', async () => {
		vi.stubEnv('DATABASE_URL', 'postgres://user:pass@localhost:5432/testdb');
		vi.stubEnv('ADMIN_PASSWORD', 'secret123');

		await import('./seed');

		expect(mockInsert).toHaveBeenCalledTimes(3);
		expect(mockValues).toHaveBeenNthCalledWith(
			1,
			expect.arrayContaining([
				expect.objectContaining({ code: 'GRH', name: 'Cipta Graha' }),
				expect.objectContaining({ code: 'OL', name: 'Cipta Online' }),
				expect.objectContaining({ code: 'CG', name: 'Cipta Digital' }),
				expect.objectContaining({ code: 'GLH', name: 'Cipta Galuh' }),
				expect.objectContaining({ code: 'PWK', name: 'Cipta Purwakarta' }),
				expect.objectContaining({ code: 'CJ', name: 'Cipta Cianjur' })
			])
		);
		expect(mockValues).toHaveBeenNthCalledWith(
			2,
			expect.objectContaining({
				branchId: 1,
				username: 'admin',
				role: 'super_admin',
				isActive: true
			})
		);
		expect(mockValues).toHaveBeenNthCalledWith(
			3,
			expect.objectContaining({
				branchId: 1,
				name: 'IT Storage'
			})
		);
		expect(mockEnd).toHaveBeenCalledTimes(1);
	});
});
