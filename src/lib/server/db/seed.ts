import { randomBytes, scryptSync } from "crypto";
import { drizzle } from "drizzle-orm/postgres-js";
import { eq } from "drizzle-orm";
import postgres from "postgres";
import { branch, stockLocations, users } from './schema.ts';

if (!process.env.DATABASE_URL) {
    throw new Error('No database URL found')
};

const client = postgres(process.env.DATABASE_URL);
const db = drizzle(client);

function hashPassword(password: string): string {
    const salt = randomBytes(16).toString('hex');
    const hash = scryptSync(password, salt, 64).toString('hex');
    return `${salt}:${hash}`;
}

const BRANCHES = [
    { code: 'GRH', name: 'Cipta Graha', isActive: true },
    { code: 'OL', name: 'Cipta Online', isActive: true },
    { code: 'CG', name: 'Cipta Digital', isActive: true },
    { code: 'GLH', name: 'Cipta Galuh', isActive: true },
    { code: 'PWK', name: 'Cipta Purwakarta', isActive: true },
    { code: 'CJ', name: 'Cipta Cianjur', isActive: true }
] as const;

async function seed() {
    // 1. Branches
    await db
        .insert(branch)
        .values([...BRANCHES])
        .onConflictDoNothing({ target: branch.code });

    const [hq] = await db.select().from(branch).where(eq(branch.code, 'GRH'));
    if (!hq) throw new Error('Failed to resolve GRH (Cipta Graha) branch');

    // 2. Users
    await db
        .insert(users)
        .values({
            branchId: hq.branchId,
            fullName: 'Admin',
            username: 'admin',
            passwordHash: hashPassword(process.env.ADMIN_PASSWORD ?? 'your_password'),
            role: 'super_admin',
            isActive: true
        })
        .onConflictDoNothing({ target: users.username });

    // 3. Stock Locations
    await db
        .insert(stockLocations)
        .values({
            branchId: hq.branchId,
            name: 'IT Storage'
        })
        .onConflictDoNothing({ target: [stockLocations.branchId, stockLocations.name] });

    console.log('Seed Completed.');
}

try {
    await seed();
} catch (error) {
    console.error('Seeding failed:', error);
    process.exitCode = 1;
} finally {
    await client.end();
}