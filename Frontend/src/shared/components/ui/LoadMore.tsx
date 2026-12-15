/**
 * Shared "Load More" pagination for card grids. Labels are pre-translated
 * strings containing `{shown}`, `{total}` and `{count}` placeholders.
 */
export function LoadMore({
  shown,
  total,
  step,
  onLoadMore,
  showingLabel,
  loadMoreLabel,
}: {
  shown: number;
  total: number;
  step: number;
  onLoadMore: () => void;
  showingLabel: string;
  loadMoreLabel: string;
}) {
  const remaining = total - shown;
  if (remaining <= 0) return null;
  return (
    <div className="load-more">
      <p className="load-more__count">
        {showingLabel.replace('{shown}', String(shown)).replace('{total}', String(total))}
      </p>
      <button onClick={onLoadMore} className="btn btn--secondary load-more__btn">
        {loadMoreLabel.replace('{count}', String(Math.min(remaining, step)))}
      </button>
    </div>
  );
}
