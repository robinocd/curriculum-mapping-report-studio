interface CoverageProgressWidgetProps {
  scopeCount: number;
  mappedCount: number;
  partialCount: number;
  flaggedCount: number;
}

export function CoverageProgressWidget({
  scopeCount,
  mappedCount,
  partialCount,
  flaggedCount,
}: CoverageProgressWidgetProps) {
  const total = Math.max(1, scopeCount);
  const mappedPct = (mappedCount / total) * 100;
  const partialPct = (partialCount / total) * 100;
  const flaggedPct = (flaggedCount / total) * 100;

  return (
    <div>
      <div className="progress-stat-grid">
        <div className="progress-stat-col">
          <span className="progress-stat-label">
            <span className="progress-sq" style={{ background: '#9ca2ac' }} aria-hidden="true" />
            <span>Scope</span>
          </span>
          <span className="progress-stat-num">{scopeCount}</span>
        </div>
        <div className="progress-stat-col">
          <span className="progress-stat-label">
            <span className="progress-sq" style={{ background: '#10b981' }} aria-hidden="true" />
            <span>Mapped</span>
          </span>
          <span className="progress-stat-num">{mappedCount}</span>
        </div>
        <div className="progress-stat-col">
          <span className="progress-stat-label">
            <span className="progress-sq" style={{ background: '#f59e0b' }} aria-hidden="true" />
            <span>Flagged</span>
          </span>
          <span className="progress-stat-num">{flaggedCount}</span>
        </div>
      </div>

      <div className="progress-hairline-bar" aria-hidden="true">
        <span
          className="progress-hairline-seg"
          style={{ width: `${mappedPct}%`, background: '#10b981' }}
        />
        <span
          className="progress-hairline-seg"
          style={{ width: `${partialPct}%`, background: '#f59e0b' }}
        />
        <span
          className="progress-hairline-seg"
          style={{ width: `${flaggedPct}%`, background: '#ef4444' }}
        />
      </div>
    </div>
  );
}
