import { z } from 'zod';
import { userRole } from '../db/schema';

export const userRoleSchema = z.enum(userRole.enumValues);

export const createUserSchema = z.object({
	branchId: z.number().int().positive(),
	username: z
		.string()
		.trim()
		.min(3, 'Username must be at least 3 characters')
		.max(50, 'Username must be at most 50 characters')
		.transform((v) => v.toLowerCase()),
	password: z.string().min(6, 'Password must be at least 6 characters').max(128),
	fullName: z.string().trim().min(2, 'Full name is required').max(100),
	role: userRoleSchema.optional().default('sales'),
	isActive: z.boolean().optional().default(true)
});

export const updateUserSchema = z
	.object({
		branchId: z.number().int().positive().optional(),
		fullName: z.string().trim().min(2).max(100).optional(),
		role: userRoleSchema.optional(),
		isActive: z.boolean().optional()
	})
	.refine((data) => Object.keys(data).length > 0, {
		message: 'At least one field is required'
	});

export const resetPasswordSchema = z.object({
	password: z.string().min(6, 'Password must be at least 6 characters').max(128)
});

export type CreateUserInput = z.infer<typeof createUserSchema>;
export type UpdateUserInput = z.infer<typeof updateUserSchema>;
export type ResetPasswordInput = z.infer<typeof resetPasswordSchema>;
