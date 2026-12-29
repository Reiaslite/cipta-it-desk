import { createHash, randomBytes } from 'crypto';
import { deviceCredentials, deviceReports } from '../db/schema';
import { db } from '../db';
import { and, count, desc, eq, isNull } from 'drizzle-orm';
import type { CreateDeviceReportInput } from '../validation/device';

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

export async function ingestDeviceReport(assetId: number, input: CreateDeviceReportInput) {
	const [inserted] = await db
		.insert(deviceReports)
		.values({
			reportId: input.reportId,
			assetId,
			collectedAt: input.collectedAt,
			hostname: input.hostname ?? null,
			osName: input.osName ?? null,
			osVersion: input.osVersion ?? null,
			cpuModel: input.cpuModel ?? null,
			totalRamBytes: input.totalRamBytes ?? null,
			systemDriveFreeBytes: input.systemDriveFreeBytes ?? null,
			diskHealth: input.diskHealth ?? null,
			hardwareDetails: input.hardwareDetails
		})
		.onConflictDoNothing({ target: [deviceReports.reportId] })
		.returning();

	if (inserted) {
		return { created: true as const, conflictAsset: false as const, report: inserted };
	}

	const [existing] = await db
		.select()
		.from(deviceReports)
		.where(eq(deviceReports.reportId, input.reportId));

	if (existing && existing.assetId !== assetId) {
		return { created: false as const, conflictAsset: true as const, report: null };
	}

	return { created: false as const, conflictAsset: false as const, report: existing ?? null };
}

export async function listDeviceReports(filters?: {
	assetId?: number;
	page?: number;
	limit?: number;
}) {
	const page = Math.max(1, filters?.page ?? 1);
	const limit = Math.min(100, Math.max(1, filters?.limit ?? 20));
	const offset = (page - 1) * limit;

	const whereClause =
		filters?.assetId !== undefined ? eq(deviceReports.assetId, filters.assetId) : undefined;

	const [items, totalResult] = await Promise.all([
		db
			.select()
			.from(deviceReports)
			.where(whereClause)
			.orderBy(desc(deviceReports.collectedAt))
			.limit(limit)
			.offset(offset),
		db.select({ total: count() }).from(deviceReports).where(whereClause)
	]);

	return {
		items,
		total: totalResult[0]?.total ?? 0,
		page,
		limit
	};
}
