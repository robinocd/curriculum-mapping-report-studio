import { useMemo } from 'react';
import {
  ArrowRight,
  Calendar,
  ChevronsDownUp,
  ChevronsUpDown,
  GitBranch,
  Layers,
  ShieldAlert,
  Tag,
} from 'lucide-react';
import { COURSES, MAP_VERSIONS } from '../data/curriculumData';
import type {
  ReportConfigState,
  ReportSetupState,
  ResolvedTag,
  ValidationFlag,
} from '../types/curriculum';
import { MappingStatusBadge } from './StatusBadge';

export type StudioInspectorTab = 'details' | 'hierarchy' | 'config' | 'info';

interface CraftStudioInspectorProps {
  activeTab: StudioInspectorTab;
  onChangeTab: (tab: StudioInspectorTab) => void;
  selectedTag: ResolvedTag | null;
  scopedTags: ResolvedTag[];
  includedTags: ResolvedTag[];
  collapsedButIncludedCount: number;
  flags: ValidationFlag[];
  reviewedFlagIds: Set<string>;
  setup: ReportSetupState;
  config: ReportConfigState;
  onChangeConfig: (next: ReportConfigState) => void;
  onSelectTag: (tagId: string) => void;
  onExpandAll: () => void;
  onCollapseAll: () => void;
}

