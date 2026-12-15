import Company from '../../companies/models/Company.js';
import Subscription from '../../subscriptions/models/Subscription.js';
import { ConflictError, NotFoundError } from '../../../errors/AppError.js';
import { addDuration, normalizeExpiryInput, editsStateToManual } from './superAdminHelpers.js';
import SubscriptionListingWorkflows from './subscriptionListingWorkflows.js';

export class SubscriptionLifecycleWorkflows {
  /**
   * Subscribes a company with a plan/price and a billing period. The expiry
   * is computed from now (`now + quantity` of `week | month | year`). A
   * company can only carry one subscription â€” use renewSubscription to extend
   * an existing one.
   */
  static async subscribeCompany(
    companyId,
    {
      plan = 'Standard',
      price = 0,
      currency = 'USD',
      period = 'month',
      quantity = 1,
      paymentMethod = '',
      paymentStatus = 'unpaid',
      userLimit = 0,
      notes = '',
    },
  ) {
    const company = await Company.findById(companyId).lean();
    if (!company) {
      throw new NotFoundError('Company', companyId);
    }
    const existing = await Subscription.findOne({ companyId }).lean();
    if (existing) {
      throw new ConflictError('This agency already has a subscription â€” renew it instead');
    }

    const now = new Date().toISOString();
    const expiresAt = addDuration(now, period, quantity);
    await Subscription.create({
      companyId,
      plan,
      price,
      currency,
      subscribedAt: now,
      expiresAt,
      state: '',
      notes,
      paymentMethod,
      paymentStatus,
      userLimit,
      renewals: [],
      createdAt: now,
      updatedAt: now,
    });
    return SubscriptionListingWorkflows.toSubscriptionRow(
      await Subscription.findOne({ companyId }).lean(),
      company.name,
    );
  }

  /**
   * Renews an agency's subscription, extending it by `quantity` periods of
   * `week | month | year`. An active subscription is extended from its current
   * expiry; an expired one is reactivated from today. Every renewal is pushed
   * onto `renewals` with a timestamp and the superadmin who performed it.
   * Optional `amount` / `paymentReference` are recorded on the renewal entry
   * so each transaction stays traceable.
   */
  static async renewSubscription(
    companyId,
    { period = 'month', quantity = 1, amount = 0, paymentReference = '', by = '' },
  ) {
    const subscription = await Subscription.findOne({ companyId });
    if (!subscription) {
      throw new NotFoundError('Subscription for company', companyId);
    }
    const company = await Company.findById(companyId).select('name').lean();

    const now = new Date().toISOString();
    const currentExpiry = subscription.expiresAt
      ? new Date(subscription.expiresAt).getTime()
      : 0;
    // Active subscriptions extend from their current expiry; lapsed ones are
    // reactivated from today.
    const base =
      currentExpiry > Date.now()
        ? subscription.expiresAt
        : now;

    const to = addDuration(base, period, quantity);
    subscription.expiresAt = to;
    subscription.updatedAt = now;
    subscription.renewals.push({
      period,
      quantity,
      from: base,
      to,
      amount: Number(amount) || 0,
      paymentReference: String(paymentReference || '') || '',
      renewedAt: now,
      by: by || '',
    });
    await subscription.save();

    return SubscriptionListingWorkflows.toSubscriptionRow(subscription, company?.name ?? null, Date.now());
  }

  /**
   * Updates any of an existing subscription's controllable fields: plan /
   * price / currency, a custom expiry date, the manual lifecycle `state`
   * ('' = active, 'suspended', 'cancelled'), payment details, the login
   * account cap and free-text notes. Only the fields present in `updates`
   * are touched.
   */
  static async updateSubscription(companyId, updates) {
    const subscription = await Subscription.findOne({ companyId });
    if (!subscription) {
      throw new NotFoundError('Subscription for company', companyId);
    }
    const company = await Company.findById(companyId).select('name').lean();

    if (updates.plan !== undefined) subscription.plan = String(updates.plan).trim() || 'Standard';
    if (updates.price !== undefined) subscription.price = Number(updates.price) || 0;
    if (updates.currency !== undefined) {
      subscription.currency = String(updates.currency).trim().toUpperCase() || 'USD';
    }
    if (updates.expiresAt !== undefined) {
      subscription.expiresAt = normalizeExpiryInput(updates.expiresAt);
    }
    if (updates.state !== undefined) {
      subscription.state = editsStateToManual(updates.state);
    }
    if (updates.paymentMethod !== undefined) {
      subscription.paymentMethod = String(updates.paymentMethod).trim();
    }
    if (updates.paymentStatus !== undefined) {
      subscription.paymentStatus = updates.paymentStatus;
    }
    if (updates.userLimit !== undefined) {
      subscription.userLimit = Math.max(0, Math.round(Number(updates.userLimit) || 0));
    }
    if (updates.notes !== undefined) subscription.notes = String(updates.notes).trim();
    subscription.updatedAt = new Date().toISOString();
    await subscription.save();

    return SubscriptionListingWorkflows.toSubscriptionRow(subscription, company?.name ?? null);
  }

  /** Permanently removes a company's subscription. */
  static async deleteSubscription(companyId) {
    const subscription = await Subscription.findOne({ companyId }).lean();
    if (!subscription) {
      throw new NotFoundError('Subscription for company', companyId);
    }
    await Subscription.deleteOne({ companyId });
    return { companyId: String(companyId) };
  }
}

export default SubscriptionLifecycleWorkflows;
