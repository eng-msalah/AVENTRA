import Company from '../../companies/models/Company.js';
import Subscription from '../../subscriptions/models/Subscription.js';

/** Derives real historical events from companies + subscriptions (chronological). */
export async function deriveHistoricalEvents() {
  const events = [];
  const [companies, subscriptions] = await Promise.all([
    Company.find({}).sort({ createdAt: 1 }).lean(),
    Subscription.find({}).lean(),
  ]);

  const nameByCompany = new Map(companies.map((c) => [String(c._id), c.name]));

  for (const company of companies) {
    const ref = String(company._id);
    const created = company.createdAt || null;
    if (created) {
      events.push({
        timestamp: created,
        action: 'company.created',
        severity: 'system',
        actor: { name: 'system', email: '', role: 'system' },
        target: { kind: 'company', label: company.name, ref },
        detail: `Tenant onboarded â€” ${company.name}`,
        meta: { name: company.name, active: company.active !== false },
      });
      if (company.updatedAt && company.updatedAt !== created) {
        events.push({
          timestamp: company.updatedAt,
          action: 'company.updated',
          severity: 'system',
          actor: { name: 'system', email: '', role: 'system' },
          target: { kind: 'company', label: company.name, ref },
          detail: `Tenant record updated â€” ${company.name}`,
          meta: { name: company.name },
        });
      }
    }
  }

  for (const sub of subscriptions) {
    const ref = String(sub.companyId);
    const label = nameByCompany.get(ref) || ref;
    if (sub.subscribedAt) {
      events.push({
        timestamp: sub.subscribedAt,
        action: 'subscription.subscribed',
        severity: 'elevated',
        actor: { name: '', email: '', role: 'system' },
        target: { kind: 'subscription', label, ref },
        detail: `Subscribed ${label} â€” ${sub.plan || 'Standard'} plan`,
        meta: {
          plan: sub.plan,
          price: sub.price,
          currency: sub.currency,
          paymentMethod: sub.paymentMethod,
          paymentStatus: sub.paymentStatus,
          expiresAt: sub.expiresAt,
        },
      });
    }
    for (const renewal of sub.renewals || []) {
      if (!renewal.renewedAt) continue;
      const by = renewal.by || '';
      events.push({
        timestamp: renewal.renewedAt,
        action: 'subscription.renewed',
        severity: 'elevated',
        actor: { name: by, email: by, role: by ? 'superadmin' : 'system' },
        target: { kind: 'subscription', label, ref },
        detail: `Renewed ${label} â€” +${renewal.quantity ?? 1} ${renewal.period || 'month'}${
          renewal.amount ? ` · ${renewal.amount} ${sub.currency || ''}`.trim() : ''
        }`,
        meta: {
          period: renewal.period,
          quantity: renewal.quantity,
          from: renewal.from,
          to: renewal.to,
          amount: renewal.amount,
          paymentReference: renewal.paymentReference,
        },
      });
    }
  }

  return events
    .filter((e) => e.timestamp)
    .sort((a, b) => a.timestamp.localeCompare(b.timestamp));
}
