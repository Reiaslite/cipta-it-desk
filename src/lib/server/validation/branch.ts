import z from 'zod';

export const createBranchSchema = z.object({
	code: z
		.string()
		.trim()
		.min(2, 'Code must be at least 2 characters')
		.max(16, 'Code must be at most 16 characters')
		.transform((v) => v.toUpperCase()),
	name: z.string().trim().min(2, 'Name is required').max(100),
	isActive: z.boolean().optional().default(true)
});

export const updateBranchSchema = z
	.object({
		code: z
			.string()
			.trim()
			.min(2)
			.max(16)
			.transform((v) => v.toUpperCase())
			.optional(),
		name: z.string().trim().min(2).max(100).optional(),
		isActive: z.boolean().optional()
	})
	.refine((data) => Object.keys(data).length > 0, {
		message: 'At least one field is required'
	});

export type createBranchSchema = z.infer<typeof createBranchSchema>;
export type updateBranchSchema = z.infer<typeof updateBranchSchema>;
