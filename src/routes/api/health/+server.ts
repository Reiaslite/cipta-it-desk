import type { RequestHandler } from '@sveltejs/kit';
import { sql } from 'drizzle-orm';
import { db } from '../../../lib/server/db';
import { fail, ok } from '../../../lib/server/http/response';

export const GET: RequestHandler = async () => {
	try {
		await db.execute(sql`SELECT 1`);
		return ok(
			{
				database: 'connected',
				timestamp: new Date().toISOString()
			},
			'Service is healthy'
		);
	} catch {
		return fail('Database connection failed', 503);
	}
};
