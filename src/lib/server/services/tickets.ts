import { and, asc, count, desc, eq, ne, sql, type SQL } from 'drizzle-orm';
import { db } from '../db';
import { assets, ticketEvents, tickets } from '../db/schema';
import type {
	AddTicketEventInput,
	CreateTicketInput,
	TicketPriority,
	TicketStatus
} from '../validation/ticket';

export interface ListTicketsFilters {
	branchId?: number;
	assetId?: number;
	assigneeId?: number;
	reporterId?: number;
	priority?: TicketPriority;
	status?: TicketStatus;
	page?: number;
	limit?: number;
}

const latestStatusSql = sql<TicketStatus>`coalesce((
	select ${ticketEvents.eventType}::text
	from ${ticketEvents}
	where ${ticketEvents.ticketId} = ${tickets.id}
		and ${ticketEvents.eventType} <> 'comment'
	order by ${ticketEvents.occurredAt} desc, ${ticketEvents.id} desc
	limit 1
), 'opened')`;

export async function getTicketStatus(ticketId: number): Promise<TicketStatus> {
	const [latest] = await db
		.select({ eventType: ticketEvents.eventType })
		.from(ticketEvents)
		.where(and(eq(ticketEvents.ticketId, ticketId), ne(ticketEvents.eventType, 'comment')))
		.orderBy(desc(ticketEvents.occurredAt), desc(ticketEvents.id))
		.limit(1);

	if (!latest || latest.eventType === 'comment') return 'opened';
	return latest.eventType;
}

export async function listTickets(filters?: ListTicketsFilters) {
	const page = Math.max(1, filters?.page ?? 1);
	const limit = Math.min(100, Math.max(1, filters?.limit ?? 20));
	const offset = (page - 1) * limit;

	const conditions: SQL[] = [];
	if (filters?.branchId !== undefined) {
		conditions.push(eq(assets.branchId, filters.branchId));
	}
	if (filters?.assetId !== undefined) {
		conditions.push(eq(tickets.assetId, filters.assetId));
	}
	if (filters?.assigneeId !== undefined) {
		conditions.push(eq(tickets.assigneeId, filters.assigneeId));
	}
	if (filters?.reporterId !== undefined) {
		conditions.push(eq(tickets.reporterId, filters.reporterId));
	}
	if (filters?.priority !== undefined) {
		conditions.push(eq(tickets.priority, filters.priority));
	}
	if (filters?.status !== undefined) {
		conditions.push(sql`${latestStatusSql} = ${filters.status}`);
	}

	const whereClause = conditions.length > 0 ? and(...conditions) : undefined;

	const [rows, totalResult] = await Promise.all([
		db
			.select({
				id: tickets.id,
				assetId: tickets.assetId,
				branchId: assets.branchId,
				assetTag: assets.assetTag,
				reporterId: tickets.reporterId,
				assigneeId: tickets.assigneeId,
				issue: tickets.issue,
				priority: tickets.priority,
				createdAt: tickets.createdAt,
				status: latestStatusSql
			})
			.from(tickets)
			.innerJoin(assets, eq(tickets.assetId, assets.assetId))
			.where(whereClause)
			.orderBy(desc(tickets.createdAt), desc(tickets.id))
			.limit(limit)
			.offset(offset),
		db
			.select({ total: count() })
			.from(tickets)
			.innerJoin(assets, eq(tickets.assetId, assets.assetId))
			.where(whereClause)
	]);

	return {
		items: rows,
		total: totalResult[0]?.total ?? 0,
		page,
		limit
	};
}

export async function getTicketById(ticketId: number) {
	const [ticket] = await db
		.select({
			id: tickets.id,
			assetId: tickets.assetId,
			branchId: assets.branchId,
			assetTag: assets.assetTag,
			reporterId: tickets.reporterId,
			assigneeId: tickets.assigneeId,
			issue: tickets.issue,
			priority: tickets.priority,
			createdAt: tickets.createdAt
		})
		.from(tickets)
		.innerJoin(assets, eq(tickets.assetId, assets.assetId))
		.where(eq(tickets.id, ticketId));

	if (!ticket) return null;

	const events = await db
		.select()
		.from(ticketEvents)
		.where(eq(ticketEvents.ticketId, ticketId))
		.orderBy(asc(ticketEvents.occurredAt), asc(ticketEvents.id));

	const latestStatusEvent = [...events].reverse().find((e) => e.eventType !== 'comment');
	const status: TicketStatus =
		latestStatusEvent && latestStatusEvent.eventType !== 'comment'
			? latestStatusEvent.eventType
			: 'opened';

	return {
		...ticket,
		status,
		events
	};
}

export async function createTicket(reporterId: number, input: CreateTicketInput) {
	return db.transaction(async (tx) => {
		const [created] = await tx
			.insert(tickets)
			.values({
				assetId: input.assetId,
				reporterId,
				issue: input.issue,
				priority: input.priority
			})
			.returning();

		const [initialEvent] = await tx
			.insert(ticketEvents)
			.values({
				ticketId: created.id,
				actorId: reporterId,
				eventType: 'opened',
				note: input.note ?? null
			})
			.returning();

		return {
			...created,
			status: 'opened' as const,
			events: [initialEvent]
		};
	});
}

export async function assignTicket(ticketId: number, assigneeId: number | null) {
	const [updated] = await db
		.update(tickets)
		.set({ assigneeId })
		.where(eq(tickets.id, ticketId))
		.returning();

	if (!updated) return null;

	const status = await getTicketStatus(ticketId);
	return { ...updated, status };
}

export async function appendTicketEvent(
	ticketId: number,
	actorId: number,
	input: AddTicketEventInput
) {
	const [existing] = await db
		.select({ id: tickets.id })
		.from(tickets)
		.where(eq(tickets.id, ticketId));

	if (!existing) return null;

	const [event] = await db
		.insert(ticketEvents)
		.values({
			ticketId,
			actorId,
			eventType: input.eventType,
			note: input.note ?? null
		})
		.returning();

	const status = await getTicketStatus(ticketId);
	return { event, status };
}
