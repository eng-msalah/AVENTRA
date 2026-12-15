import { describe, expect, it } from 'vitest';
import {
  emailAction,
  externalAction,
  resolveFaqActions,
  whatsappAction,
} from '../faqActions';

describe('FAQ CTA destinations', () => {
  it('fails closed when no public destinations are configured', () => {
    expect(resolveFaqActions()).toEqual({
      supportEmail: { kind: 'unavailable' },
      supportWhatsapp: { kind: 'unavailable' },
      handbook: { kind: 'unavailable' },
      apiDocs: { kind: 'unavailable' },
      sla: { kind: 'internal', href: '/sla' },
    });
  });

  it('builds a mailto link only from a valid configured email', () => {
    expect(emailAction(' ops@aviora.test ')).toEqual({
      kind: 'email',
      href: 'mailto:ops@aviora.test',
    });
    expect(emailAction('not-an-email')).toEqual({ kind: 'unavailable' });
    expect(emailAction('')).toEqual({ kind: 'unavailable' });
  });

  it('normalizes a configured WhatsApp number and rejects unsafe values', () => {
    expect(whatsappAction('+20 (100) 000-0000')).toEqual({
      kind: 'external',
      href: 'https://wa.me/201000000000',
    });
    expect(whatsappAction('1234567')).toEqual({ kind: 'unavailable' });
    expect(whatsappAction('call 201000000000')).toEqual({ kind: 'unavailable' });
    expect(whatsappAction('1234567890123456')).toEqual({ kind: 'unavailable' });
  });

  it('accepts HTTPS and root-relative resources but rejects unsafe schemes', () => {
    expect(externalAction('https://docs.aviora.test/api')).toEqual({
      kind: 'external',
      href: 'https://docs.aviora.test/api',
    });
    expect(externalAction('/files/handbook.pdf')).toEqual({
      kind: 'internal',
      href: '/files/handbook.pdf',
    });
    expect(externalAction('http://docs.aviora.test/api')).toEqual({ kind: 'unavailable' });
    expect(externalAction('javascript:alert(1)')).toEqual({ kind: 'unavailable' });
    expect(externalAction('//evil.example/docs')).toEqual({ kind: 'unavailable' });
    expect(externalAction('/\\evil.example')).toEqual({ kind: 'unavailable' });
  });
});
