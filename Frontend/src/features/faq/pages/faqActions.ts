import { EMAIL_RE } from '@shared/validation/booking-rules.js';

/** Destination rendered by one of the public FAQ support/resource CTAs. */
export type FaqAction =
  | { kind: 'internal'; href: string }
  | { kind: 'external'; href: string }
  | { kind: 'email'; href: string }
  | { kind: 'unavailable' };

export type FaqActionConfig = {
  supportEmail?: string;
  supportWhatsapp?: string;
  handbookUrl?: string;
  apiDocsUrl?: string;
};

export type FaqActions = {
  supportEmail: FaqAction;
  supportWhatsapp: FaqAction;
  handbook: FaqAction;
  apiDocs: FaqAction;
  sla: FaqAction;
};

const UNAVAILABLE: FaqAction = { kind: 'unavailable' };
const SLA_ACTION: FaqAction = { kind: 'internal', href: '/sla' };

/**
 * Public CTA destinations are configuration, never invented in the page.
 * Blank or malformed values fail closed so a deployment can never render a
 * button that looks live but has nowhere to go.
 */
export function resolveFaqActions(config: FaqActionConfig = {}): FaqActions {
  return {
    supportEmail: emailAction(config.supportEmail),
    supportWhatsapp: whatsappAction(config.supportWhatsapp),
    handbook: externalAction(config.handbookUrl),
    apiDocs: externalAction(config.apiDocsUrl),
    sla: SLA_ACTION,
  };
}

export function emailAction(raw: string | undefined): FaqAction {
  const value = raw?.trim() ?? '';
  return EMAIL_RE.test(value) ? { kind: 'email', href: `mailto:${value}` } : UNAVAILABLE;
}

export function whatsappAction(raw: string | undefined): FaqAction {
  const value = raw?.trim() ?? '';
  if (!value || !/^[+\d\s().-]+$/.test(value)) return UNAVAILABLE;
  const digits = value.replace(/\D/g, '');
  if (digits.length < 8 || digits.length > 15) return UNAVAILABLE;
  return { kind: 'external', href: `https://wa.me/${digits}` };
}

export function externalAction(raw: string | undefined): FaqAction {
  const value = raw?.trim() ?? '';
  if (!value) return UNAVAILABLE;
  if (/^\/[^/]/.test(value) && !value.includes('\\')) {
    return { kind: 'internal', href: value };
  }
  try {
    const url = new URL(value);
    if (url.protocol === 'https:') return { kind: 'external', href: url.toString() };
  } catch {
    // Not an absolute URL; the CTA stays unavailable rather than guessing.
  }
  return UNAVAILABLE;
}
