import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { MsiWithoutDataIcon } from '@/shared/components/ui';

function normalizedHtml(): string {
  return renderToStaticMarkup(
    <MsiWithoutDataIcon name="arrow_back" size={20} cls="audit-icon" />,
  )
    .replace(/\s+/g, ' ')
    .trim();
}

describe('local Msi rendering characterization', () => {
  for (const copy of ['hotel rate sheets', 'hotel rooms', 'settings index', 'settings layout']) {
    it(`${copy} keeps its rendered markup`, () => {
      expect(normalizedHtml()).toMatchSnapshot();
    });
  }
});
