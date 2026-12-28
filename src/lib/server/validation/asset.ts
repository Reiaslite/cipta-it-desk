import { z } from 'zod';
import { assetStatus } from '../db/schema';

export const assetStatusSchema = z.enum(assetStatus.enumValues);

export const createAssetSchema = z.object({
	assetTag: z
		.string()
		.trim()
		.min(2, 'Asset tag must be at least 2 characters')
		.max(50, 'Asset tag must be at most 50 characters')
		.transform((v) => v.toUpperCase()),
	branchId: z.number().int().positive(),
	assignedTo: z.number().int().positive().nullable().optional(),
	locationNote: z.string().trim().max(255).nullable().optional(),
	status: assetStatusSchema.optional().default('active')
});

export const updateAssetSchema = z
	.object({
		assetTag: z
			.string()
			.trim()
			.min(2)
			.max(50)
			.transform((v) => v.toUpperCase())
			.optional(),
		branchId: z.number().int().positive().optional(),
		assignedTo: z.number().int().positive().nullable().optional(),
		locationNote: z.string().trim().max(255).nullable().optional(),
		status: assetStatusSchema.optional()
	})
	.refine((data) => Object.keys(data).length > 0, {
		message: 'At least one field is required'
	});

export const assignAssetSchema = z.object({
	assignedTo: z.number().int().positive().nullable()
});

export type AssetStatus = z.infer<typeof assetStatusSchema>;
export type CreateAssetInput = z.infer<typeof createAssetSchema>;
export type UpdateAssetInput = z.infer<typeof updateAssetSchema>;
export type AssignAssetInput = z.infer<typeof assignAssetSchema>;
