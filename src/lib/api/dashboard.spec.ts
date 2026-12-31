import { describe, expect, it, vi } from 'vitest';

vi.mock('$app/navigation', () => ({ goto: vi.fn() }));
vi.mock('$app/paths', () => ({ resolve: (p: string) => p }));

import type { SessionUser } from '#lib/types/models.ts';
import { loadDashboardData, parseBranchFilterParam } from './dashboard';

function okJson(data: unknown, total?: number) {
	return Response.json({
		statusCode: 200,
		success: true,
		message: 'OK',
		data,
		...(total !== undefined
			? {
					meta: {
						page: 1,
						limit: 5,
						total,
						totalPages: Math.max(1, Math.ceil(total / 5)),
						hasNext: total > 5,
						hasPrev: false
					}
				}
			: {})
	});
}

describe('Frontend Milestone 2: Dashboard loader', () => {
	it('parses branchId query param only for global branch-read roles', () => {
		expect(parseBranchFilterParam('3', true)).toBe(3);
		expect(parseBranchFilterParam('abc', true)).toBeNull();
		expect(parseBranchFilterParam('0', true)).toBeNull();
		expect(parseBranchFilterParam('3', false)).toBeNull();
	});

	it('loads all sections and honors branchId for super_admin', async () => {
		const user: SessionUser = {
			userId: 1,
			branchId: 1,
			username: 'admin',
			fullName: 'Admin',
			role: 'super_admin'
		};

		const calledUrls: string[] = [];
		const mockFetch = vi.fn().mockImplementation((input: RequestInfo | URL) => {
			const url =
				typeof input === 'string' ? input : input instanceof URL ? input.toString() : input.url;
			calledUrls.push(url);
			if (url.startsWith('/api/branches')) {
				return Promise.resolve(okJson([{ branchId: 2, code: 'OL', name: 'Cipta Online' }]));
			}
			if (url.includes('status=active')) return Promise.resolve(okJson([], 10));
			if (url.includes('status=in_repair')) return Promise.resolve(okJson([], 2));
			if (url.includes('status=spare')) return Promise.resolve(okJson([], 4));
			if (url.includes('status=retired')) return Promise.resolve(okJson([], 1));
			if (url.includes('/api/tickets?status=opened')) {
				return Promise.resolve(okJson([{ id: 7, assetTag: 'OL-LT-01' }], 3));
			}
			if (url.includes('/api/tickets?priority=urgent')) {
				return Promise.resolve(okJson([], 1));
			}
			if (url.includes('/api/inventory/balances')) {
				return Promise.resolve(okJson([{ productId: 5, lowStock: true }], 2));
			}
			if (url.includes('/api/devices/reports')) {
				return Promise.resolve(okJson([{ reportId: 'uuid-1', assetId: 1 }], 6));
			}
			return Promise.resolve(okJson([]));
		});

		const payload = await loadDashboardData({
			user,
			branchParam: '2',
			fetch: mockFetch
		});

		expect(payload.selectedBranchId).toBe(2);
		expect(payload.canFilterBranch).toBe(true);
		expect(payload.canViewInventory).toBe(true);
		expect(payload.canViewTelemetry).toBe(true);
		expect(payload.assetSummary).toEqual({
			counts: { active: 10, in_repair: 2, spare: 4, retired: 1 },
			total: 17,
			error: null
		});
		expect(payload.openedTickets.total).toBe(3);
		expect(payload.urgentTickets.total).toBe(1);
		expect(payload.lowStockAlerts?.total).toBe(2);
		expect(payload.telemetryReports?.total).toBe(6);

		expect(calledUrls).toContain('/api/assets?status=active&limit=1&branchId=2');
		expect(calledUrls).toContain('/api/tickets?status=opened&limit=5&branchId=2');
		expect(calledUrls).toContain('/api/inventory/balances?lowStockOnly=true&limit=5&branchId=2');
		expect(calledUrls).toContain('/api/devices/reports?limit=5');
	});

	it('skips role-restricted endpoints for sales and manager roles', async () => {
		const salesUrls: string[] = [];
		const salesFetch = vi.fn().mockImplementation((input: RequestInfo | URL) => {
			const url =
				typeof input === 'string' ? input : input instanceof URL ? input.toString() : input.url;
			salesUrls.push(url);
			return Promise.resolve(okJson([], 0));
		});

		const salesPayload = await loadDashboardData({
			user: { userId: 9, branchId: 2, username: 'sales1', fullName: 'Sales', role: 'sales' },
			branchParam: '1',
			fetch: salesFetch
		});

		expect(salesPayload.selectedBranchId).toBeNull();
		expect(salesPayload.lowStockAlerts).toBeNull();
		expect(salesPayload.telemetryReports).toBeNull();
		expect(salesUrls.some((u) => u.includes('/api/inventory/balances'))).toBe(false);
		expect(salesUrls.some((u) => u.includes('/api/devices/reports'))).toBe(false);

		const managerUrls: string[] = [];
		const managerFetch = vi.fn().mockImplementation((input: RequestInfo | URL) => {
			const url =
				typeof input === 'string' ? input : input instanceof URL ? input.toString() : input.url;
			managerUrls.push(url);
			return Promise.resolve(okJson([], 0));
		});

		const managerPayload = await loadDashboardData({
			user: { userId: 4, branchId: 2, username: 'mgr', fullName: 'Manager', role: 'manager' },
			branchParam: '1',
			fetch: managerFetch
		});

		expect(managerPayload.canViewInventory).toBe(true);
		expect(managerPayload.canViewTelemetry).toBe(false);
		expect(managerPayload.lowStockAlerts).not.toBeNull();
		expect(managerPayload.telemetryReports).toBeNull();
		expect(managerUrls.some((u) => u.includes('/api/devices/reports'))).toBe(false);
	});
});
