import { z } from 'zod';
import { movementType } from '../db/schema';

export const movementTypeSchema = z.enum(movementType.enumValues);

// Products
export const createProductSchema = z.object({
	sku: z
		.string()
		.trim()
		.min(2, 'SKU must be at least 2 characters')
		.max(64)
		.transform((v) => v.toUpperCase()),
	name: z.string().trim().min(2, 'Product name is required').max(150),
	baseUnit: z.string().trim().min(1, 'Base unit is required').max(32),
	trackSerial: z.boolean().optional().default(false),
	isActive: z.boolean().optional().default(true)
});

export const updateProductSchema = z
	.object({
		sku: z
			.string()
			.trim()
			.min(2)
			.max(64)
			.transform((v) => v.toUpperCase())
			.optional(),
		name: z.string().trim().min(2).max(150).optional(),
		baseUnit: z.string().trim().min(1).max(32).optional(),
		trackSerial: z.boolean().optional(),
		isActive: z.boolean().optional()
	})
	.refine((data) => Object.keys(data).length > 0, {
		message: 'At least one field is required'
	});

// Vendors
export const createVendorSchema = z.object({
	name: z.string().trim().min(2, 'Vendor name is required').max(150)
});

export const updateVendorSchema = createVendorSchema;

// Stock Locations
export const createStockLocationSchema = z.object({
	branchId: z.number().int().positive(),
	name: z.string().trim().min(2, 'Location name is required').max(100)
});

export const updateStockLocationSchema = z
	.object({
		branchId: z.number().int().positive().optional(),
		name: z.string().trim().min(2).max(100).optional()
	})
	.refine((data) => Object.keys(data).length > 0, {
		message: 'At least one field is required'
	});

// Stock Levels
export const upsertStockLevelSchema = z.object({
	locationId: z.number().int().positive(),
	productId: z.number().int().positive(),
	reorderAt: z.coerce.number().min(0, 'reorderAt must be >= 0')
});

// Stock Receipts
export const stockReceiptLineInputSchema = z.object({
	productId: z.number().int().positive(),
	quantity: z.coerce.number().positive('Quantity must be greater than 0'),
	unitCost: z.coerce.number().min(0, 'Unit cost must be >= 0').nullable().optional(),
	warrantyMonths: z.number().int().min(0, 'Warranty months must be >= 0').nullable().optional()
});

export const createStockReceiptSchema = z.object({
	vendorId: z.number().int().positive().nullable().optional(),
	invoiceRef: z.string().trim().max(100).nullable().optional(),
	receivedOn: z.iso.date('receivedOn must be YYYY-MM-DD'),
	currencyCode: z
		.string()
		.trim()
		.transform((v) => v.toUpperCase())
		.refine((v) => /^[A-Z]{3}$/.test(v), 'currencyCode must be a 3-letter ISO code')
		.optional()
		.default('IDR'),
	toLocationId: z.number().int().positive(),
	lines: z.array(stockReceiptLineInputSchema).min(1, 'At least one receipt line is required')
});

// Stock Movements
export const createStockMovementSchema = z
	.object({
		receiptLineId: z.number().int().positive(),
		movementType: movementTypeSchema,
		fromLocationId: z.number().int().positive().nullable().optional(),
		toLocationId: z.number().int().positive().nullable().optional(),
		serviceEventId: z.number().int().positive().nullable().optional(),
		quantity: z.coerce.number().positive('Quantity must be greater than 0'),
		note: z.string().trim().max(1000).nullable().optional(),
		installPart: z.boolean().optional().default(false),
		serialNumber: z.string().trim().max(100).nullable().optional()
	})
	.superRefine((data, ctx) => {
		const fromId = data.fromLocationId ?? null;
		const toId = data.toLocationId ?? null;
		const serviceId = data.serviceEventId ?? null;
		const note = data.note ?? null;

		switch (data.movementType) {
			case 'transfer':
				if (fromId === null) {
					ctx.addIssue({
						code: 'custom',
						path: ['fromLocationId'],
						message: 'fromLocationId is required for transfer'
					});
				}
				if (toId === null) {
					ctx.addIssue({
						code: 'custom',
						path: ['toLocationId'],
						message: 'toLocationId is required for transfer'
					});
				}
				if (fromId !== null && toId !== null && fromId === toId) {
					ctx.addIssue({
						code: 'custom',
						path: ['toLocationId'],
						message: 'toLocationId must differ from fromLocationId'
					});
				}
				break;

			case 'issue':
				if (fromId === null) {
					ctx.addIssue({
						code: 'custom',
						path: ['fromLocationId'],
						message: 'fromLocationId is required for issue'
					});
				}
				if (toId !== null) {
					ctx.addIssue({
						code: 'custom',
						path: ['toLocationId'],
						message: 'toLocationId must be null for issue'
					});
				}
				if (serviceId === null) {
					ctx.addIssue({
						code: 'custom',
						path: ['serviceEventId'],
						message: 'serviceEventId is required for issue'
					});
				}
				break;

			case 'adjustment':
				if ((fromId === null && toId === null) || (fromId !== null && toId !== null)) {
					ctx.addIssue({
						code: 'custom',
						path: ['fromLocationId'],
						message: 'Exactly one of fromLocationId or toLocationId must be set for adjustment'
					});
				}
				if (!note) {
					ctx.addIssue({
						code: 'custom',
						path: ['note'],
						message: 'note is required for adjustment'
					});
				}
				break;

			case 'receipt':
			case 'return':
				if (fromId !== null) {
					ctx.addIssue({
						code: 'custom',
						path: ['fromLocationId'],
						message: `fromLocationId must be null for ${data.movementType}`
					});
				}
				if (toId === null) {
					ctx.addIssue({
						code: 'custom',
						path: ['toLocationId'],
						message: `toLocationId is required for ${data.movementType}`
					});
				}
				break;
		}
	});

export const removeAssetPartSchema = z.object({
	removedByServiceEventId: z.number().int().positive()
});

export const paginationQuerySchema = z.object({
	page: z.coerce.number().int().positive().optional().default(1),
	limit: z.coerce.number().int().positive().max(100).optional().default(20)
});

export const listStockBalancesQuerySchema = paginationQuerySchema.extend({
	branchId: z.coerce.number().int().positive().optional(),
	locationId: z.coerce.number().int().positive().optional(),
	productId: z.coerce.number().int().positive().optional(),
	lowStockOnly: z
		.enum(['true', 'false'])
		.optional()
		.transform((v) => v === 'true')
});

export const listStockMovementsQuerySchema = paginationQuerySchema.extend({
	locationId: z.coerce.number().int().positive().optional(),
	productId: z.coerce.number().int().positive().optional(),
	receiptLineId: z.coerce.number().int().positive().optional(),
	serviceEventId: z.coerce.number().int().positive().optional(),
	movementType: movementTypeSchema.optional()
});

export type MovementType = z.infer<typeof movementTypeSchema>;
export type CreateProductInput = z.infer<typeof createProductSchema>;
export type UpdateProductInput = z.infer<typeof updateProductSchema>;
export type CreateVendorInput = z.infer<typeof createVendorSchema>;
export type CreateStockLocationInput = z.infer<typeof createStockLocationSchema>;
export type UpdateStockLocationInput = z.infer<typeof updateStockLocationSchema>;
export type UpsertStockLevelInput = z.infer<typeof upsertStockLevelSchema>;
export type CreateStockReceiptInput = z.infer<typeof createStockReceiptSchema>;
export type CreateStockMovementInput = z.infer<typeof createStockMovementSchema>;
