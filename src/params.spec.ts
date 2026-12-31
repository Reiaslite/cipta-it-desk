import { describe, expect, it } from 'vitest';
import { params } from './params';

describe('SvelteKit param matchers (src/params.ts)', () => {
	it('accepts planned application sections', () => {
		for (const path of [
			'assets',
			'tickets',
			'service-events',
			'inventory',
			'admin/branches',
			'admin/users'
		]) {
			const result = params.planned['~standard'].validate(path);
			expect(result).toEqual({ value: path });
		}
	});

	it('rejects unknown or non-planned paths', () => {
		for (const path of ['unknown', 'api/health', 'assets/1', '']) {
			const result = params.planned['~standard'].validate(path);
			expect(result).toHaveProperty('issues');
		}
	});
});
