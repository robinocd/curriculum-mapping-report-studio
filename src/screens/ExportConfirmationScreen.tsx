import { AlertCircle, ArrowLeft, Download, FileSpreadsheet, FileText } from 'lucide-react';
import { CURRICULA, MAP_VERSIONS } from '../data/curriculumData';
import type { ExportResult, ReportSetupState } from '../types/curriculum';
import { StatusRingIcon } from '../components/StatusBadge';

interface ExportConfirmationScreenProps {
  setup: ReportSetupState;
  exportResult: ExportResult | null;
  onDownloadAgain: () => void;
  onExportOtherFormat: (format: 'pdf' | 'csv') => void;
  onOpenPreview: () => void;
  onBackToDashboard: () => void;
}

export function ExportConfirmationScreen({
  setup,
  exportResult,
  onDownloadAgain,
  onExportOtherFormat,
  onOpenPreview,
  onBackToDashboard,
}: ExportConfirmationScreenProps) {
  const curriculum = CURRICULA.find((c) => c.id === setup.curriculumId);
  const version = MAP_VERSIONS.find((v) => v.id === setup.mapVersionId);

  if (!exportResult) {
    return (
      <div className="workspace-scroll">
        <div className="empty-state">
          <h1 id="main-heading" tabIndex={-1} style={{ fontSize: 16, marginBottom: 8 }}>
            No export has been run yet
          </h1>
          <p>Return to Export Settings to generate a PDF report or CSV spreadsheet.</p>
          <button type="button" className="btn btn-primary" onClick={onOpenPreview}>
            Open Preview
          </button>
        </div>
      </div>
    );
  }

  const isError = exportResult.status === 'error';
  const isCsvSuccess = exportResult.status === 'success' && exportResult.format === 'csv';
  const isPdfSuccess =
    exportResult.format === 'pdf' &&
    (exportResult.status === 'success' || exportResult.status === 'print_launched');

  const pageSizeLabel = exportResult.pageSize === 'a4' ? 'A4' : 'US Letter';
  const orientationLabel =
    exportResult.orientation === 'landscape' ? 'Landscape' : 'Portrait';

  const formatBytes = (bytes?: number) => {
    if (!bytes) return '—';
    if (bytes < 1024) return `${bytes} B`;
    return `${(bytes / 1024).toFixed(1)} KB`;
  };

  return (
    <div className="workspace-scroll">
      <div className="confirmation-container">
        <div className="confirmation-card">
          <div className="confirmation-top" role="status">
            {isError ? (
              <AlertCircle
                size={20}
                strokeWidth={1.7}
                color="var(--dot-danger)"
                style={{ flexShrink: 0, marginTop: 1 }}
                aria-hidden="true"
              />
            ) : (
              <StatusRingIcon status="mapped" size={20} />
            )}

            <div>
              <h1
                id="main-heading"
                tabIndex={-1}
                style={{
                  margin: 0,
                  fontSize: 15,
                  fontWeight: 600,
                  color: 'var(--text-primary)',
                  lineHeight: 1.3,
                }}
              >
                {isError && 'Export could not be completed'}
                {isCsvSuccess && 'CSV report generated and downloaded'}
                {isPdfSuccess && 'PDF report generated and downloaded'}
              </h1>
              <p style={{ margin: '4px 0 0', fontSize: 12.5, color: 'var(--text-desc)' }}>
                {isError &&
                  (exportResult.errorMessage ??
                    'An unexpected error occurred while generating the report.')}
                {isCsvSuccess &&
                  `${formatBytes(exportResult.byteSize)} UTF-8 spreadsheet with all ${exportResult.includedTagCount} included tags.`}
                {isPdfSuccess &&
                  `${formatBytes(exportResult.byteSize)} ${pageSizeLabel} ${orientationLabel} report document with all ${exportResult.includedTagCount} included tags.`}
              </p>
            </div>
          </div>

          <dl className="confirmation-rows" style={{ margin: 0 }}>
            <div className="confirmation-kv">
              <dt>File name</dt>
              <dd style={{ fontFamily: 'var(--font-mono)', fontSize: 12 }}>
                {exportResult.fileName}
              </dd>
            </div>
            <div className="confirmation-kv">
              <dt>Format</dt>
              <dd>
                {exportResult.format === 'csv'
                  ? `CSV · UTF-8 (${formatBytes(exportResult.byteSize)})`
                  : `PDF · ${pageSizeLabel} ${orientationLabel}${
                      exportResult.byteSize ? ` (${formatBytes(exportResult.byteSize)})` : ''
                    }`}
              </dd>
            </div>
            <div className="confirmation-kv">
              <dt>Curriculum</dt>
              <dd>{curriculum?.shortName ?? setup.curriculumId}</dd>
            </div>
            <div className="confirmation-kv">
              <dt>Map version</dt>
              <dd>
                <span className="code-tag" style={{ color: 'var(--text-primary)' }}>
                  {version?.code}
                </span>{' '}
                <span style={{ color: 'var(--text-muted)', fontWeight: 400 }}>
                  · {version?.status}
                </span>
              </dd>
            </div>
            <div className="confirmation-kv">
              <dt>Academic period</dt>
              <dd>{setup.academicPeriod}</dd>
            </div>
            <div className="confirmation-kv">
              <dt>Exported scope</dt>
              <dd>
                {exportResult.includedTagCount} of {exportResult.includedTagCount} tags exported —{' '}
                {exportResult.collapsedAtExportCount > 0
                  ? `including ${exportResult.collapsedAtExportCount} rows collapsed on screen`
                  : 'including all rows collapsed on screen'}
              </dd>
            </div>
            <div className="confirmation-kv">
              <dt>Timestamp</dt>
              <dd>{exportResult.timestamp}</dd>
            </div>
          </dl>

          <div className="confirmation-actions">
            <div style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
              {isCsvSuccess && (
                <button type="button" className="btn btn-primary btn-sm" onClick={onDownloadAgain}>
                  <Download size={13} strokeWidth={1.7} aria-hidden="true" />
                  <span>Download again</span>
                </button>
              )}

              {isPdfSuccess && (
                <button type="button" className="btn btn-primary btn-sm" onClick={onDownloadAgain}>
                  <Download size={13} strokeWidth={1.7} aria-hidden="true" />
                  <span>Download again</span>
                </button>
              )}

              {exportResult.format === 'pdf' ? (
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={() => onExportOtherFormat('csv')}
                >
                  <FileSpreadsheet size={13} strokeWidth={1.6} aria-hidden="true" />
                  <span>Export CSV</span>
                </button>
              ) : (
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={() => onExportOtherFormat('pdf')}
                >
                  <FileText size={13} strokeWidth={1.6} aria-hidden="true" />
                  <span>Export PDF</span>
                </button>
              )}

              <button type="button" className="btn btn-secondary btn-sm" onClick={onOpenPreview}>
                <span>Open Preview</span>
              </button>
            </div>

            <button type="button" className="btn btn-secondary btn-sm" onClick={onBackToDashboard}>
              <ArrowLeft size={13} strokeWidth={1.6} aria-hidden="true" />
              <span>Back to All Reports</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
