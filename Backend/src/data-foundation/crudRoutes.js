import { Router } from 'express';
import { COLLECTION_NAMES } from './references.js';
import { requireAuth } from '../http/middleware/auth.js';
import { createCrudHelpers } from './crudService.js';
import { createCrudController } from './crudController.js';

/**
 * Generic REST router for one collection, mounted at /api/<collection>.
 * MERN Stack Architecture - MongoDB, Express, React, Node.js
 *
 *   GET    /            list (all docs, or ?ids=<comma-separated 24-hex>)
 *                        API-001: opt-in pagination via ?limit & ?skip (or
 *                        ?cursor=<_id>). No params / ?limit=0 / ?all=true →
 *                        the full list (unchanged, backward compatible); any
 *                        ?limit is capped at MAX_PAGE_SIZE. When a page is
 *                        requested the response adds a `page` descriptor.
 *   GET    /:id         single document
 *   POST   /            create one document or an array (upsert by _id when given)
 *   PUT    /:id         replace/upsert a document by id
 *   PATCH  /:id         partial update
 *   DELETE /:id         hard delete, refused (409) while references exist
 *   DELETE /:id?archive=true   soft delete (sets archived: true) instead
 *
 * All routes require a valid JWT Bearer token (strict 401 semantics).
 * Authentication via MongoDB-backed JWT sessions (see modules/auth/routes/authRoutes.js).
 *
 * Fixed two-tier authorization (Admin vs SalesPerson), enforced server-side:
 *
 *   mode 'scoped'    — records carry an owner reference (ownerField). Sales
 *                      persons list/read only their own docs (when scopeReads)
 *                      and may create/update/delete only their own; any other
 *                      write target is rejected with 403. Ownership cannot be
 *                      reassigned by a salesperson (forced back to self).
 *   mode 'reference' — shared lookup data. Readable by every signed-in user;
 *                      ALL writes are admin-only (403 for everyone else).
 *
 * Request parsing, authorization and response shaping live in
 * crudController.js; per-collection business logic lives in crudService.js.
 */
export function createCrudRouter(
  collectionName,
  {
    model,
    afterSave,
    afterCreate,
    afterDelete,
    beforeSave,
    access,
    serialize,
    uniqueNumber,
    uniqueEntity,
    validateInput,
  },
) {
  if (!COLLECTION_NAMES.includes(collectionName)) {
    throw new Error(`Unknown collection for CRUD: ${collectionName}`);
  }
  const router = Router();

  const mode = access?.mode || 'reference';
  const ownerField = access?.ownerField || null;
  const ownerNameField = access?.ownerNameField || null;
  const scopeReads = access?.scopeReads !== false;

  /**
   * Optional server-side data-integrity guards (see data-foundation/referenceNumbers.js
   * and data-foundation/uniqueness.js):
   *   uniqueNumber   — { field, kind } for collections whose reference number
   *                    must be unique per tenant (bookings, transfers, ...).
   *   uniqueEntity   — sliceKey ('hotels' | 'cities' | 'airlines' | 'providers')
   *                    enforcing slug-normalized per-tenant uniqueness.
   */
  const numberCfg = uniqueNumber || null;
  const entityKey = uniqueEntity || null;

  // Per-collection business logic (tenant/ownership filters, integrity guards,
  // validated upsert writer) lives in data-foundation/crudService.js.
  const helpers = createCrudHelpers({
    model,
    collectionName,
    mode,
    ownerField,
    ownerNameField,
    scopeReads,
    numberCfg,
    entityKey,
    validateInput,
    beforeSave,
  });

  const controller = createCrudController({
    collectionName,
    mode,
    scopeReads,
    afterSave,
    afterCreate,
    afterDelete,
    beforeSave,
    serialize,
    validateInput,
    helpers,
  });

  router.use(requireAuth());

  router.get('/', controller.list);
  router.get('/:id', controller.getOne);
  router.post('/', controller.create);
  router.put('/:id', controller.replace);
  router.patch('/:id', controller.patch);
  router.delete('/:id', controller.remove);

  return router;
}
