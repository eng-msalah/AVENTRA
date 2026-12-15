/**
 * Application constants (environment-independent).
 *
 * Infrastructure defaults live in config/database.js and config/httpLimits.js;
 * environment-derived values are parsed in config/env.js with their schema in
 * config/envSchema.js. Nothing here may depend on process.env.
 */

export const API = {
  // Pagination
  DEFAULT_PAGE_SIZE: 20,
  MAX_PAGE_SIZE: 100,

  // Rate limiting
  RATE_LIMIT_WINDOW_MS: 15 * 60 * 1000, // 15 minutes
  LOGIN_RATE_LIMIT_WINDOW_MS: 15 * 60 * 1000, // 15 minutes

  ALLOWED_IMAGE_TYPES: ['image/jpeg', 'image/png', 'image/webp', 'image/gif'],
};

export const AUTH = {
  // Authentication
  BCRYPT_ROUNDS: 10,

  // Password requirements
  MIN_PASSWORD_LENGTH: 8,
  MAX_PASSWORD_LENGTH: 128,

  // Session
  SESSION_SECRET_LENGTH: 48,

  // Login account roles. Fixed two-tier model:
  //   admin  — full access to everything
  //   staff  — SalesPerson: sees/edits/deletes only records they are
  //            responsible for (bookedById / createdById = own Employee id)
  // Any other value is treated as `staff` (fail-closed) at runtime.
  // Accounts are created by an admin within their own company.
  ROLES: ['admin', 'staff'],

  // Platform-level role, OUTSIDE the per-company model. A superadmin belongs
  // to no company, cannot log into the tenant app, and manages companies via
  // the Super Admin panel (/api/superadmin). Never accept this role from the
  // regular admin create/update-user routes — use ALL_ROLES only for
  // platform-level validation.
  SUPERADMIN_ROLE: 'superadmin',
  ALL_ROLES: ['admin', 'staff', 'superadmin'],
};

export const HTTP = {
  // Status codes
  STATUS_OK: 200,
  STATUS_CREATED: 201,
  STATUS_BAD_REQUEST: 400,
  STATUS_UNAUTHORIZED: 401,
  STATUS_FORBIDDEN: 403,
  STATUS_NOT_FOUND: 404,
  STATUS_CONFLICT: 409,
  STATUS_UNPROCESSABLE_ENTITY: 422,
  STATUS_INTERNAL_ERROR: 500,
  STATUS_SERVICE_UNAVAILABLE: 503,

  // Headers
  HEADERS: {
    CONTENT_TYPE: 'Content-Type',
    AUTHORIZATION: 'Authorization',
    CORS_ORIGIN: 'Access-Control-Allow-Origin',
  },
};

export const VALIDATION = {
  // Email validation
  EMAIL_REGEX: /^[^\s@]+@[^\s@]+\.[^\s@]+$/,

  // MongoDB ObjectId
  OBJECTID_REGEX: /^[0-9a-f]{24}$/i,

  // Field constraints
  MAX_STRING_LENGTH: 10000,
  MAX_NAME_LENGTH: 255,
  MAX_EMAIL_LENGTH: 255,
  MAX_PHONE_LENGTH: 20,
  MAX_URL_LENGTH: 2048,
};

export const MESSAGES = {
  // Error messages
  ERRORS: {
    INVALID_INPUT: 'Invalid input provided',
    MISSING_FIELD: 'Missing required field',
    UNAUTHORIZED: 'Unauthorized access',
    FORBIDDEN: 'Forbidden access',
    NOT_FOUND: 'Resource not found',
    CONFLICT: 'Resource conflict',
    INTERNAL_ERROR: 'Internal server error',
    SERVICE_UNAVAILABLE: 'Service temporarily unavailable',
    RATE_LIMIT_EXCEEDED: 'Too many requests. Please try again later.',
    INVALID_CREDENTIALS: 'Invalid email or password',
    USER_EXISTS: 'User with this email already exists',
    INVALID_TOKEN: 'Invalid or expired token',
    INVALID_ID: 'Invalid resource ID',
    REFERENCE_EXISTS: 'Cannot delete: resource is referenced elsewhere',
  },

  // Success messages
  SUCCESS: {
    CREATED: 'Resource created successfully',
    UPDATED: 'Resource updated successfully',
    DELETED: 'Resource deleted successfully',
    LOGIN: 'Login successful',
    LOGOUT: 'Logout successful',
  },
};

export const TENANT = {
  /**
   * Fixed ObjectId anchoring the original "SilverTours" tenant. The migrations
   * (migrations/company-backfill-*) stamp every pre-existing document with
   * this company id; reruns are idempotent thanks to the stable anchor.
   */
  DEFAULT_COMPANY_ID: '000000000000000000000010',
  DEFAULT_COMPANY_NAME: 'SilverTours',
};

export const COLLECTIONS = {
  COMPANIES: 'companies',
  BOOKINGS: 'bookings',
  TRANSFERS: 'transfers',
  CARS: 'cars',
  PROVIDERS: 'providers',
  EXCURSIONS: 'excursions',
  AIRLINES: 'airlines',
  FLIGHTS: 'flights',
  CLIENTS: 'clients',
  HOTELS: 'hotels',
  EMPLOYEES: 'employees',
  CITIES: 'cities',
  SETTINGS: 'settings',
  SAVED_VALUES: 'savedValues',
  MESSAGES_TEMPLATE: 'messageTemplates',
};

export default {
  API,
  AUTH,
  HTTP,
  VALIDATION,
  MESSAGES,
  TENANT,
  COLLECTIONS,
};
