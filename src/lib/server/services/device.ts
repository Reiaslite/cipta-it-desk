import { createHash, randomBytes } from 'crypto';
import { deviceCredentials } from '../db/schema';
import { db } from '../db';
import { and, desc, eq, isNull } from 'drizzle-orm';

const credentialPublicColumns = {
	id: deviceCredentials.id,
	assetId: deviceCredentials.assetId,
	issuedAt: deviceCredentials.issuedAt,
	revokedAt: deviceCredentials.revokedAt
};

export function hashDeviceToken(rawToken: string): string {
	return createHash('sha256').update(rawToken).digest('hex');
}

export async function listDeviceCredentials(assetId?: number) {
	const query = db.select(credentialPublicColumns).from(deviceCredentials);
	if (assetId !== undefined) {
		return query
			.where(eq(deviceCredentials.assetId, assetId))
			.orderBy(desc(deviceCredentials.issuedAt));
	}
	return query.orderBy(desc(deviceCredentials.issuedAt));
}

export async function issueDeviceCredential(assetId: number) {
	const rawToken = `dev_${randomBytes(32).toString('hex')}`;
	const tokenHash = hashDeviceToken(rawToken);

	const [created] = await db
		.insert(deviceCredentials)
		.values({
			assetId,
			tokenHash
		})
		.returning(credentialPublicColumns);

	// Return rawToken once at issuance; only tokenHash is saved in PostgreSQL.
	return {
		...created,
		token: rawToken
	};
}

export async function revokeDeviceCredential(credentialId: number) {
	const [updated] = await db
		.update(deviceCredentials)
		.set({ revokedAt: new Date() })
		.where(and(eq(deviceCredentials.id, credentialId), isNull(deviceCredentials.revokedAt)))
		.returning(credentialPublicColumns);

	return updated ?? null;
}

export async function verifyDeviceToken(rawToken: string) {
	const tokenHash = hashDeviceToken(rawToken);
	const [row] = await db
		.select(credentialPublicColumns)
		.from(deviceCredentials)
		.where(and(eq(deviceCredentials.tokenHash, tokenHash), isNull(deviceCredentials.revokedAt)));

	return row ?? null;
}
