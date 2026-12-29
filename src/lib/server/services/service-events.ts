import { and, count, desc, eq, type SQL } from 'drizzle-orm';
import { db } from '../db';
import { assets, serviceEvents, tickets } from '../db/schema';
import type { CreateServiceEventInput, ServiceType } from '../validation/service-event';

export interface ListServiceEventsFilters {
	branchId?: number;
	assetId?: number;
	ticketId?: number;
	technicianId?: number;
	eventType?: ServiceType;
	page?: number;
	limit?: number;
}

export async function listServiceEvents(filters?: ListServiceEventsFilters) {
	const page = Math.max(1, filters?.page ?? 1);
	const limit = Math.min(100, Math.max(1, filters?.limit ?? 20));
	const offset = (page - 1) * limit;

	const conditions: SQL[] = [];
	if (filters?.branchId !== undefined) {
		conditions.push(eq(assets.branchId, filters.branchId));
	}
	if (filters?.assetId !== undefined) {
		conditions.push(eq(serviceEvents.assetId, filters.assetId));
	}
	if (filters?.ticketId !== undefined) {
		conditions.push(eq(serviceEvents.ticketId, filters.ticketId));
	}
	if (filters?.technicianId !== undefined) {
		conditions.push(eq(serviceEvents.technicianId, filters.technicianId));
	}
	if (filters?.eventType !== undefined) {
		conditions.push(eq(serviceEvents.eventType, filters.eventType));
	}

	const whereClause = conditions.length > 0 ? and(...conditions) : undefined;

	const [items, totalResult] = await Promise.all([
		db
			.select({
				id: serviceEvents.id,
				assetId: serviceEvents.assetId,
				branchId: assets.branchId,
				assetTag: assets.assetTag,
				ticketId: serviceEvents.ticketId,
				technicianId: serviceEvents.technicianId,
				eventType: serviceEvents.eventType,
				notes: serviceEvents.notes,
				performedAt: serviceEvents.performedAt,
				recordedAt: serviceEvents.recordedAt
			})
			.from(serviceEvents)
			.innerJoin(assets, eq(serviceEvents.assetId, assets.assetId))
			.where(whereClause)
			.orderBy(desc(serviceEvents.performedAt), desc(serviceEvents.id))
			.limit(limit)
			.offset(offset),
		db
			.select({ total: count() })
			.from(serviceEvents)
			.innerJoin(assets, eq(serviceEvents.assetId, assets.assetId))
			.where(whereClause)
	]);

	return {
		items,
		total: totalResult[0]?.total ?? 0,
		page,
		limit
	};
}

export async function getServiceEventById(id: number) {
	const [row] = await db
		.select({
			id: serviceEvents.id,
			assetId: serviceEvents.assetId,
			branchId: assets.branchId,
			assetTag: assets.assetTag,
			ticketId: serviceEvents.ticketId,
			technicianId: serviceEvents.technicianId,
			eventType: serviceEvents.eventType,
			notes: serviceEvents.notes,
			performedAt: serviceEvents.performedAt,
			recordedAt: serviceEvents.recordedAt
		})
		.from(serviceEvents)
		.innerJoin(assets, eq(serviceEvents.assetId, assets.assetId))
		.where(eq(serviceEvents.id, id));

	return row ?? null;
}

export async function createServiceEvent(actorId: number, input: CreateServiceEventInput) {
	if (input.ticketId !== undefined && input.ticketId !== null) {
		const [ticket] = await db
			.select({ id: tickets.id, assetId: tickets.assetId })
			.from(tickets)
			.where(eq(tickets.id, input.ticketId));

		if (!ticket) {
			return { error: 'TICKET_NOT_FOUND' as const, data: null };
		}
		if (ticket.assetId !== input.assetId) {
			return { error: 'TICKET_ASSET_MISMATCH' as const, data: null };
		}
	}

	const [created] = await db
		.insert(serviceEvents)
		.values({
			assetId: input.assetId,
			ticketId: input.ticketId ?? null,
			technicianId: input.technicianId ?? actorId,
			eventType: input.eventType,
			notes: input.notes,
			performedAt: input.performedAt ?? new Date()
		})
		.returning();

	return { error: null, data: created };
}
