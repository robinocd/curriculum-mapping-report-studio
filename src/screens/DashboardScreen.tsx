import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Archive,
  ArrowRight,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Clock,
  Copy,
  FileEdit,
  FileText,
  FolderOpen,
  GitBranch,
  History,
  Inbox,
  LayoutGrid,
  List,
  MoreHorizontal,
  Plus,
  Star,
  Trash2,
  X,
} from 'lucide-react';
import { CURRICULA, CURRICULUM_TAGS, MAP_VERSIONS } from '../data/curriculumData';
import type {
  DashboardSection,
  ReportLifecycleStatus,
  SavedReport,
} from '../types/curriculum';
import { deriveValidationFlags, resolveScopedTags } from '../utils/hierarchy';
import { StatusRingIcon, VersionStatusBadge } from '../components/StatusBadge';
import { CustomSelect } from '../components/CustomSelect';

interface DashboardScreenProps {
  section: DashboardSection;
  reports: SavedReport[];
  starredReportIds: Set<string>;
  baselineFlagCount: number;
  onSelectSection: (section: DashboardSection) => void;
  onToggleStar: (reportId: string) => void;
  onCreateNew: (presetVersionId?: string) => void;
  onOpenReport: (reportId: string) => void;
  onInspectPinnedFlag: (reportId: string, tagId: string) => void;
  onDuplicateReport: (reportId: string) => void;
  onDeleteReport: (reportId: string) => void;
  onRestoreReports: () => void;
}

const ALL_DOMAIN_IDS = CURRICULUM_TAGS.filter((t) => t.level === 0).map((t) => t.id);

const SECTION_HEADINGS: Record<DashboardSection, string> = {
  reports: 'All Reports',
  versions: 'Map Versions',
  shared: 'Shared With Committee',
  templates: 'Templates',
  prog_ugme: 'MD UGME',
  prog_clerkship: 'Clerkship',
  prog_preclerkship: 'Pre-Clerkship',
  tag_v2026_2: '#v2026.2',
  tag_lcme: '#LCME Accreditation',
  archive: 'Archive',
  export_log: 'Export Log',
  trash: 'Trash',
};

const OWNER_AVATARS: Record<string, { initials: string; bg: string; color: string }> = {
  'Dr. Hannah Patel': { initials: 'HP', bg: '#e1f0ff', color: '#007aff' },
  'Marcus Lin': { initials: 'ML', bg: '#e6f7ed', color: '#1b8a4b' },
  'Elena Alvarez': { initials: 'EA', bg: '#fff3df', color: '#c46a00' },
  'Dr. Sameer Khan': { initials: 'SK', bg: '#f1ecfe', color: '#6b46c1' },
};

