import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createServiceEventSchema } from '../validation/service-event';
import { addTicketEventSchema, createTicketSchema } from '../validation/ticket';

const { mockReturning, mockInsert, mockLimit, mockOrderBy, mockWhere, mockSelect } = vi.hoisted(
	() => {
		const returning = vi.fn();
		const values = vi.fn(() => ({ returning }));
		const insert = vi.fn(() => ({ values }));

		const limit = vi.fn();
		const orderBy = vi.fn(() => ({ limit }));
		const where = vi.fn();
		const innerJoin = vi.fn(() => ({ where }));
		const from = vi.fn(() => ({ where, innerJoin }));
		const select = vi.fn(() => ({ from }));

		return {
			mockReturning: returning,
			mockInsert: insert,
			mockLimit: limit,
			mockOrderBy: orderBy,
			mockWhere: where,
			mockSelect: select
		};
	}
);

vi.mock('../db', () => ({
	db: {
		insert: mockInsert,
		select: mockSelect,
		transaction: vi.fn(async (fn: (tx: { insert: typeof mockInsert }) => Promise<unknown>) =>
			fn({ insert: mockInsert })
		)
	}
}));

import { createServiceEvent } from './service-events';
import { createTicket, getTicketById, getTicketStatus } from './tickets';

describe('Milestone 5: Ticket & Service Event validation', () => {
	it('validates createTicketSchema and prevents appending "opened" via addTicketEventSchema', () => {
		const valid = createTicketSchema.parse({
			assetId: 1,
			issue: 'Monitor flickering'
		});
		expect(valid.priority).toBe('normal');

		expect(addTicketEventSchema.safeParse({ eventType: 'opened' }).success).toBe(false);
		expect(
			addTicketEventSchema.safeParse({ eventType: 'in_progress', note: 'Working' }).success
		).toBe(true);
		expect(
			createServiceEventSchema.safeParse({
				assetId: 1,
				eventType: 'repair',
				notes: 'Replaced cable'
			}).success
		).toBe(true);
	});
});

describe('Milestone 5: Tickets & Service Events services', () => {
	beforeEach(() => {
		vi.clearAllMocks();
		mockWhere.mockImplementation(() => ({ orderBy: mockOrderBy }));
	});

	it('creates ticket and initial opened event inside a transaction', async () => {
		mockReturning
			.mockResolvedValueOnce([
				{ id: 7, assetId: 1, reporterId: 2, issue: 'No boot', priority: 'high' }
			])
			.mockResolvedValueOnce([{ id: 100, ticketId: 7, actorId: 2, eventType: 'opened' }]);

		const result = await createTicket(2, {
			assetId: 1,
			issue: 'No boot',
			priority: 'high',
			note: 'Urgent'
		});

		expect(mockInsert).toHaveBeenCalledTimes(2);
		expect(result.status).toBe('opened');
		expect(result.events).toHaveLength(1);
		expect(result.events[0]?.eventType).toBe('opened');
	});

	it('derives latest status ignoring comment events', async () => {
		mockLimit.mockResolvedValueOnce([{ eventType: 'resolved' }]);
		const status = await getTicketStatus(7);
		expect(status).toBe('resolved');

		mockWhere
			.mockResolvedValueOnce([
				{
					id: 7,
					assetId: 1,
					branchId: 1,
					assetTag: 'IT-GRH-001',
					reporterId: 2,
					assigneeId: 3,
					issue: 'No boot',
					priority: 'high',
					createdAt: new Date()
				}
			])
			.mockReturnValueOnce({
				orderBy: vi.fn().mockResolvedValueOnce([
					{ id: 1, eventType: 'opened' },
					{ id: 2, eventType: 'in_progress' },
					{ id: 3, eventType: 'comment' }
				])
			});

		const ticket = await getTicketById(7);
		expect(ticket?.status).toBe('in_progress');
		expect(ticket?.events).toHaveLength(3);
	});

	it('enforces matching (assetId, ticketId) before recording service events', async () => {
		mockWhere.mockResolvedValueOnce([]);
		const notFound = await createServiceEvent(3, {
			assetId: 1,
			ticketId: 999,
			eventType: 'diagnosis',
			notes: 'Checked'
		});
		expect(notFound).toEqual({ error: 'TICKET_NOT_FOUND', data: null });

		mockWhere.mockResolvedValueOnce([{ id: 7, assetId: 2 }]);
		const mismatch = await createServiceEvent(3, {
			assetId: 1,
			ticketId: 7,
			eventType: 'repair',
			notes: 'Wrong asset'
		});
		expect(mismatch).toEqual({ error: 'TICKET_ASSET_MISMATCH', data: null });

		mockWhere.mockResolvedValueOnce([{ id: 7, assetId: 1 }]);
		mockReturning.mockResolvedValueOnce([{ id: 55, assetId: 1, ticketId: 7, eventType: 'repair' }]);
		const created = await createServiceEvent(3, {
			assetId: 1,
			ticketId: 7,
			eventType: 'repair',
			notes: 'Replaced SSD'
		});
		expect(created).toEqual({
			error: null,
			data: { id: 55, assetId: 1, ticketId: 7, eventType: 'repair' }
		});
	});
});
