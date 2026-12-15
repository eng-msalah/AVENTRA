import type { CaseReducer, PayloadAction } from '@reduxjs/toolkit';
import { generateReferenceNumber } from '@/shared/utils/ids/referenceNumbers';
import type { ReferenceKind } from '@/shared/utils/ids/referenceNumbers';
import { loadServiceReferenceNumbers } from '@/shared/utils/storage';

/**
 * ARCH-002: shared CRUD reducer factory.
 *
 * Every crud-list slice in this app (bookings, transfers, cars, providers,
 * excursions, airlines, flights, inquiries, clients, hotels, employees, cities,
 * emailTemplates) hand-rolled the same five-to-six reducers. This factory emits
 * the identical reducers so each slice keeps its public surface (action names,
 * payload shapes, state key, camelCase creators) while deleting the
 * duplication.
 *
 * It deliberately returns a plain `reducers` object — NOT a finished slice — so
 * feature slices that own extra reducers (cars' operational costs, transfers'
 * `detachCar`, inquiries' status helpers) can spread it into their own
 * `createSlice` and keep their extras untouched.
 *
 * Behaviour is byte-for-byte compatible with the legacy slices:
 *  - add inserts at the FRONT (`unshift`) unless `addTo: 'back'` (cities).
 *  - reference-number slices (bookings/transfers/excursions/flights) skip
 *    generation when the number field is already set, otherwise seed from the
 *    live list + `loadServiceReferenceNumbers()`.
 *  - `archive`/`restore` mutate `archived` + `updatedAt` in place; inquiries'
 *    legacy `touch()` replacement is deep-equal to this mutation.
 *  - cities has no archive/restore and guards `hydrate` with `Array.isArray`.
 */

/** Shared shape of every entity managed by the CRUD slices. */
export interface CrudEntity {
  _id: string;
  archived?: boolean;
  updatedAt?: string;
}

/** `{ [stateKey]: T[] }` — the state shape every crud slice uses. */
export type CrudState<K extends string, T> = { [P in K]: T[] };

/** Precise action-creator/reducer surface emitted by the factory. */
export type CrudReducers<
  K extends string,
  C extends string,
  T extends CrudEntity,
  WithArchive extends boolean,
> = {
  [P in `add${C}`]: CaseReducer<CrudState<K, T>, PayloadAction<T>>;
} & {
  [P in `update${C}`]: CaseReducer<CrudState<K, T>, PayloadAction<T>>;
} & {
  [P in `delete${C}`]: CaseReducer<CrudState<K, T>, PayloadAction<string>>;
} & {
  [P in `hydrate${Capitalize<K>}`]: CaseReducer<CrudState<K, T>, PayloadAction<T[]>>;
} & (WithArchive extends true
  ? {
      [P in `archive${C}`]: CaseReducer<CrudState<K, T>, PayloadAction<string>>;
    } & {
      [P in `restore${C}`]: CaseReducer<CrudState<K, T>, PayloadAction<string>>;
    }
  : // eslint-disable-next-line @typescript-eslint/no-empty-object-type
    {});

export interface CrudConfig<
  T extends CrudEntity,
  K extends string,
  C extends string,
  WithArchive extends boolean = true,
> {
  /** State key / slice name (plural), e.g. `bookings`. */
  key: K;
  /** PascalCase singular used to build action names, e.g. `Booking`. */
  singular: C;
  /** Insert position for `add`. Defaults to `'front'` (`unshift`). */
  addTo?: 'front' | 'back';
  /** Emit `archive*`/`restore*` reducers. Defaults to `true`. */
  withArchive?: WithArchive;
  /** Ignore a non-array `hydrate` payload (cities). Defaults to `false`. */
  hydrateGuard?: boolean;
  /** Auto-generate the entity's reference number on add when absent. */
  reference?: { field: keyof T & string; kind: ReferenceKind };
}

function capitalize(value: string): string {
  return value.charAt(0).toUpperCase() + value.slice(1);
}

export function createCrudReducers<
  T extends CrudEntity,
  K extends string,
  C extends string,
  WithArchive extends boolean = true,
>(config: CrudConfig<T, K, C, WithArchive>): CrudReducers<K, C, T, WithArchive> {
  const {
    key,
    singular,
    addTo = 'front',
    withArchive = true,
    hydrateGuard = false,
    reference,
  } = config;
  const appended = addTo === 'back';

  const reducers: Record<string, (state: any, action: any) => void> = {
    [`add${singular}`]: (state, action) => {
      const list: T[] = state[key];
      if (reference) {
        const item = action.payload as T & Record<string, unknown>;
        if (item[reference.field]) {
          if (appended) list.push(action.payload);
          else list.unshift(action.payload);
          return;
        }
        const existing = [
          ...list
            .map((row) => row[reference.field] as string | undefined)
            .filter((n): n is string => !!n),
          ...loadServiceReferenceNumbers(),
        ];
        const next = {
          ...action.payload,
          [reference.field]: generateReferenceNumber(reference.kind, existing),
        } as T;
        if (appended) list.push(next);
        else list.unshift(next);
        return;
      }
      if (appended) list.push(action.payload);
      else list.unshift(action.payload);
    },
    [`update${singular}`]: (state, action) => {
      const list: T[] = state[key];
      const index = list.findIndex((row) => row._id === action.payload._id);
      if (index !== -1) list[index] = action.payload;
    },
    [`delete${singular}`]: (state, action) => {
      const list: T[] = state[key];
      state[key] = list.filter((row) => row._id !== action.payload);
    },
    [`hydrate${capitalize(key)}`]: (state, action) => {
      if (hydrateGuard && !Array.isArray(action.payload)) return;
      state[key] = action.payload;
    },
  };

  if (withArchive) {
    reducers[`archive${singular}`] = (state, action) => {
      const row: T | undefined = state[key].find((r: T) => r._id === action.payload);
      if (!row) return;
      row.archived = true;
      row.updatedAt = new Date().toISOString();
    };
    reducers[`restore${singular}`] = (state, action) => {
      const row: T | undefined = state[key].find((r: T) => r._id === action.payload);
      if (!row) return;
      row.archived = false;
      row.updatedAt = new Date().toISOString();
    };
  }

  return reducers as unknown as CrudReducers<K, C, T, WithArchive>;
}
