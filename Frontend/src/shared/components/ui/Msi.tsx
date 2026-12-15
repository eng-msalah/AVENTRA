import type { CSSProperties } from 'react';
import { iconMap } from './iconMap';

type MsiProps = {
  name: string;
  size?: number | null;
  cls?: string;
  style?: CSSProperties;
  includeDataIcon?: boolean;
};

export function Msi({
  name,
  size,
  cls,
  style,
  includeDataIcon = true,
}: MsiProps) {
  const Icon = iconMap[name] ?? iconMap.help;

  return (
    <Icon
      className={`app-icon${cls ? ` ${cls}` : ''}`}
      data-size={size ?? undefined}
      data-icon={includeDataIcon ? name : undefined}
      style={style}
      aria-hidden="true"
      focusable="false"
    />
  );
}

export function MsiWithoutDataIcon(props: Omit<MsiProps, 'includeDataIcon'>) {
  return <Msi {...props} includeDataIcon={false} />;
}
