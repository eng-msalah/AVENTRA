import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import Sparkline from '../components/Sparkline';

const implementations = [
  ['system health', 40],
  ['audit log', 40],
  ['announcements', 36],
] as const;

describe('superadmin sparkline rendering characterization', () => {
  for (const [page, height] of implementations) {
    it(`${page} keeps its rendered markup`, () => {
      const html = renderToStaticMarkup(
        <Sparkline values={[0, 10, 5]} tone="primary" height={height} />,
      )
        .replace(/\s+/g, ' ')
        .trim();
      expect(html).toMatchSnapshot();
    });
  }
});
