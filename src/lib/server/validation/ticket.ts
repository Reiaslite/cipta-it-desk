import { z } from 'zod';
import { ticketEventType, ticketPriority } from '../db/schema';

export const ticketPrioritySchema = z.enum(ticketPriority.enumValues);
export const ticketEventTypeSchema = z.enum(ticketEventType.enumValues);

export const ticketStatusEventValues = [
	'opened',
	'first_response',
	'in_progress',
	'resolved',
	'reopened'
] as const;
export const ticketStatusSchema = z.enum(ticketStatusEventValues);

export const createTicketSchema = z.object({
	assetId: z.number().int().positive(),
	issue: z.string().trim().min(3, 'Issue description is required').max(2000),
	priority: ticketPrioritySchema.optional().default('normal'),
	note: z.string().trim().max(1000).nullable().optional()
});

export const assignTicketSchema = z.object({
	assigneeId: z.number().int().positive().nullable()
});

export const addTicketEventSchema = z.object({
	eventType: z.enum(['first_response', 'in_progress', 'resolved', 'reopened', 'comment']),
	note: z.string().trim().max(1000).nullable().optional()
});

export const listTicketsQuerySchema = z.object({
	branchId: z.coerce.number().int().positive().optional(),
	assetId: z.coerce.number().int().positive().optional(),
	assigneeId: z.coerce.number().int().positive().optional(),
	reporterId: z.coerce.number().int().positive().optional(),
	priority: ticketPrioritySchema.optional(),
	status: ticketStatusSchema.optional(),
	page: z.coerce.number().int().positive().optional().default(1),
	limit: z.coerce.number().int().positive().max(100).optional().default(20)
});

export type TicketPriority = z.infer<typeof ticketPrioritySchema>;
export type TicketStatus = z.infer<typeof ticketStatusSchema>;
export type CreateTicketInput = z.infer<typeof createTicketSchema>;
export type AddTicketEventInput = z.infer<typeof addTicketEventSchema>;
