# Frontend Baseline Report

- **Date:** 2026-11-08
- **Workspace:** `E:\Web\AVENTRA\Frontend`
- **Mode:** Diagnostic only. This run did not change application source, configuration, or dependencies.
- **Purpose:** Record the current toolchain, dependency, and hotspot state before the refactoring tasks proceed.

## Environment

| Item | Value |
|---|---|
| Node.js | `v24.18.0` |
| npm | `11.16.0` |
| Platform | Windows, PowerShell 5.1 |
| Working directory | `E:\Web\AVENTRA\Frontend` |
| Source files scanned | 511 TypeScript/JavaScript files |
| Source tree files | 591 total: 266 `.tsx`, 245 `.ts`, 70 `.css`, 10 other assets |
| TypeScript config | `tsconfig.json` and `tsconfig.node.json` exist from CFG-01 |
| Vite aliases | Not configured |

## Command Results

### `node --version`

- **Exit code:** `0`
- **stdout:** `v24.18.0`
- **stderr:** *(empty)*

### `npm --version`

- **Exit code:** `0`
- **stdout:** `11.16.0`
- **stderr:** *(empty)*

### `npm run build`

- **Exit code:** `1`

**stdout:**

```text
> frontend@0.0.0 build
> vite build

vite v8.3.6 building client environment for production...
transforming...
✓ 1 modules transformed.
```

**stderr** (key lines; ANSI colors and PowerShell native-command wrapper removed, stack truncated):

```text
✗ Build failed in 202ms
error during build:
Build failed with 1 error:

[plugin vite:build-html] E:/Web/AVENTRA/Frontend/index.html
Error: Failed to resolve /src/main.jsx from E:/Web/AVENTRA/Frontend/index.html
    at file:///E:/Web/AVENTRA/Frontend/node_modules/vite/dist/node/chunks/node.js:31867:64
    at async Promise.all (index 0)
    at async TransformPluginContextImpl.handler
(file:///E:/Web/AVENTRA/Frontend/node_modules/vite/dist/node/chunks/node.js:31964:5)
    ...
```

**Verbatim build error:**

```text
[plugin vite:build-html] E:/Web/AVENTRA/Frontend/index.html
Error: Failed to resolve /src/main.jsx from E:/Web/AVENTRA/Frontend/index.html
```

**Cause:** `index.html` loads `/src/main.jsx`, which does not exist. The actual bootstrap is `src/app/main.tsx`.

### `npm run lint`

- **Exit code:** `0`

**stdout:**

```text
> frontend@0.0.0 lint
> eslint .

```

**stderr:** *(empty)*

**This is a false pass.** `eslint.config.js` only matches `**/*.{js,jsx}`. There are zero `.js`/`.jsx` files under `src/`; all application code is `.ts`/`.tsx`. No application source was linted.

### `npm test`

- **Exit code:** `1`
- **stdout:** *(empty)*
- **stderr** (PowerShell native-command wrapper removed):

```text
npm error Missing script: "test"
npm error
npm error To see a list of scripts, run:
npm error   npm run
npm error A complete log of this run can be found in:
C:\Users\MD\AppData\Local\npm-cache\_logs\2026-11-08T03_49_30_937Z-debug-0.log
```

There is no `test` script in `package.json`, no Vitest configuration, and no test runner dependency, despite 65 test files and a test setup file at `src/shared/test/setup.ts`.

## Dependency Gap

### Declared dependencies

| Package | Version |
|---|---|
| `react` | `^19.3.1` |
| `react-dom` | `^19.3.1` |

### Declared devDependencies

| Package | Version |
|---|---|
| `@eslint/js` | `^10.0.1` |
| `@types/react` | `^19.3.0` |
| `@types/react-dom` | `^19.3.0` |
| `@vitejs/plugin-react` | `^6.1.2` |
| `eslint` | `^10.14.0` |
| `eslint-plugin-react-hooks` | `^7.1.1` |
| `eslint-plugin-react-refresh` | `^0.5.7` |
| `globals` | `^17.13.0` |
| `vite` | `^8.3.6` |

The source imports 13 bare packages. Two are declared (`react` with 185 imports and `react-dom` with 16); 11 are undeclared.

### Imported but undeclared

Counts are import-specifier occurrences found by parsing all 511 TypeScript/JavaScript files with Babel. There were 0 parse errors. Relative imports and the `@/` / `@shared/` aliases are excluded.

| Package | Imports | Example | Category |
|---|---:|---|---|
| `@reduxjs/toolkit` | 50 | `src/features/airlines/airlinesSlice.ts` | Runtime |
| `react-redux` | 16 | `src/app/main.tsx` | Runtime |
| `react-router-dom` | 76 | `src/app/App.tsx` | Runtime |
| `recharts` | 5 | `src/features/dashboard/components/DashboardCharts.tsx` | Runtime |
| `qrcode` | 2 | `src/features/invoices/components/BookingVoucherDocument.tsx` | Runtime |
| `xlsx` | 9 | `src/shared/utils/documents/excel.ts` | Runtime |
| `lodash.debounce` | 1 | `src/shared/components/ui/useMonthSwipe.ts` | Runtime |
| `vitest` | 65 | `src/features/__tests__/crudParity.test.ts` | Test |
| `@testing-library/react` | 13 | `src/features/bookings/components/__tests__/BookingForm.test.tsx` | Test |
| `@testing-library/user-event` | 4 | `src/features/bookings/components/__tests__/BookingForm.test.tsx` | Test |
| `@testing-library/jest-dom` | 1 | `src/shared/test/setup.ts` | Test |

