// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import type { ReactNode } from 'react';
import RevenueAreaChart from '../RevenueAreaChart';

const tickState = vi.hoisted(() => ({
  x: 0 as number | string,
  xY: 0 as number | string,
  xLabel: 'Jan',
  y: 0 as number | string,
  yValue: 0,
}));

vi.mock('recharts', () => ({
  Area: () => null,
  AreaChart: ({ children }: { children: ReactNode }) => <svg>{children}</svg>,
  CartesianGrid: () => null,
  Customized: () => null,
  ResponsiveContainer: ({ children }: { children: ReactNode }) => (
    <div data-testid="responsive-chart">{children}</div>
  ),
  Tooltip: () => null,
  XAxis: ({ tick }: {
    tick?: (props: { x: number | string; y: number | string; payload: { value: string } }) => ReactNode;
  }) => typeof tick === 'function'
    ? <g data-testid="x-axis-tick">{tick({ x: tickState.x, y: tickState.xY, payload: { value: tickState.xLabel } })}</g>
    : null,
  YAxis: ({ tick }: {
    tick?: (props: { x: number | string; y: number | string; payload: { value: number } }) => ReactNode;
  }) => typeof tick === 'function'
    ? <g data-testid="y-axis-tick">{tick({ x: 0, y: tickState.y, payload: { value: tickState.yValue } })}</g>
    : null,
}));

afterEach(() => {
  cleanup();
  tickState.x = 0;
  tickState.xY = 0;
  tickState.xLabel = 'Jan';
  tickState.y = 0;
  tickState.yValue = 0;
});

function renderChart(compact = false) {
  return render(
    <RevenueAreaChart
      data={[{ key: '2026-01', label: 'January', value: 25, bookings: 2 }]}
      compact={compact}
      t={(key) => key}
      yAxisFormatter={(value) => `revenue-${value}`}
    />,
  );
}

describe('RevenueAreaChart tick coordinates', () => {
  it('renders numeric coordinates, labels, and a responsive chart container', () => {
    tickState.x = 14;
    tickState.xY = 28;
    tickState.y = 42;
    tickState.yValue = 25;
    renderChart();

    expect(screen.getByTestId('responsive-chart')).toBeInTheDocument();
    expect(screen.getByText('Jan')).toHaveAttribute('x', '14');
    expect(screen.getByText('Jan')).toHaveAttribute('y', '28');
    expect(screen.getByText('revenue-25')).toHaveAttribute('y', '42');
  });

  it('normalizes numeric string coordinates and preserves zero values', () => {
    tickState.x = '0';
    tickState.xY = '34';
    tickState.y = '0';
    tickState.yValue = 0;
    renderChart(true);

    expect(screen.getByText('Jan')).toHaveAttribute('x', '0');
    expect(screen.getByText('Jan')).toHaveAttribute('y', '34');
    expect(screen.getByText('Jan')).toHaveAttribute('font-size', '10');
    expect(screen.getByText('revenue-0')).toHaveAttribute('y', '0');
  });

  it('omits ticks with nonnumeric coordinates instead of emitting invalid SVG positions', () => {
    tickState.x = 'not-a-number';
    tickState.y = '12px';
    renderChart();

    expect(screen.queryByText('Jan')).toBeNull();
    expect(screen.queryByText('revenue-0')).toBeNull();
  });
});
