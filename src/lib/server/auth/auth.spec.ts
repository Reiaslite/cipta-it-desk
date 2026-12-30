import type { RequestEvent } from '@sveltejs/kit';
import { describe, expect, it, vi } from 'vitest';

vi.mock('$app/env/private', () => ({
	AUTH_SECRET: 'unit-test-secret-key-for-session-signing'
}));

vi.mock('../db', () => ({
	db: {}
}));

import { requireRole, requireUser } from './guards';
import { hashPassword, verifyPassword } from './password';
import { parseUserAgent, signSessionId, verifySessionCookieToken } from './session';

function createMockEvent(pathname: string, user: App.Locals['user'] = null): RequestEvent {
	return {
		url: new URL(`http://localhost:5173${pathname}`),
		locals: { user, sessionId: user ? '11111111-1111-4111-8111-111111111111' : null }
	} as unknown as RequestEvent;
}

describe('Milestone 2: Password hashing', () => {
	it('hashes and verifies a matching password', () => {
		const hash = hashPassword('MySecret123!');
		expect(hash).toContain(':');
		expect(verifyPassword('MySecret123!', hash)).toBe(true);
		expect(verifyPassword('WrongPassword', hash)).toBe(false);
	});

	it('rejects malformed stored hashes', () => {
		expect(verifyPassword('admin', 'not-a-valid-hash')).toBe(false);
		expect(verifyPassword('admin', '')).toBe(false);
	});
});

describe('Milestone 2: Session token signing & UA parsing', () => {
	it('signs and verifies a valid UUID session token', () => {
		const uuid = '550e8400-e29b-41d4-a716-446655440000';
		const token = signSessionId(uuid);
		expect(verifySessionCookieToken(token)).toBe(uuid);
	});

	it('rejects tampered or non-UUID session tokens', () => {
		const uuid = '550e8400-e29b-41d4-a716-446655440000';
		const token = signSessionId(uuid);
		expect(verifySessionCookieToken(`${token}x`)).toBeNull();
		expect(verifySessionCookieToken('not-a-uuid.abc')).toBeNull();
		expect(verifySessionCookieToken('missing-signature')).toBeNull();
	});

	it('parses desktop, mobile, and bot user agents', () => {
		expect(
			parseUserAgent(
				'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/125.0.0.0 Safari/537.36'
			)
		).toEqual({
			deviceType: 'desktop',
			deviceName: 'Chrome on Windows',
			platform: 'Windows'
		});

		expect(
			parseUserAgent(
				'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148 Safari/604.1'
			)
		).toEqual({
			deviceType: 'mobile',
			deviceName: 'Safari on iOS',
			platform: 'iOS'
		});

		expect(parseUserAgent('curl/8.5.0')).toEqual({
			deviceType: 'bot',
			deviceName: 'curl',
			platform: 'Unknown'
		});
	});
});

describe('Milestone 2: Auth & RBAC guards', () => {
	it('throws 401 on /api/ routes when unauthenticated', () => {
		const event = createMockEvent('/api/assets');
		let caught: unknown;
		try {
			requireUser(event);
		} catch (err) {
			caught = err;
		}
		expect(caught).toMatchObject({ status: 401 });
	});

	it('redirects to /login on page routes when unauthenticated', () => {
		const event = createMockEvent('/dashboard');
		let caught: unknown;
		try {
			requireUser(event);
		} catch (err) {
			caught = err;
		}
		expect(caught).toMatchObject({ status: 303, location: '/login' });
	});

	it('enforces allowed roles in requireRole', () => {
		const salesUser: App.Locals['user'] = {
			userId: 2,
			branchId: 1,
			username: 'sales1',
			fullName: 'Sales User',
			role: 'sales'
		};

		const event = createMockEvent('/api/users', salesUser);
		let caught: unknown;
		try {
			requireRole(event, ['super_admin', 'admin']);
		} catch (err) {
			caught = err;
		}
		expect(caught).toMatchObject({ status: 403 });
		expect(requireRole(event, ['sales', 'admin'])).toEqual(salesUser);
	});
});
