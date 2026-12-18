import { Download, FileSpreadsheet, FileText } from 'lucide-react';
import { MAP_VERSIONS } from '../data/curriculumData';
import type {
  ExportSettingsState,
  ReportConfigState,
  ReportSetupState,
  ResolvedTag,
} from '../types/curriculum';
import { slugifyFilename } from '../utils/hierarchy';
import { CustomSelect } from '../components/CustomSelect';

interface ExportSettingsScreenProps {
  setup: ReportSetupState;
  config: ReportConfigState;
  exportSettings: ExportSettingsState;
  includedTags: ResolvedTag[];
  collapsedAtExportCount: number;
  curriculumName: string;
  onChange: (next: ExportSettingsState) => void;
  onBack: () => void;
  onExecuteExport: () => void;
}

export function ExportSettingsScreen({
  setup,
  config,
  exportSettings,
  includedTags,
  collapsedAtExportCount,
  curriculumName,
  onChange,
  onBack,
  onExecuteExport,
}: ExportSettingsScreenProps) {
  const version = MAP_VERSIONS.find((v) => v.id === setup.mapVersionId);
  const fileName = slugifyFilename(
    config.finalTitle || setup.reportTitle,
    version?.code ?? setup.mapVersionId,
    exportSettings.format
  );

  const pageSizeLabel = exportSettings.pdfPageSize === 'a4' ? 'A4' : 'US Letter';
  const orientationLabel =
    exportSettings.pdfOrientation === 'landscape' ? 'Landscape' : 'Portrait';

  const activePdfSections = [
    config.includeSummary && 'Executive Overview',
    config.includeHierarchy && 'Full Tag Hierarchy',
    config.includeLinkedCourses && 'Linked Courses',
    config.includeMappingStatus && 'Mapping Status',
    config.includeValidationSection && 'Validation Appendix',
  ].filter(Boolean) as string[];

  const activeCsvColumns = [
    'Tag Code',
    'Hierarchy Level',
    'Tag Title',
    'Domain',
    'Taxonomy',
    exportSettings.csvIncludeParentPath && 'Parent Path',
    config.includeMappingStatus && 'Mapping Status',
    config.includeLinkedCourses && exportSettings.csvIncludeCourseList && 'Linked Courses',
    exportSettings.csvIncludeReviewStatus && 'Review Status',
    'Map Version',
  ].filter(Boolean) as string[];

  return (
    <div className="workspace-scroll">
      <div className="linear-settings-page">
        <header className="linear-settings-header">
          <h1 id="main-heading" tabIndex={-1} className="linear-settings-title">
            Export Settings
          </h1>
          <p className="linear-settings-subtitle">
            Select an output format and layout options. All included nested curriculum levels export in full.
          </p>
        </header>

        {/* Card 1: Output Format */}
        <section className="linear-group-section" aria-label="Output format">
          <h2 className="linear-group-heading">Output format</h2>
          <fieldset className="fieldset-clean">
            <legend className="visually-hidden">Select output format</legend>
            <div className="linear-group-card">
              <label
                htmlFor="fmt-pdf"
                className={`linear-select-row ${exportSettings.format === 'pdf' ? 'is-selected' : ''}`}
              >
                <input
                  id="fmt-pdf"
                  type="radio"
                  name="exportFormat"
                  value="pdf"
                  checked={exportSettings.format === 'pdf'}
                  onChange={() => onChange({ ...exportSettings, format: 'pdf' })}
                />
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontWeight: 500, color: 'var(--text-primary)' }}>
                      <FileText size={14} strokeWidth={1.6} aria-hidden="true" />
                      <span>PDF Document (.pdf)</span>
                    </span>
                    <span style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>Primary</span>
                  </div>
                  <span className="linear-setting-desc">
                    Formatted for committee review and accreditation archiving with full hierarchy indentation
                  </span>
                </div>
              </label>

              <label
                htmlFor="fmt-csv"
                className={`linear-select-row ${exportSettings.format === 'csv' ? 'is-selected' : ''}`}
              >
                <input
                  id="fmt-csv"
                  type="radio"
                  name="exportFormat"
                  value="csv"
                  checked={exportSettings.format === 'csv'}
                  onChange={() => onChange({ ...exportSettings, format: 'csv' })}
                />
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontWeight: 500, color: 'var(--text-primary)' }}>
                      <FileSpreadsheet size={14} strokeWidth={1.6} aria-hidden="true" />
                      <span>CSV Structured Data (.csv)</span>
                    </span>
                    <span style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>Spreadsheet</span>
                  </div>
                  <span className="linear-setting-desc">
                    UTF-8 spreadsheet containing every included tag, parent path, linked courses, and map version
                  </span>
                </div>
              </label>
            </div>
          </fieldset>
        </section>

        {/* Card 2: Format-Specific Options */}
        {exportSettings.format === 'pdf' ? (
          <section className="linear-group-section" aria-label="PDF page layout">
            <h2 className="linear-group-heading">PDF page layout</h2>
            <div className="linear-group-card">
              <div className="linear-setting-row">
                <div className="linear-setting-meta">
                  <span id="pdf-page-size-label" className="linear-setting-label">
                    Page size
                  </span>
                  <span className="linear-setting-desc">Paper dimensions for exported PDF</span>
                </div>
                <div className="linear-setting-control">
                  <CustomSelect
                    id="pdf-page-size"
                    variant="form"
                    ariaLabelledBy="pdf-page-size-label"
                    value={exportSettings.pdfPageSize}
                    onChange={(val) =>
                      onChange({ ...exportSettings, pdfPageSize: val as 'letter' | 'a4' })
                    }
                    options={[
                      { value: 'letter', label: 'US Letter (8.5 × 11 in)' },
                      { value: 'a4', label: 'A4 (210 × 297 mm)' },
                    ]}
                  />
                </div>
              </div>

              <div className="linear-setting-row">
                <div className="linear-setting-meta">
                  <span id="pdf-orientation-label" className="linear-setting-label">
                    Page orientation
                  </span>
                  <span className="linear-setting-desc">Portrait for reports or landscape for wide tables</span>
                </div>
                <div className="linear-setting-control">
                  <CustomSelect
                    id="pdf-orientation"
                    variant="form"
                    ariaLabelledBy="pdf-orientation-label"
                    value={exportSettings.pdfOrientation}
                    onChange={(val) =>
                      onChange({
                        ...exportSettings,
                        pdfOrientation: val as 'portrait' | 'landscape',
                      })
                    }
                    options={[
                      { value: 'portrait', label: 'Portrait' },
                      { value: 'landscape', label: 'Landscape' },
                    ]}
                  />
                </div>
              </div>

              <div
                className="linear-setting-row"
                style={{ cursor: 'pointer' }}
                onClick={() =>
                  onChange({
                    ...exportSettings,
                    pdfIncludeHeaderFooter: !exportSettings.pdfIncludeHeaderFooter,
                  })
                }
              >
                <div className="linear-setting-meta">
                  <span className="linear-setting-label">Version metadata footer</span>
                  <span className="linear-setting-desc">
                    Include map version and institutional attribution on report pages
                  </span>
                </div>
                <div className="linear-setting-control--auto">
                  <button
                    type="button"
                    role="switch"
                    aria-checked={exportSettings.pdfIncludeHeaderFooter}
                    aria-label="Include version metadata footer"
                    className={`linear-switch ${exportSettings.pdfIncludeHeaderFooter ? 'is-on' : ''}`}
                    onClick={(e) => {
                      e.stopPropagation();
                      onChange({
                        ...exportSettings,
                        pdfIncludeHeaderFooter: !exportSettings.pdfIncludeHeaderFooter,
                      });
                    }}
                  >
                    <span className="linear-switch-thumb" />
                  </button>
                </div>
              </div>
            </div>
          </section>
        ) : (
          <section className="linear-group-section" aria-label="CSV column options">
            <h2 className="linear-group-heading">CSV columns</h2>
            <div className="linear-group-card">
              {(
                [
                  [
                    'csvIncludeParentPath',
                    'Parent path column',
                    'Include full ancestor path (e.g. BF-000 › BF-100)',
                  ],
                  [
                    'csvIncludeCourseList',
                    'Linked courses & counts',
                    'Include course count and semicolon-separated course list',
                  ],
                  [
                    'csvIncludeReviewStatus',
                    'Validation & review status',
                    'Include flagged condition and coordinator review acknowledgement',
                  ],
                ] as const
              ).map(([key, label, desc]) => {
                const isOn = exportSettings[key];
                return (
                  <div
                    key={key}
                    className="linear-setting-row"
                    style={{ cursor: 'pointer' }}
                    onClick={() => onChange({ ...exportSettings, [key]: !isOn })}
                  >
                    <div className="linear-setting-meta">
                      <span className="linear-setting-label">{label}</span>
                      <span className="linear-setting-desc">{desc}</span>
                    </div>
                    <div className="linear-setting-control--auto">
                      <button
                        type="button"
                        role="switch"
                        aria-checked={isOn}
                        aria-label={label}
                        className={`linear-switch ${isOn ? 'is-on' : ''}`}
                        onClick={(e) => {
                          e.stopPropagation();
                          onChange({ ...exportSettings, [key]: !isOn });
                        }}
                      >
                        <span className="linear-switch-thumb" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        )}

        {/* Inline Export Receipt Strip */}
        <div className="linear-receipt-strip" role="status" aria-label="Export summary">
          <div className="linear-receipt-row">
            <span style={{ color: 'var(--text-muted)' }}>Output file</span>
            <code style={{ fontFamily: 'var(--font-mono)', fontSize: 12, color: 'var(--text-primary)' }}>
              {fileName}
            </code>
          </div>
          <div className="linear-receipt-row">
            <span style={{ color: 'var(--text-muted)' }}>Scope & completeness</span>
            <span style={{ color: 'var(--text-primary)', fontWeight: 500, fontVariantNumeric: 'tabular-nums' }}>
              {includedTags.length} of {includedTags.length} tags included · {curriculumName} ({version?.code})
              {collapsedAtExportCount > 0
                ? ` — including ${collapsedAtExportCount} rows collapsed on screen`
                : ' — all nested levels expanded'}
            </span>
          </div>
          <div className="linear-receipt-row">
            <span style={{ color: 'var(--text-muted)' }}>
              {exportSettings.format === 'csv' ? 'Included columns' : 'Included sections'}
            </span>
            <span style={{ color: 'var(--text-secondary)', textAlign: 'right', maxWidth: 380 }}>
              {(exportSettings.format === 'csv' ? activeCsvColumns : activePdfSections).join(', ')}
            </span>
          </div>
        </div>

        <footer className="linear-form-footer">
          <span className="linear-form-summary">
            {exportSettings.format === 'pdf'
              ? `PDF Document · ${pageSizeLabel} ${orientationLabel}`
              : 'CSV Spreadsheet · UTF-8'}
          </span>
          <div className="linear-form-actions">
            <button type="button" className="btn btn-secondary" onClick={onBack}>
              Back
            </button>
            <button type="button" className="btn btn-primary" onClick={onExecuteExport}>
              <Download size={13} strokeWidth={1.7} aria-hidden="true" />
              <span>
                {exportSettings.format === 'pdf'
                  ? 'Generate & Download PDF'
                  : 'Generate & Download CSV'}
              </span>
            </button>
          </div>
        </footer>
      </div>
    </div>
  );
}
