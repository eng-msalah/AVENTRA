/** A public, signed-out page reachable from the shared header/footer nav. */
export type PublicNavItem = {
  path: string;
  labelKey: string;
};

/** Single source of truth for the public nav order.
 *
 *  Both the header and the footer render this list, and every entry also
 *  appears in the legal pages' own nav, so the chrome stays identical no
 *  matter which document you land on. Keep the paths in sync with the routes
 *  declared in `App.tsx`. */
export const PUBLIC_NAV: PublicNavItem[] = [
  { path: '/terms', labelKey: 'terms.footer.terms' },
  { path: '/privacy', labelKey: 'terms.footer.privacy' },
  { path: '/sla', labelKey: 'terms.footer.sla' },
  { path: '/dpa', labelKey: 'terms.header.dpa' },
  { path: '/faq', labelKey: 'faq.footer.faq' },
];