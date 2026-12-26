import type { RequestHandler } from '@sveltejs/kit';
import { sql } from 'drizzle-orm';
import { db } from '../../../lib/server/db';

export const GET: RequestHandler = async () => {
	try {
		await db.execute(sql`SELECT 1`);
		return Response.json({
			status: 'ok',
			database: 'connected',
			timestamp: new Date().toISOString(),
		});
	} catch {
		return Response.json(
			{
				status: 'error',
				database: 'disconnected',
				timestamp: new Date().toISOString()
			},
			{ status: 503 }
		);
	}
};
