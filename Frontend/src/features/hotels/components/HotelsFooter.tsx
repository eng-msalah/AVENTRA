import { useI18n } from '@/shared/hooks/useI18n';
import { formatNumber } from '@/shared/utils/format';

interface HotelsFooterProps {
  hotelsCount: number;
  totalRoomTypes: number;
}

export function HotelsFooter({ hotelsCount, totalRoomTypes }: HotelsFooterProps) {
  const { t } = useI18n();

  return (
    <div className="htl-foot">
      <div className="htl-foot__l">
        <span className="htl-foot__stat htl-foot__ok">
          <span className="htl-foot__dot" aria-hidden="true" />
          {t('hotels.ops.foot.live')}
        </span>
        <span>•</span>
        <span className="htl-foot__stat">
          {t('hotels.ops.foot.hotels')}:{' '}
          <span className="htl-foot__p">{formatNumber(hotelsCount, 0)}</span>
        </span>
        <span>•</span>
        <span className="htl-foot__stat">
          {t('hotels.ops.foot.roomTypes')}:{' '}
          <span className="htl-foot__s">{formatNumber(totalRoomTypes, 0)}</span>
        </span>
      </div>
      <div className="htl-foot__r">{t('hotels.ops.foot.right')}</div>
    </div>
  );
}
