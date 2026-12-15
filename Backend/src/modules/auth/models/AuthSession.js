import { Schema, model } from 'mongoose';

/** One independently revocable login session for an Employee account. */
const authSessionSchema = new Schema({
  sessionId: { type: String, required: true, immutable: true },
  employeeId: { type: Schema.Types.ObjectId, ref: 'Employee', required: true, immutable: true },
  principalType: { type: String, enum: ['employee'], required: true, immutable: true },
  companyId: { type: Schema.Types.ObjectId, ref: 'Company', default: null, immutable: true },
  sessionVersion: { type: Number, required: true, min: 0, immutable: true },
  issuedAt: { type: Date, required: true, immutable: true },
  expiresAt: { type: Date, required: true, immutable: true },
  revokedAt: { type: Date, default: null },
  revocationReason: { type: String, default: null, maxlength: 64 },
}, {
  collection: 'authsessions',
  versionKey: false,
  strict: true,
  timestamps: false,
});

authSessionSchema.index({ sessionId: 1 }, { unique: true, name: 'uq_authsessions_sessionId' });
authSessionSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0, name: 'ttl_authsessions_expiresAt' });
authSessionSchema.index(
  { employeeId: 1, sessionVersion: 1, revokedAt: 1, expiresAt: 1 },
  { name: 'ix_authsessions_active_owner' },
);

const AuthSession = model('AuthSession', authSessionSchema);

export async function ensureAuthSessionIndexes() {
  await AuthSession.collection.createIndex(
    { sessionId: 1 },
    { unique: true, name: 'uq_authsessions_sessionId' },
  );
  await AuthSession.collection.createIndex(
    { expiresAt: 1 },
    { expireAfterSeconds: 0, name: 'ttl_authsessions_expiresAt' },
  );
  await AuthSession.collection.createIndex(
    { employeeId: 1, sessionVersion: 1, revokedAt: 1, expiresAt: 1 },
    { name: 'ix_authsessions_active_owner' },
  );
}

export default AuthSession;
