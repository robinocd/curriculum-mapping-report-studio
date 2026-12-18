import type {
  ReportConfigState,
  ReportSetupState,
  ResolvedTag,
  ValidationFlag,
} from '../types/curriculum';
import { ReportDocumentView } from '../components/ReportDocumentView';

interface ReportPreviewScreenProps {
  setup: ReportSetupState;
  config: ReportConfigState;
  includedTags: ResolvedTag[];
  collapsedAtPreviewCount: number;
  flags: ValidationFlag[];
  reviewedFlagIds: Set<string>;
  generatedDateLabel: string;
}

export function ReportPreviewScreen({
  setup,
  config,
  includedTags,
  collapsedAtPreviewCount,
  flags,
  reviewedFlagIds,
  generatedDateLabel,
}: ReportPreviewScreenProps) {
  const domains = includedTags.filter((t) => t.level === 0);

  const jumpTo = (elementId: string) => {
    const el = document.getElementById(elementId);
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  return (
    <div className="craft-sheet-scroll">
      <h1 id="main-heading" tabIndex={-1} className="visually-hidden">
        Report Preview
      </h1>

      {/* Sticky Top Document Outline Jump Bar (Ideal when right inspector is closed) */}
      <nav className="craft-preview-outline-bar" aria-label="Document outline jump links">
        <div className="craft-preview-outline-links">
          {config.includeSummary && (
            <button
              type="button"
              className="craft-preview-jump-btn"
              onClick={() => jumpTo('doc-section-summary')}
            >
              1. Overview
            </button>
          )}
          {config.includeHierarchy && (
            <button
              type="button"
              className="craft-preview-jump-btn"
              onClick={() => jumpTo('doc-section-hierarchy')}
            >
              {config.includeSummary ? '2.' : '1.'} Hierarchy ({includedTags.length})
            </button>
          )}
          {config.includeHierarchy &&
            config.groupBy === 'domain' &&
            domains.map((dom) => (
              <button
                key={dom.id}
                type="button"
                className="craft-preview-jump-btn"
                onClick={() => jumpTo(`doc-domain-${dom.id}`)}
              >
                {dom.code}
              </button>
            ))}
          {config.includeValidationSection && (
            <button
              type="button"
              className="craft-preview-jump-btn"
              onClick={() => jumpTo('doc-section-validation')}
            >
              Validation Appendix
            </button>
          )}
        </div>
        <span style={{ fontSize: 12, color: 'var(--text-muted)', fontWeight: 500 }}>
          {includedTags.length} tags · print-proportioned preview
        </span>
      </nav>

      <div className="preview-doc-inner">
        <ReportDocumentView
          setup={setup}
          config={config}
          includedTags={includedTags}
          flags={flags}
          reviewedFlagIds={reviewedFlagIds}
          generatedDateLabel={generatedDateLabel}
          collapsedAtPreviewCount={collapsedAtPreviewCount}
          embedded
        />
      </div>
    </div>
  );
}
