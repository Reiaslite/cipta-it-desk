import { z } from 'zod';
import { serviceType } from '../db/schema';

export const serviceTypeSchema = z.enum(serviceType.enumValues);

export const createServiceEventSchema = z.object({
	assetId: z.number().int().positive(),
	ticketId: z.number().int().positive().nullable().optional(),
	technicianId: z.number().int().positive().optional(),
	eventType: serviceTypeSchema,
	notes: z.string().trim().min(2, 'Service notes are required').max(2000),
	performedAt: z.coerce.date().optional()
});

export const listServiceEventsQuerySchema = z.object({
	branchId: z.coerce.number().int().positive().optional(),
	assetId: z.coerce.number().int().positive().optional(),
	ticketId: z.coerce.number().int().positive().optional(),
	technicianId: z.coerce.number().int().positive().optional(),
	eventType: serviceTypeSchema.optional(),
	page: z.coerce.number().int().positive().optional().default(1),
	limit: z.coerce.number().int().positive().max(100).optional().default(20)
});

export type ServiceType = z.infer<typeof serviceTypeSchema>;
export type CreateServiceEventInput = z.infer<typeof createServiceEventSchema>;
