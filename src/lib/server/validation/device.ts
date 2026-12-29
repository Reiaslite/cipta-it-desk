import z from 'zod';

export const issueCredentialSchema = z.object({
	assetId: z.number().int().positive()
});

export type IssueCredentialInput = z.infer<typeof issueCredentialSchema>;

export const createDeviceReportSchema = z.object({
	reportId: z.uuid(),
	collectedAt: z.coerce.date(),
	hostname: z.string().trim().max(255).nullable().optional(),
	osName: z.string().trim().max(100).nullable().optional(),
	osVersion: z.string().trim().max(100).nullable().optional(),
	cpuModel: z.string().trim().max(255).nullable().optional(),
	totalRamBytes: z.number().int().nonnegative().nullable().optional(),
	systemDriveFreeBytes: z.number().int().nonnegative().nullable().optional(),
	diskHealth: z.string().trim().max(100).nullable().optional(),
	hardwareDetails: z.record(z.string(), z.unknown()).optional().default({})
});

export const listDeviceReportsQuerySchema = z.object({
	assetId: z.coerce.number().int().positive().optional(),
	page: z.coerce.number().int().positive().optional().default(1),
	limit: z.coerce.number().int().positive().max(100).optional().default(20)
});

export type CreateDeviceReportInput = z.infer<typeof createDeviceReportSchema>;