### Attention packages from the task list

| Package | Declared | Imports | Result |
|---|---|---:|---|
| `@reduxjs/toolkit` | No | 50 | Undeclared, used heavily for slices and RTK Query. |
| `react-redux` | No | 16 | Undeclared, used by the app bootstrap and containers. |
| `react-router-dom` | No | 76 | Undeclared, used by routing in `App.tsx`. |
| `recharts` | No | 5 | Undeclared, used by dashboard, hotel, superadmin, and shared charts. |
| `zod` | No | 0 | **Not imported anywhere under `src/`.** Only appears as a transitive entry in `package-lock.json` (lines 1227, 2453, 2473). |
| `qrcode` | No | 2 | Undeclared, used by the voucher document. |
| `xlsx` | No | 9 | Undeclared, used by spreadsheet export utilities, including dynamic imports. |
| `lodash.debounce` | No | 1 | Undeclared, used by `useMonthSwipe`. |

### Alias and resolution gap

- `@/` imports: **1,959** occurrences.
- `@shared/` imports: **18** occurrences, reaching into `Backend/shared`.
- TypeScript resolves both aliases through `tsconfig.json` from CFG-01.
- `vite.config.js` still defines no aliases, so the bundler cannot resolve either alias after the entrypoint is fixed.

## Hotspot Inventory

Line counts use PowerShell `[System.IO.File]::ReadAllLines().Count`.

### Path corrections

| Earlier path | Actual path | Lines |
|---|---|---:|
| `src/features/home/home.css` | **Not found** | — |
| `src/features/home/...` | `src/shared/components/layout/home.css` | 2,970 |
| `src/features/bookings/bookings.css` | **Not found** | — |
| `src/features/bookings/...` | `src/features/bookings/components/bookings.css` | 2,574 |
| `src/features/bookings/bookingsPage.css` | **Not found** | — |
| `src/features/bookings/...` | `src/features/bookings/pages/bookingsPage.css` | 1,897 |

### Verified hotspots

| File | Lines |
|---|---:|
| `src/shared/components/layout/home.css` | 2,970 |
| `src/features/bookings/components/bookings.css` | 2,574 |
| `src/features/bookings/pages/bookingsPage.css` | 1,897 |
| `src/features/superadmin/pages/SuperAdminAgenciesPage.tsx` | 1,187 |
| `src/features/superadmin/pages/SuperAdminAnnouncementsPage.tsx` | 1,075 |
| `src/features/clients/pages/ClientProfilePage.tsx` | 1,028 |
| `src/shared/store/cloudSync.ts` | 1,018 |
| `src/features/employees/pages/EmployeeProfilePage.tsx` | 960 |
| `src/features/superadmin/pages/SuperAdminOverviewPage.tsx` | 939 |
| `src/features/superadmin/pages/SuperAdminCompaniesPage.tsx` | 921 |

## Recommended Order

1. **Restore a truthful build (M0).**
   - CFG-01 already added `tsconfig.json` and `tsconfig.node.json`. Pin TypeScript 5.9.x while `baseUrl` is used, or remove `baseUrl` before moving to TypeScript 7.
   - Change `index.html` to load `/src/app/main.tsx` instead of `/src/main.jsx`.
   - Add matching Vite aliases for `@/` and `@shared/`; TypeScript resolves them but Vite does not.
   - Declare the seven missing runtime packages and the missing test/TypeScript tooling.
   - Configure Vitest with jsdom and `src/shared/test/setup.ts`.
   - Make ESLint match `.ts` and `.tsx`; today it inspects no application source.

2. **Create guardrails (M1).**
   - Establish the test harness and triage the existing 65 test files.
   - Add characterization tests for the store, persistence, hydration, payload order, and reset scope.
   - Add the English/Arabic i18n parity check.
   - Add import-boundary rules, the environment contract, CI, and a real README.

3. **Decompose state and structure (M2).**
   - Split `cloudSync.ts` behind a facade, then introduce the sync registry.
   - Decompose `store.ts` into reducer registration and middleware modules.
   - Consolidate duplicate components and split the oversized pages.
   - Normalize the two RTK Query APIs and document reset semantics.

4. **Polish UI, CSS, and docs (M3).**
   - Accessibility pass on shared primitives, form validation, async states, and route-level Suspense.
   - Split the three CSS monoliths using their actual paths listed above.
   - Establish design tokens and CSS ownership, then write the ADRs.

**Do not start with UI or CSS work.** Until the build, typecheck, lint, and test loop is restored, changes cannot be verified.
