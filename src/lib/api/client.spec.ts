import { afterEach, describe, expect, it, vi } from 'vitest';

const { mockGoto } = vi.hoisted(() => ({
	mockGoto: vi.fn()
}));

vi.mock('$app/navigation', () => ({
	goto: mockGoto
}));

vi.mock('$app/paths', () => ({
	resolve: (p: string) => p
}));

import { apiFetch, mapDetailsToFieldErrors } from './client';

describe('Frontend Milestone 1: API client', () => {
	afterEach(() => {
		vi.unstubAllGlobals();
	});

	it('maps validation details array to fieldErrors record', () => {
		expect(
			mapDetailsToFieldErrors([
				{ field: 'fullName', message: 'Invalid characters' },
				{ field: 'username', message: 'Too short' },
				{ field: 'fullName', message: 'Ignored second message' }
			])
		).toEqual({
			fullName: 'Invalid characters',
			username: 'Too short'
		});
	});

	it('returns parsed data and meta on success response', async () => {
		const mockFetch = vi.fn().mockResolvedValueOnce(
			Response.json({
				statusCode: 200,
				success: true,
				message: 'OK',
				data: [{ id: 1 }],
				meta: { page: 1, limit: 20, total: 1, totalPages: 1, hasNext: false, hasPrev: false }
			})
		);

		const res = await apiFetch<Array<{ id: number }>>('/api/assets', { fetch: mockFetch });
		expect(res).toEqual({
			ok: true,
			statusCode: 200,
			message: 'OK',
			data: [{ id: 1 }],
			meta: { page: 1, limit: 20, total: 1, totalPages: 1, hasNext: false, hasPrev: false }
		});
	});

	it('maps 400 validation errors and redirects on 401 when enabled', async () => {
		const mockFetch400 = vi.fn().mockResolvedValueOnce(
			Response.json(
				{
					statusCode: 400,
					success: false,
					error: 'Bad Request',
					message: 'Validation Failed',
					details: [{ field: 'fullName', message: 'Full name is invalid' }]
				},
				{ status: 400 }
			)
		);

		const res400 = await apiFetch('/api/users', {
			method: 'POST',
			body: { fullName: '!2$' },
			fetch: mockFetch400
		});
		expect(res400).toMatchObject({
			ok: false,
			statusCode: 400,
			fieldErrors: { fullName: 'Full name is invalid' }
		});

		const mockFetch401 = vi
			.fn()
			.mockResolvedValueOnce(
				Response.json(
					{ statusCode: 401, success: false, error: 'Unauthorized', message: 'Unauthorized' },
					{ status: 401 }
				)
			);

		vi.stubGlobal('window', {});
		await apiFetch('/api/assets', { fetch: mockFetch401 });
		expect(mockGoto).toHaveBeenCalledWith('/login');
	});
});
