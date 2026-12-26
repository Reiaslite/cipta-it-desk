import { randomBytes, scryptSync, timingSafeEqual } from 'crypto';

export function hashPassword(password: string): string {
	const salt = randomBytes(16).toString('hex');
	const hash = scryptSync(password, salt, 64).toString('hex');
	return `${salt}:${hash}`;
}

export function verifyPassword(password: string, storedHash: string): boolean {
	const [salt, keyHex] = storedHash.split(':');
	if (!salt || !keyHex) return false;

	const expected = Buffer.from(keyHex, 'hex');
	const derived = scryptSync(password, salt, 64);
	if (expected.length !== derived.length) return false;

	return timingSafeEqual(expected, derived);
}