export function CraftStudioInspector({
  activeTab,
  onChangeTab,
  selectedTag,
  scopedTags,
  includedTags,
  collapsedButIncludedCount,
  flags,
  reviewedFlagIds,
  setup,
  config,
  onChangeConfig,
  onSelectTag,
  onExpandAll,
  onCollapseAll,
}: CraftStudioInspectorProps) {
  const version = MAP_VERSIONS.find((v) => v.id === setup.mapVersionId);

  const byId = useMemo(() => new Map(scopedTags.map((t) => [t.id, t])), [scopedTags]);
  const parentTag = selectedTag?.parentId ? byId.get(selectedTag.parentId) ?? null : null;
  const childTags = useMemo(
    () =>
      selectedTag
        ? selectedTag.childIds
            .map((cid) => byId.get(cid))
            .filter((t): t is ResolvedTag => Boolean(t))
        : [],
    [selectedTag, byId]
  );

  const stats = useMemo(() => {
    const mapped = scopedTags.filter((t) => t.resolvedStatus === 'mapped').length;
    const partial = scopedTags.filter((t) => t.resolvedStatus === 'partially_mapped').length;
    const unreviewed = flags.filter((f) => !reviewedFlagIds.has(f.id)).length;
    const domains = scopedTags
      .filter((t) => t.level === 0)
      .map((dom) => {
        const dTags = scopedTags.filter((t) => t.domainId === dom.id);
        const leafCount = dTags.filter((t) => t.level === 2).length;
        const pct = dTags.length > 0 ? Math.round((leafCount / dTags.length) * 100) : 0;
        return { id: dom.id, code: dom.code, title: dom.title, count: leafCount, total: dTags.length, pct };
      });
    return {
      total: scopedTags.length,
      included: includedTags.length,
      mapped,
      partial,
      flagged: flags.length,
      unreviewed,
      domains,
    };
  }, [scopedTags, includedTags, flags, reviewedFlagIds]);

  const statusSteps = [
    { id: 'mapped', label: 'Mapped' },
    { id: 'partially_mapped', label: 'Partial' },
    { id: 'needs_review', label: 'Review' },
    { id: 'unmapped', label: 'Unmapped' },
  ] as const;

  const levelLabel = selectedTag
    ? selectedTag.level === 0
      ? 'Domain (L0)'
      : selectedTag.level === 1
        ? 'Parent Group (L1)'
        : 'Objective (L2)'
    : '—';

  return (
    <aside className="craft-studio-inspector" aria-label="Studio Inspector">
      {/* Craft 4-Tab Top Header (Details | Hierarchy | Config | Info) */}
      <div className="craft-inspector-tabs" role="tablist" aria-label="Inspector sections">
        {(
          [
            ['details', 'Details'],
            ['hierarchy', 'Hierarchy'],
            ['config', 'Config'],
            ['info', 'Info'],
          ] as const
        ).map(([id, label]) => (
          <button
            key={id}
            type="button"
            role="tab"
            aria-selected={activeTab === id}
            className={`craft-inspector-tab ${activeTab === id ? 'is-active' : ''}`}
            onClick={() => onChangeTab(id)}
          >
            {label}
          </button>
        ))}
      </div>

      <div className="craft-inspector-scroll">
        {/* TAB 1: DETAILS */}
        {activeTab === 'details' && (
          <>
            {selectedTag ? (
              <>
                <div className="craft-insp-section">
                  <div className="craft-insp-heading">SELECTED TAG</div>
                  <div className="craft-insp-card">
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 6, marginBottom: 6 }}>
                      <span className="code-tag">{selectedTag.code}</span>
                      <span style={{ fontSize: 11, color: 'var(--text-muted)' }}>{levelLabel}</span>
                    </div>
                    <div style={{ fontSize: 13.5, fontWeight: 600, color: 'var(--text-primary)', lineHeight: 1.35 }}>
                      {selectedTag.title}
                    </div>
                    <p style={{ margin: '6px 0 0', fontSize: 12, color: 'var(--text-secondary)', lineHeight: 1.45 }}>
                      {selectedTag.description}
                    </p>
                  </div>
                </div>

                <div className="craft-insp-section">
                  <div className="craft-insp-heading">MAPPING STATUS</div>
                  <div className="craft-insp-seg-pills">
                    {statusSteps.map((st) => (
                      <span
                        key={st.id}
                        className={`craft-insp-seg-pill ${
                          selectedTag.resolvedStatus === st.id ? 'is-active' : ''
                        }`}
                      >
                        {st.label}
                      </span>
                    ))}
                  </div>
                  {selectedTag.resolvedReviewNote && (
                    <div className="craft-insp-note">
                      <ShieldAlert size={13} color="#ff9500" style={{ flexShrink: 0, marginTop: 1 }} aria-hidden="true" />
                      <span>{selectedTag.resolvedReviewNote}</span>
                    </div>
                  )}
                </div>

                <div className="craft-insp-section">
                  <div className="craft-insp-heading">PROPERTIES</div>
                  <div className="craft-insp-card">
                    <dl className="craft-insp-dl">
                      <dt>Status</dt>
                      <dd>
                        <MappingStatusBadge status={selectedTag.resolvedStatus} />
                      </dd>
                      <dt>Domain</dt>
                      <dd>
                        <Tag size={12} color="#8e8e93" aria-hidden="true" />
                        <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                          {selectedTag.domainTitle}
                        </span>
                      </dd>
                      <dt>Map</dt>
                      <dd>
                        <GitBranch size={12} color="#8e8e93" aria-hidden="true" />
                        <code style={{ fontFamily: 'var(--font-mono)', fontSize: 11.5 }}>
                          {version?.code ?? setup.mapVersionId}
                        </code>
                      </dd>
                      <dt>Audited</dt>
                      <dd>
                        <Calendar size={12} color="#8e8e93" aria-hidden="true" />
                        <span>{selectedTag.lastAudited}</span>
                      </dd>
                    </dl>
                  </div>
                </div>

                <div className="craft-insp-section">
                  <div className="craft-insp-heading">
                    <span>LINKED COURSES</span>
                    <span>{selectedTag.resolvedCourseIds.length}</span>
                  </div>
                  {selectedTag.resolvedCourseIds.length === 0 ? (
                    <div className="craft-insp-card" style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                      No linked courses in {version?.code ?? setup.mapVersionId}.
                    </div>
                  ) : (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                      {selectedTag.resolvedCourseIds.map((cid) => {
                        const course = COURSES[cid];
                        if (!course) return null;
                        return (
                          <div key={cid} className="craft-insp-card" style={{ padding: '9px 11px' }}>
                            <div className="inspector-course-top">
                              <code style={{ fontFamily: 'var(--font-mono)', fontSize: 11.5, fontWeight: 600, color: 'var(--text-primary)' }}>
                                {course.code}
                              </code>
                              <span className="inspector-course-credits">{course.credits}</span>
                            </div>
                            <div style={{ fontSize: 12, fontWeight: 500, color: 'var(--text-primary)', marginTop: 2 }}>
                              {course.title}
                            </div>
                            <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 1 }}>
                              {course.phase} · {course.deliveryType}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              </>
            ) : (
              <div className="craft-insp-section">
                <div className="craft-insp-heading">SELECTED TAG</div>
                <div className="craft-insp-card" style={{ fontSize: 12.5, color: 'var(--text-secondary)', lineHeight: 1.5 }}>
                  Select any curriculum tag or click <strong>Inspect</strong> on a validation flag to view its metadata, hierarchy path, and linked courses.
                </div>
              </div>
            )}
          </>
        )}

        {/* TAB 2: HIERARCHY */}
        {activeTab === 'hierarchy' && (
          <>
            <div className="craft-insp-section">
              <div className="craft-insp-heading">TREE CONTROLS</div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6 }}>
                <button
                  type="button"
                  className="craft-insp-action-pill is-blue"
                  onClick={onExpandAll}
                >
                  <ChevronsUpDown size={13} aria-hidden="true" />
                  <span>Expand all</span>
                </button>
                <button
                  type="button"
                  className="craft-insp-action-pill"
                  onClick={onCollapseAll}
                >
                  <ChevronsDownUp size={13} aria-hidden="true" />
                  <span>Collapse all</span>
                </button>
              </div>
            </div>

            {selectedTag && (
              <div className="craft-insp-section">
                <div className="craft-insp-heading">PARENT & CHILDREN</div>
                <div className="craft-insp-card" style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                  <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>
                    Path: {selectedTag.parentPath}
                  </div>
                  {parentTag ? (
                    <button
                      type="button"
                      className="craft-insp-link-row"
                      onClick={() => onSelectTag(parentTag.id)}
                    >
                      <span className="code-tag">{parentTag.code}</span>
                      <span style={{ flex: 1, minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                        {parentTag.title}
                      </span>
                      <ArrowRight size={12} color="#8e8e93" aria-hidden="true" />
                    </button>
                  ) : (
                    <div style={{ fontSize: 12, color: 'var(--text-secondary)' }}>Top-level Domain</div>
                  )}

                  {childTags.length > 0 && (
                    <div style={{ marginTop: 4, paddingTop: 6, borderTop: '1px solid var(--border-row)', display: 'flex', flexDirection: 'column', gap: 4 }}>
                      <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>
                        Direct children ({childTags.length})
                      </div>
                      {childTags.map((child) => (
                        <button
                          key={child.id}
                          type="button"
                          className="craft-insp-link-row"
                          onClick={() => onSelectTag(child.id)}
                        >
                          <span className="code-tag">{child.code}</span>
                          <span style={{ flex: 1, minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                            {child.title}
                          </span>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            )}

            <div className="craft-insp-section">
              <div className="craft-insp-heading">CURRICULUM DOMAINS</div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                {stats.domains.map((dom) => (
                  <button
                    key={dom.id}
                    type="button"
                    className="craft-insp-card craft-insp-card--btn"
                    onClick={() => onSelectTag(dom.id)}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 6 }}>
                      <span style={{ fontSize: 12.5, fontWeight: 600, color: 'var(--text-primary)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                        {dom.title}
                      </span>
                      <span style={{ fontFamily: 'var(--font-mono)', fontSize: 11, color: 'var(--text-muted)' }}>
                        {dom.total}
                      </span>
                    </div>
                    <div className="craft-insp-bar-track" style={{ marginTop: 6 }}>
                      <div className="craft-insp-bar-fill" style={{ width: `${dom.pct}%` }} />
                    </div>
                  </button>
                ))}
              </div>
            </div>
          </>
        )}

        {/* TAB 3: CONFIG */}
        {activeTab === 'config' && (
          <>
            <div className="craft-insp-section">
              <div className="craft-insp-heading">REPORT SECTIONS</div>
              <div className="craft-insp-card" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                {(
                  [
                    ['includeSummary', 'Executive Summary'],
                    ['includeHierarchy', 'Nested Hierarchy'],
                    ['includeLinkedCourses', 'Linked Courses'],
                    ['includeMappingStatus', 'Mapping Status'],
                    ['includeValidationSection', 'Validation Appendix'],
                  ] as const
                ).map(([key, label]) => (
                  <div
                    key={key}
                    style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, fontSize: 12.5 }}
                  >
                    <span style={{ color: 'var(--text-primary)', fontWeight: 500 }}>{label}</span>
                    <button
                      type="button"
                      role="switch"
                      aria-checked={config[key]}
                      aria-label={`Toggle ${label}`}
                      className="linear-switch"
                      onClick={() => onChangeConfig({ ...config, [key]: !config[key] })}
                    >
                      <span className="linear-switch-thumb" />
                    </button>
                  </div>
                ))}
              </div>
            </div>

            <div className="craft-insp-section">
              <div className="craft-insp-heading">GROUPING</div>
              <div className="craft-insp-seg-pills" style={{ gridTemplateColumns: 'repeat(3, 1fr)' }}>
                {(
                  [
                    ['domain', 'Domain'],
                    ['status', 'Status'],
                    ['taxonomy', 'Taxonomy'],
                  ] as const
                ).map(([val, label]) => (
                  <button
                    key={val}
                    type="button"
                    className={`craft-insp-seg-pill craft-insp-seg-pill--btn ${
                      config.groupBy === val ? 'is-active' : ''
                    }`}
                    onClick={() => onChangeConfig({ ...config, groupBy: val })}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>
          </>
        )}

        {/* TAB 4: INFO */}
        {activeTab === 'info' && (
          <>
            <div className="craft-insp-section">
              <div className="craft-insp-heading">REPORT COVERAGE</div>
              <div className="progress-stat-grid">
                <div className="progress-stat-col">
                  <span className="progress-stat-label">
                    <span className="progress-sq" style={{ background: '#8e8e93' }} aria-hidden="true" />
                    <span>Scope</span>
                  </span>
                  <span className="progress-stat-num">{stats.total}</span>
                </div>
                <div className="progress-stat-col">
                  <span className="progress-stat-label">
                    <span className="progress-sq" style={{ background: '#34c759' }} aria-hidden="true" />
                    <span>Mapped</span>
                  </span>
                  <span className="progress-stat-num">{stats.mapped}</span>
                </div>
                <div className="progress-stat-col">
                  <span className="progress-stat-label">
                    <span className="progress-sq" style={{ background: '#ff9500' }} aria-hidden="true" />
                    <span>Flagged</span>
                  </span>
                  <span className="progress-stat-num">{stats.flagged}</span>
                </div>
              </div>
              <div className="progress-hairline-bar" aria-hidden="true">
                <span
                  className="progress-hairline-seg"
                  style={{ width: `${(stats.mapped / Math.max(1, stats.total)) * 100}%`, background: '#34c759' }}
                />
                <span
                  className="progress-hairline-seg"
                  style={{ width: `${(stats.partial / Math.max(1, stats.total)) * 100}%`, background: '#ff9500' }}
                />
                <span
                  className="progress-hairline-seg"
                  style={{ width: `${(stats.flagged / Math.max(1, stats.total)) * 100}%`, background: '#ff3b30' }}
                />
              </div>
            </div>

            <div className="craft-insp-section">
              <div className="craft-insp-heading">COMPLETENESS</div>
              <div className="craft-insp-card">
                <div style={{ display: 'flex', alignItems: 'center', gap: 7, fontSize: 12.5, fontWeight: 600, color: '#0066cc' }}>
                  <Layers size={13.5} aria-hidden="true" />
                  <span>{stats.included} of {stats.total} tags included</span>
                </div>
                <p style={{ margin: '5px 0 0', fontSize: 12, color: 'var(--text-secondary)', lineHeight: 1.45 }}>
                  {collapsedButIncludedCount > 0
                    ? `${collapsedButIncludedCount} collapsed rows remain preserved in preview and export.`
                    : 'All nested curriculum levels are expanded and included in export.'}
                </p>
              </div>
            </div>

            <div className="craft-insp-section">
              <div className="craft-insp-heading">BASELINE METADATA</div>
              <div className="craft-insp-card">
                <dl className="craft-insp-dl">
                  <dt>Map</dt>
                  <dd>
                    <code style={{ fontFamily: 'var(--font-mono)', fontSize: 11.5 }}>
                      {version?.code ?? setup.mapVersionId}
                    </code>
                  </dd>
                  <dt>Period</dt>
                  <dd>{setup.academicPeriod.replace(' Academic Year', '')}</dd>
                  <dt>Open flags</dt>
                  <dd>{stats.unreviewed} pending</dd>
                </dl>
              </div>
            </div>
          </>
        )}
      </div>
    </aside>
  );
}
