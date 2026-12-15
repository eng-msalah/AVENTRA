import { useMemo } from 'react';

type SparklineProps = {
  values: number[];
  tone: 'primary' | 'secondary';
  height?: number;
};

function buildPaths(values: number[], height: number) {
  const width = 200;
  const arr = values.length === 1 ? [values[0], values[0]] : values;
  if (arr.length < 2) {
    return {
      line: `M0 ${height / 2} L${width} ${height / 2}`,
      area: `M0 ${height / 2} L${width} ${height / 2} L${width} ${height} L0 ${height} Z`,
    };
  }
  let min = Math.min(...arr);
  let max = Math.max(...arr);
  if (max - min < 1e-6) {
    min -= 1;
    max += 1;
  }
  const span = max - min;
  const points = arr.map((value, index) => {
    const x = (index / (arr.length - 1)) * width;
    const y = height - ((value - min) / span) * (height - 8) - 4;
    return [x, y] as const;
  });
  const line = points
    .map(([x, y], index) => `${index === 0 ? 'M' : 'L'}${x.toFixed(1)} ${y.toFixed(1)}`)
    .join(' ');
  const last = points[points.length - 1];
  return { line, area: `${line} L${last[0].toFixed(1)} ${height} L0 ${height} Z` };
}

export default function Sparkline({ values, tone, height = 40 }: SparklineProps) {
  const paths = useMemo(() => buildPaths(values, height), [values, height]);

  return (
    <svg
      className={`sah-spark sah-spark--${tone}`}
      viewBox={`0 0 200 ${height}`}
      preserveAspectRatio="none"
      fill="none"
      aria-hidden="true"
    >
      <path d={paths.line} stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
      <path d={paths.area} fill="currentColor" fillOpacity="0.1" />
    </svg>
  );
}
