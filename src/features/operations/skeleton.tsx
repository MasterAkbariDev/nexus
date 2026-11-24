type SkeletonLayout = 'summary' | 'rows' | 'board' | 'form';

export function WorkspaceSkeleton({
  layout = 'summary',
}: {
  layout?: SkeletonLayout;
}) {
  const visiblePanels =
    layout === 'board' ? 5 : layout === 'rows' ? 1 : layout === 'form' ? 2 : 4;
  return (
    <section className="skeleton-page" aria-busy="true">
      <span className="sr-only" role="status">
        <span data-ui-lang="en">Loading workspace…</span>
        <span data-ui-lang="fa">در حال بارگیری فضای کاری…</span>
      </span>
      <div aria-hidden="true">
        <div className="skeleton-heading">
          <i className="shimmer" />
          <i className="shimmer" />
        </div>
        {(layout === 'rows' || layout === 'board' || layout === 'summary') && (
          <div className="skeleton-filters">
            <i className="shimmer" />
            <i className="shimmer" />
          </div>
        )}
        <div className={'skeleton-layout skeleton-' + layout}>
          {Array.from({ length: visiblePanels }, (_, index) => (
            <div key={index} className="skeleton-panel">
              <i className="shimmer" />
              {Array.from(
                { length: layout === 'rows' ? 7 : layout === 'form' ? 3 : 2 },
                (_, row) => (
                  <i className="shimmer" key={row} />
                ),
              )}
            </div>
          ))}
        </div>
        {layout === 'summary' && (
          <div className="skeleton-layout skeleton-form">
            <div className="skeleton-chart shimmer" />
            <div className="skeleton-chart shimmer" />
          </div>
        )}
      </div>
    </section>
  );
}
