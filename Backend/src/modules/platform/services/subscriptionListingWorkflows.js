import Company from '../../companies/models/Company.js';
import Subscription from '../../subscriptions/models/Subscription.js';

export class SubscriptionListingWorkflows {
  static async listSubscriptions() {
    const [companies, subs] = await Promise.all([
      Company.find({}).sort({ createdAt: -1 }).lean(),
      Subscription.find({}).sort({ subscribedAt: -1 }).lean(),
    ]);
    const byCompany = new Map(subs.map((s) => [String(s.companyId), s]));
    const now = Date.now();
    return companies.map((c) => {
      const sub = byCompany.get(String(c._id));
      return {
        companyId: String(c._id),
        companyName: c.name,
        logoText: c.logoText || '',
        companyActive: Boolean(c.active),
        ...(sub
          ? this.toSubscriptionRow(sub, c.name, now)
          : {
              plan: null,
              price: null,
              currency: null,
              subscribedAt: null,
              expiresAt: null,
              state: 'active',
              status: 'none',
              daysLeft: null,
              notes: null,
              paymentMethod: null,
              paymentStatus: null,
              userLimit: 0,
              renewals: [],
            }),
      };
    });
  }

  /**
   * Shapes one subscription document into the API row the Super Admin panel
   * renders, with the derived `status`/`daysLeft`. `company` may be a lean
   * doc, null, or a document with at least a `name`.
   */
  static toSubscriptionRow(sub, companyName, now = Date.now()) {
    const expiresAt = sub.expiresAt ?? null;
    let status = 'active';
    let daysLeft = null;
    if (sub.state === 'cancelled') {
      status = 'cancelled';
    } else if (sub.state === 'suspended') {
      status = 'suspended';
    } else if (expiresAt) {
      daysLeft = Math.floor((new Date(expiresAt).getTime() - now) / 86400000);
      status = daysLeft >= 0 ? 'active' : 'expired';
    }
    return {
      companyId: String(sub.companyId),
      companyName: companyName ?? null,
      plan: sub.plan ?? null,
      price: sub.price ?? null,
      currency: sub.currency ?? null,
      subscribedAt: sub.subscribedAt ?? null,
      expiresAt,
      state: sub.state || 'active',
      status,
      daysLeft,
      notes: sub.notes ?? null,
      paymentMethod: sub.paymentMethod ?? null,
      paymentStatus: sub.paymentStatus ?? null,
      userLimit: sub.userLimit ?? 0,
      renewals: sub.renewals ?? [],
    };
  }
}

export default SubscriptionListingWorkflows;