function getOwnerAvatar(owner: string) {
  if (OWNER_AVATARS[owner]) return OWNER_AVATARS[owner];
  const parts = owner.replace(/^Dr\.\s*/i, '').trim().split(/\s+/);
  const initials =
    parts.length >= 2
      ? `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase()
      : owner.slice(0, 2).toUpperCase();
  return { initials, bg: '#efeff2', color: '#48484a' };
}

function getProgrammePill(curriculumId: string): { label: string; dotColor: string } {
  switch (curriculumId) {
    case 'md-clerkship':
      return { label: 'Clerkship', dotColor: '#34c759' };
    case 'md-preclerkship':
      return { label: 'Pre-Clerkship', dotColor: '#ff9500' };
    default:
      return { label: 'MD UGME', dotColor: '#007aff' };
  }
}

function CircularProgressRing({ percent, size = 24 }: { percent: number; size?: number }) {
  const r = (size - 4) / 2;
  const c = 2 * Math.PI * r;
  const offset = c - (Math.max(0, Math.min(100, percent)) / 100) * c;
  return (
    <svg
      width={size}
      height={size}
      viewBox={`0 0 ${size} ${size}`}
      aria-label={`${percent}% mapped`}
      style={{ flexShrink: 0 }}
    >
      <circle
        cx={size / 2}
        cy={size / 2}
        r={r}
        fill="none"
        stroke="#e5e7eb"
        strokeWidth="2.2"
      />
      <circle
        cx={size / 2}
        cy={size / 2}
        r={r}
        fill="none"
        stroke="#007aff"
        strokeWidth="2.2"
        strokeDasharray={c}
        strokeDashoffset={offset}
        strokeLinecap="round"
        transform={`rotate(-90 ${size / 2} ${size / 2})`}
      />
    </svg>
  );
}

function renderReportStatusRing(status: ReportLifecycleStatus) {
  if (status === 'Ready') return <StatusRingIcon status="mapped" size={15} />;
  if (status === 'In review') return <StatusRingIcon status="partially_mapped" size={15} />;
  return (
    <svg width="15" height="15" viewBox="0 0 16 16" fill="none" aria-hidden="true" style={{ flexShrink: 0 }}>
      <circle cx="8" cy="8" r="6" stroke="#aeaeb2" strokeWidth="1.5" strokeDasharray="2.5 2.2" />
    </svg>
  );
}

export function DashboardScreen({
  section,
  reports,
  starredReportIds,
  baselineFlagCount,
  onSelectSection,
  onToggleStar,
  onCreateNew,
  onOpenReport,
  onInspectPinnedFlag,
  onDuplicateReport,
  onDeleteReport,
  onRestoreReports,
}: DashboardScreenProps) {
  const [statusTab, setStatusTab] = useState<ReportLifecycleStatus | 'all'>('all');
  const [versionFilter, setVersionFilter] = useState<string>('all');
  const [viewMode, setViewMode] = useState<'list' | 'cards'>('list');
  const [pinnedExpanded, setPinnedExpanded] = useState(true);
  const [activeExpanded, setActiveExpanded] = useState(true);
  const [allExpanded, setAllExpanded] = useState(true);
  const [openMenuReportId, setOpenMenuReportId] = useState<string | null>(null);
  const menuContainerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!openMenuReportId) return;
    const handleOutside = (e: MouseEvent) => {
      if (menuContainerRef.current && !menuContainerRef.current.contains(e.target as Node)) {
        setOpenMenuReportId(null);
      }
    };
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpenMenuReportId(null);
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleEsc);
    };
  }, [openMenuReportId]);

  const baselineFlags = useMemo(() => {
    const tags = resolveScopedTags({
      reportTitle: '',
      curriculumId: 'md-ugme',
      academicPeriod: '2026–2027 Academic Year',
      mapVersionId: 'v2026.2',
      taxonomyId: 'all',
      scopeMode: 'entire',
      selectedDomainIds: ALL_DOMAIN_IDS,
    });
    return {
      tags,
      flags: deriveValidationFlags(tags),
      mappedPct: Math.round(
        (tags.filter((t) => t.resolvedStatus === 'mapped').length / Math.max(1, tags.length)) * 100
      ),
    };
  }, []);

  const reportMetrics = useMemo(() => {
    const map = new Map<string, { total: number; mappedPct: number; openFlags: number }>();
    for (const r of reports) {
      const tags = resolveScopedTags({
        reportTitle: r.name,
        curriculumId: r.curriculumId,
        academicPeriod: r.academicPeriod,
        mapVersionId: r.mapVersionId,
        taxonomyId: r.taxonomyId,
        scopeMode: r.scopeMode,
        selectedDomainIds: r.selectedDomainIds,
      });
      const mappedCount = tags.filter((t) => t.resolvedStatus === 'mapped').length;
      const mappedPct = Math.round((mappedCount / Math.max(1, tags.length)) * 100);
      const flags = deriveValidationFlags(tags);
      const reviewed = new Set(r.reviewedFlagIds);
      const openFlags = r.status === 'Ready' ? 0 : flags.filter((f) => !reviewed.has(f.id)).length;
      map.set(r.id, { total: tags.length, mappedPct, openFlags });
    }
    return map;
  }, [reports]);

  // Apply sidebar section filter
  const sectionReports = useMemo(() => {
    switch (section) {
      case 'shared':
        return reports.filter((r) => r.status === 'Ready' || r.status === 'In review');
      case 'templates':
        return reports.filter((r) => r.scopeMode === 'entire' || r.code === 'RPT-102' || r.code === 'RPT-104');
      case 'prog_ugme':
        return reports.filter((r) => r.curriculumId === 'md-ugme');
      case 'prog_clerkship':
        return reports.filter((r) => r.curriculumId === 'md-clerkship');
      case 'prog_preclerkship':
        return reports.filter((r) => r.curriculumId === 'md-preclerkship');
      case 'tag_v2026_2':
        return reports.filter((r) => r.mapVersionId === 'v2026.2');
      case 'tag_lcme':
        return reports.filter(
          (r) =>
            r.name.toLowerCase().includes('lcme') ||
            r.name.toLowerCase().includes('acgme') ||
            r.code === 'RPT-108'
        );
      case 'archive':
        return reports.filter(
          (r) => r.mapVersionId === 'v2025.1' || r.academicPeriod.startsWith('2025')
        );
      case 'export_log':
        return reports.filter((r) => r.status === 'Ready');
      case 'trash':
        return [];
      default:
        return reports;
    }
  }, [reports, section]);

  const statusCounts = useMemo(
    () => ({
      all: sectionReports.length,
      'In review': sectionReports.filter((r) => r.status === 'In review').length,
      Ready: sectionReports.filter((r) => r.status === 'Ready').length,
      Draft: sectionReports.filter((r) => r.status === 'Draft').length,
    }),
    [sectionReports]
  );

  const filteredReports = useMemo(() => {
    return sectionReports.filter((r) => {
      if (statusTab !== 'all' && r.status !== statusTab) return false;
      if (versionFilter !== 'all' && r.mapVersionId !== versionFilter) return false;
      return true;
    });
  }, [sectionReports, statusTab, versionFilter]);

  const pinnedReport = useMemo(() => {
    return (
      reports.find((r) => starredReportIds.has(r.id)) ??
      reports.find((r) => r.id === 'rep-2026-annual') ??
      reports[0] ??
      null
    );
  }, [reports, starredReportIds]);

  const featuredActiveReports = useMemo(() => {
    const preferredIds = ['rep-2026-clerkship', 'rep-2026-acgme', 'rep-2026-pharmacology'];
    const picked = preferredIds
      .map((id) => reports.find((r) => r.id === id))
      .filter((r): r is SavedReport => Boolean(r));
    if (picked.length === 3) return picked;
    return reports.slice(1, 4);
  }, [reports]);

  const showShowcaseSections =
    section === 'reports' && statusTab === 'all' && versionFilter === 'all' && reports.length > 0;

  // Map Versions dedicated view
  if (section === 'versions') {
    return (
      <div className="craft-dash-scroll">
        <div className="craft-dash-container">
          <div className="craft-dash-header">
            <div className="craft-dash-title-wrap">
              <span className="craft-title-badge" aria-hidden="true">
                <GitBranch size={13} strokeWidth={2.2} />
              </span>
              <h1 id="main-heading" tabIndex={-1} className="craft-dash-title">
                Map Versions
              </h1>
            </div>
            <button
              type="button"
              className="btn btn-primary btn-pill"
              onClick={() => onCreateNew()}
            >
              <Plus size={14} strokeWidth={2.2} aria-hidden="true" />
              <span>New Report</span>
            </button>
          </div>

          <div className="craft-active-grid" style={{ marginTop: 20 }}>
            {MAP_VERSIONS.map((version, idx) => {
              const tags = resolveScopedTags({
                reportTitle: '',
                curriculumId: 'md-ugme',
                academicPeriod: '2026–2027 Academic Year',
                mapVersionId: version.id,
                taxonomyId: 'all',
                scopeMode: 'entire',
                selectedDomainIds: ALL_DOMAIN_IDS,
              });
              const flags = deriveValidationFlags(tags);
              const frameClass =
                idx === 0
                  ? 'craft-framed-outer--blue'
                  : idx === 1
                    ? 'craft-framed-outer--slate'
                    : 'craft-framed-outer--sky';

              return (
                <div
                  key={version.id}
                  className={`craft-framed-outer ${frameClass}`}
                  onClick={() => onCreateNew(version.id)}
                >
                  <div className="craft-framed-inner" style={{ flexDirection: 'column', alignItems: 'stretch', gap: 10 }}>
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
                      <code style={{ fontFamily: 'var(--font-mono)', fontSize: 13, fontWeight: 600 }}>
                        {version.code}
                      </code>
                      <VersionStatusBadge status={version.status} />
                    </div>
                    <div style={{ fontSize: 13, fontWeight: 500, color: 'var(--text-primary)' }}>
                      {version.label.replace(/^Map [^—]+ — /, '')}
                    </div>
                    <div style={{ fontSize: 12, color: 'var(--text-secondary)', lineHeight: 1.45 }}>
                      {version.authorNote}
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', paddingTop: 6, borderTop: '1px solid var(--border-row)', fontSize: 11.5, color: 'var(--text-muted)' }}>
                      <span>{tags.length} tags · {flags.length} flagged</span>
                      <span>{version.publishedDate}</span>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="craft-dash-scroll">
      <div className="craft-dash-container">
        {/* Craft Page Header Row */}
        <div className="craft-dash-header">
          <div className="craft-dash-title-wrap">
            <span className="craft-title-badge" aria-hidden="true">
              {section === 'archive' ? (
                <Archive size={13} strokeWidth={2.2} />
              ) : section === 'export_log' ? (
                <History size={13} strokeWidth={2.2} />
              ) : section === 'trash' ? (
                <Trash2 size={13} strokeWidth={2.2} />
              ) : (
                <FileText size={13} strokeWidth={2.2} />
              )}
            </span>
            <h1 id="main-heading" tabIndex={-1} className="craft-dash-title">
              {SECTION_HEADINGS[section]}
            </h1>
          </div>

          <div className="craft-dash-header-right">
            <div className="craft-view-toggle" role="group" aria-label="Switch report layout">
              <button
                type="button"
                className={`craft-view-toggle-btn ${viewMode === 'cards' ? 'is-active' : ''}`}
                aria-pressed={viewMode === 'cards'}
                aria-label="Cards view"
                title="Cards view"
                onClick={() => setViewMode('cards')}
              >
                <LayoutGrid size={14} strokeWidth={1.8} aria-hidden="true" />
              </button>
              <button
                type="button"
                className={`craft-view-toggle-btn ${viewMode === 'list' ? 'is-active' : ''}`}
                aria-pressed={viewMode === 'list'}
                aria-label="List view"
                title="List view"
                onClick={() => setViewMode('list')}
              >
                <List size={14} strokeWidth={1.8} aria-hidden="true" />
              </button>
            </div>

            <button
              type="button"
              className="btn btn-primary btn-pill"
              onClick={() => onCreateNew()}
            >
              <Plus size={14} strokeWidth={2.2} aria-hidden="true" />
              <span>New Report</span>
            </button>
          </div>
        </div>

        {/* Craft 314 Filter Pill Row */}
        {section !== 'trash' && (
          <div className="craft-filter-row">
            <div className="craft-pill-group" role="tablist" aria-label="Filter reports by status">
              <button
                type="button"
                role="tab"
                aria-selected={statusTab === 'all'}
                className={`craft-filter-pill ${statusTab === 'all' ? 'is-active' : ''}`}
                onClick={() => setStatusTab('all')}
              >
                <Inbox size={13.5} strokeWidth={1.8} aria-hidden="true" />
                <span>All Reports</span>
                <span className="craft-filter-pill-count">{statusCounts.all}</span>
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={statusTab === 'In review'}
                className={`craft-filter-pill ${statusTab === 'In review' ? 'is-active' : ''}`}
                onClick={() => setStatusTab('In review')}
              >
                <Clock size={13.5} strokeWidth={1.8} aria-hidden="true" />
                <span>In Review</span>
                <span className="craft-filter-pill-count">{statusCounts['In review']}</span>
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={statusTab === 'Ready'}
                className={`craft-filter-pill ${statusTab === 'Ready' ? 'is-active' : ''}`}
                onClick={() => setStatusTab('Ready')}
              >
                <CheckCircle2 size={13.5} strokeWidth={1.8} aria-hidden="true" />
                <span>Ready</span>
                <span className="craft-filter-pill-count">{statusCounts.Ready}</span>
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={statusTab === 'Draft'}
                className={`craft-filter-pill ${statusTab === 'Draft' ? 'is-active' : ''}`}
                onClick={() => setStatusTab('Draft')}
              >
                <FileEdit size={13.5} strokeWidth={1.8} aria-hidden="true" />
                <span>Drafts</span>
                <span className="craft-filter-pill-count">{statusCounts.Draft}</span>
              </button>
            </div>

            <div style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
              {(section !== 'reports' || statusTab !== 'all' || versionFilter !== 'all') && (
                <button
                  type="button"
                  className="btn btn-ghost btn-sm"
                  onClick={() => {
                    setStatusTab('all');
                    setVersionFilter('all');
                    onSelectSection('reports');
                  }}
                >
                  <X size={13} aria-hidden="true" />
                  <span>Reset</span>
                </button>
              )}

              <CustomSelect
                id="dashboard-version-filter"
                variant="compact"
                prefixLabel="Map"
                ariaLabel="Filter by curriculum map version"
                minWidth={138}
                align="right"
                value={versionFilter}
                onChange={(val) => setVersionFilter(val)}
                options={[
                  { value: 'all', label: 'All versions' },
                  ...MAP_VERSIONS.map((v) => ({
                    value: v.id,
                    label: v.code,
                    description: v.status,
                  })),
                ]}
              />
            </div>
          </div>
        )}

        {/* Section 1: Pinned Reports (Exact Craft 314 Pinned Docs Card) */}
        {showShowcaseSections && pinnedReport && (
          <section className="craft-section" aria-label="Pinned Reports">
            <div className="craft-section-head">
              <button
                type="button"
                className="craft-section-toggle"
                aria-expanded={pinnedExpanded}
                onClick={() => setPinnedExpanded((prev) => !prev)}
              >
                {pinnedExpanded ? <ChevronDown size={13} /> : <ChevronRight size={13} />}
                <span>Pinned Reports</span>
              </button>
              <MoreHorizontal size={14} color="#aeaeb2" aria-hidden="true" />
            </div>

            {pinnedExpanded && (
              <div
                className="craft-pinned-card"
                role="button"
                tabIndex={0}
                onClick={() => onOpenReport(pinnedReport.id)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    onOpenReport(pinnedReport.id);
                  }
                }}
              >
                <div className="craft-pinned-accent-bar" aria-hidden="true" />
                <div className="craft-pinned-body">
                  <div className="craft-pinned-top">
                    <div style={{ minWidth: 0 }}>
                      <h2 className="craft-pinned-title">{pinnedReport.name}</h2>
                      <div className="craft-pinned-sub">
                        {pinnedReport.mapVersionId} · {baselineFlags.tags.length} tags ·{' '}
                        {baselineFlagCount > 0
                          ? `${baselineFlagCount} items flagged`
                          : 'all flags reviewed'}
                      </div>
                    </div>
                    <CircularProgressRing percent={baselineFlags.mappedPct} size={26} />
                  </div>

                  <div className="craft-pinned-items">
                    {baselineFlags.flags.slice(0, 4).map((flag) => (
                      <div
                        key={flag.id}
                        role="button"
                        tabIndex={0}
                        className="craft-pinned-row craft-pinned-row--interactive"
                        onClick={(e) => {
                          e.stopPropagation();
                          onInspectPinnedFlag(pinnedReport.id, flag.tagId);
                        }}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' || e.key === ' ') {
                            e.preventDefault();
                            e.stopPropagation();
                            onInspectPinnedFlag(pinnedReport.id, flag.tagId);
                          }
                        }}
                      >
                        <input
                          type="checkbox"
                          checked={false}
                          readOnly
                          aria-label={`Inspect flagged tag ${flag.tagCode} ${flag.tagTitle}`}
                          onClick={(e) => {
                            e.stopPropagation();
                            onInspectPinnedFlag(pinnedReport.id, flag.tagId);
                          }}
                        />
                        <span className="craft-pinned-row-text">
                          <code style={{ fontFamily: 'var(--font-mono)', fontSize: 11.5, color: 'var(--text-muted)', marginRight: 6 }}>
                            {flag.tagCode}
                          </code>
                          {flag.tagTitle}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )}
          </section>
        )}

        {/* Section 2: Active Curriculum Reports (Exact Craft 314 Framed 3-Column Horizontal Cards) */}
        {showShowcaseSections && featuredActiveReports.length > 0 && (
          <section className="craft-section" aria-label="Active Curriculum Reports">
            <div className="craft-section-head">
              <button
                type="button"
                className="craft-section-toggle"
                aria-expanded={activeExpanded}
                onClick={() => setActiveExpanded((prev) => !prev)}
              >
                {activeExpanded ? <ChevronDown size={13} /> : <ChevronRight size={13} />}
                <span>Active Curriculum Reports</span>
              </button>
              <MoreHorizontal size={14} color="#aeaeb2" aria-hidden="true" />
            </div>

            {activeExpanded && (
              <div className="craft-active-grid">
                {featuredActiveReports.map((report, idx) => {
                  const metrics = reportMetrics.get(report.id) ?? {
                    total: 26,
                    mappedPct: 72,
                    openFlags: 0,
                  };
                  const frameClass =
                    idx === 0
                      ? 'craft-framed-outer--blue'
                      : idx === 1
                        ? 'craft-framed-outer--slate'
                        : 'craft-framed-outer--sky';

                  return (
                    <div
                      key={report.id}
                      className={`craft-framed-outer ${frameClass}`}
                      role="button"
                      tabIndex={0}
                      onClick={() => onOpenReport(report.id)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          onOpenReport(report.id);
                        }
                      }}
                    >
                      <div className="craft-framed-inner">
                        <div className="craft-doc-thumb" aria-hidden="true">
                          <span className="craft-doc-thumb-line" style={{ width: '75%' }} />
                          <span className="craft-doc-thumb-line" style={{ width: '100%' }} />
                          <span className="craft-doc-thumb-line" style={{ width: '58%' }} />
                          <span className="craft-doc-thumb-ring">
                            <CircularProgressRing percent={metrics.mappedPct} size={18} />
                          </span>
                        </div>
                        <div className="craft-framed-meta">
                          <div className="craft-framed-title" title={report.name}>
                            {report.name}
                          </div>
                          <div className="craft-framed-sub">
                            {report.mapVersionId} · {metrics.total} tags
                          </div>
                          <div className="craft-framed-status">
                            {report.status === 'Ready'
                              ? 'Ready for Export'
                              : report.status === 'In review'
                                ? `${metrics.openFlags} items in review`
                                : 'Draft in progress'}
                          </div>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        )}

        {/* Section 3: All Reports Clean Collapsible List / Cards Grid */}
        <section className="craft-section" aria-label="Reports list">
          <div className="craft-section-head">
            <button
              type="button"
              className="craft-section-toggle"
              aria-expanded={allExpanded}
              onClick={() => setAllExpanded((prev) => !prev)}
            >
              {allExpanded ? <ChevronDown size={13} /> : <ChevronRight size={13} />}
              <span>
                {SECTION_HEADINGS[section]} ({filteredReports.length})
              </span>
            </button>
            <MoreHorizontal size={14} color="#aeaeb2" aria-hidden="true" />
          </div>

          {allExpanded && (
            <>
              {section === 'trash' ? (
                <div className="empty-state">
                  <div className="empty-state-icon" aria-hidden="true">
                    <Trash2 size={18} />
                  </div>
                  <h2>Trash is empty</h2>
                  <p>Deleted curriculum mapping reports will appear here for 30 days.</p>
                </div>
              ) : reports.length === 0 ? (
                <div className="empty-state">
                  <div className="empty-state-icon" aria-hidden="true">
                    <FolderOpen size={18} />
                  </div>
                  <h2>No mapping reports yet</h2>
                  <p>Create a new report to inspect curriculum tag relationships and coverage.</p>
                  <div style={{ display: 'flex', gap: 8 }}>
                    <button type="button" className="btn btn-primary" onClick={() => onCreateNew()}>
                      New Report
                    </button>
                    <button type="button" className="btn btn-secondary" onClick={onRestoreReports}>
                      Restore Reports
                    </button>
                  </div>
                </div>
              ) : filteredReports.length === 0 ? (
                <div className="empty-state">
                  <div className="empty-state-icon" aria-hidden="true">
                    <FileText size={18} />
                  </div>
                  <h2>No reports match the current filters</h2>
                  <p>Clear your active status or map version filter to see all reports.</p>
                  <button
                    type="button"
                    className="btn btn-secondary"
                    onClick={() => {
                      setStatusTab('all');
                      setVersionFilter('all');
                      onSelectSection('reports');
                    }}
                  >
                    Clear Filters
                  </button>
                </div>
              ) : viewMode === 'cards' ? (
                <div className="craft-docs-grid" role="list" aria-label="Reports grid">
                  {filteredReports.map((report) => {
                    const prog = getProgrammePill(report.curriculumId);
                    const avatar = getOwnerAvatar(report.owner);
                    const metrics = reportMetrics.get(report.id) ?? {
                      total: 40,
                      mappedPct: 60,
                      openFlags: 0,
                    };
                    const shortDate = report.lastUpdated.replace(/, \d{4}$/, '');

                    return (
                      <div
                        key={report.id}
                        role="listitem"
                        className="craft-doc-card"
                        onClick={() => onOpenReport(report.id)}
                      >
                        <div>
                          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 }}>
                            <span className="craft-version-badge">{report.mapVersionId}</span>
                            <CircularProgressRing percent={metrics.mappedPct} size={20} />
                          </div>
                          <div style={{ fontSize: 13.5, fontWeight: 600, color: 'var(--text-primary)', lineHeight: 1.35 }}>
                            {report.name}
                          </div>
                          <div style={{ fontSize: 12, color: 'var(--text-secondary)', marginTop: 4 }}>
                            {metrics.total} tags · {report.status}
                          </div>
                        </div>

                        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', paddingTop: 10, borderTop: '1px solid var(--border-row)' }}>
                          <span className="craft-prog-pill">
                            <span className="craft-folder-dot" style={{ background: prog.dotColor }} aria-hidden="true" />
                            <span>{prog.label}</span>
                          </span>
                          <div style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                            <span
                              className="owner-avatar"
                              title={report.owner}
                              style={{ background: avatar.bg, color: avatar.color }}
                            >
                              {avatar.initials}
                            </span>
                            <span className="linear-meta-text">{shortDate}</span>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <div className="craft-report-list" role="list" aria-label="Reports list">
                  {filteredReports.map((report) => {
                    const prog = getProgrammePill(report.curriculumId);
                    const avatar = getOwnerAvatar(report.owner);
                    const shortDate = report.lastUpdated.replace(/, \d{4}$/, '');
                    const isMenuOpen = openMenuReportId === report.id;
                    const isStarred = starredReportIds.has(report.id);
                    const curriculum = CURRICULA.find((c) => c.id === report.curriculumId);

                    return (
                      <div
                        key={report.id}
                        role="listitem"
                        className="craft-report-row"
                        onClick={() => onOpenReport(report.id)}
                      >
                        <div className="craft-report-row-left">
                          {renderReportStatusRing(report.status)}
                          <span className="craft-version-badge">{report.mapVersionId}</span>
                          <span className="craft-report-title" title={report.name}>
                            {report.name}
                          </span>
                        </div>

                        <div className="craft-report-row-right">
                          <span className="craft-prog-pill" title={curriculum?.name}>
                            <span
                              className="craft-folder-dot"
                              style={{ background: prog.dotColor }}
                              aria-hidden="true"
                            />
                            <span>{prog.label}</span>
                          </span>

                          <span
                            className="owner-avatar"
                            title={report.owner}
                            aria-label={`Owner: ${report.owner}`}
                            style={{ background: avatar.bg, color: avatar.color }}
                          >
                            {avatar.initials}
                          </span>

                          <span className="linear-meta-text" style={{ minWidth: 44, textAlign: 'right' }}>
                            {shortDate}
                          </span>

                          <div
                            className="row-menu-anchor"
                            ref={isMenuOpen ? menuContainerRef : undefined}
                            onClick={(e) => e.stopPropagation()}
                          >
                            <button
                              type="button"
                              className={`btn btn-ghost btn-icon ${isMenuOpen ? 'is-active' : ''}`}
                              aria-haspopup="menu"
                              aria-expanded={isMenuOpen}
                              aria-label={`Actions for ${report.name}`}
                              onClick={() =>
                                setOpenMenuReportId((prev) => (prev === report.id ? null : report.id))
                              }
                            >
                              <MoreHorizontal size={15} aria-hidden="true" />
                            </button>

                            {isMenuOpen && (
                              <div className="row-menu-popover" role="menu">
                                <button
                                  type="button"
                                  role="menuitem"
                                  className="row-menu-item"
                                  onClick={() => {
                                    setOpenMenuReportId(null);
                                    onOpenReport(report.id);
                                  }}
                                >
                                  <ArrowRight size={13.5} aria-hidden="true" />
                                  <span>Open report</span>
                                </button>
                                <button
                                  type="button"
                                  role="menuitem"
                                  className="row-menu-item"
                                  onClick={() => {
                                    setOpenMenuReportId(null);
                                    onToggleStar(report.id);
                                  }}
                                >
                                  <Star
                                    size={13.5}
                                    color={isStarred ? '#ff9500' : undefined}
                                    fill={isStarred ? '#ff9500' : 'none'}
                                    aria-hidden="true"
                                  />
                                  <span>{isStarred ? 'Unstar report' : 'Star report'}</span>
                                </button>
                                <button
                                  type="button"
                                  role="menuitem"
                                  className="row-menu-item"
                                  onClick={() => {
                                    setOpenMenuReportId(null);
                                    onDuplicateReport(report.id);
                                  }}
                                >
                                  <Copy size={13.5} aria-hidden="true" />
                                  <span>Duplicate</span>
                                </button>
                                <button
                                  type="button"
                                  role="menuitem"
                                  className="row-menu-item is-danger"
                                  onClick={() => {
                                    setOpenMenuReportId(null);
                                    onDeleteReport(report.id);
                                  }}
                                >
                                  <Trash2 size={13.5} aria-hidden="true" />
                                  <span>Delete</span>
                                </button>
                              </div>
                            )}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </>
          )}
        </section>
      </div>
    </div>
  );
}
