import { describe, expect, it } from 'vitest';
import { getPgErrorCode } from './errors';

describe('getPgErrorCode', () => {
	it('extracts direct Postgres error code', () => {
		expect(getPgErrorCode({ code: '23505' })).toBe('23505');
	});

	it('extracts wrapped DrizzleQueryError cause code', () => {
		const err = { message: 'Failed query', cause: { code: '23503' } };
		expect(getPgErrorCode(err)).toBe('23503');
	});

	it('returns null for non-error or missing codes', () => {
		expect(getPgErrorCode(null)).toBeNull();
		expect(getPgErrorCode('23505')).toBeNull();
		expect(getPgErrorCode({ cause: {} })).toBeNull();
	});
});
