import { Fragment, useMemo } from 'react';
import {
  Calendar,
  CheckCircle2,
  GitBranch,
  ShieldAlert,
  Tag,
} from 'lucide-react';
import { COURSES, MAP_VERSIONS } from '../data/curriculumData';
import type {
  MappingStatus,
  ReportSetupState,
  ResolvedTag,
  ValidationFlag,
} from '../types/curriculum';
import { MappingStatusBadge, StatusRingIcon } from './StatusBadge';

export type StudioInspectorTab = 'details' | 'info';

const READONLY_STATUS_LABEL: Record<MappingStatus, string> = {
  mapped: 'Mapped',
  partially_mapped: 'Partially mapped',
  needs_review: 'Needs review',
  unmapped: 'Unmapped',
};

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
  onSelectTag: (tagId: string) => void;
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
  onSelectTag,
}: CraftStudioInspectorProps) {
  const version = MAP_VERSIONS.find((v) => v.id === setup.mapVersionId);

  const byId = useMemo(() => new Map(scopedTags.map((t) => [t.id, t])), [scopedTags]);

  const ancestorChain = useMemo(() => {
    if (!selectedTag) return [];
    const chain: ResolvedTag[] = [];
    let cursor = selectedTag.parentId ? byId.get(selectedTag.parentId) ?? null : null;
    while (cursor) {
      chain.unshift(cursor);
      cursor = cursor.parentId ? byId.get(cursor.parentId) ?? null : null;
    }
    return chain;
  }, [selectedTag, byId]);

  const stats = useMemo(() => {
    const mapped = scopedTags.filter((t) => t.resolvedStatus === 'mapped').length;
    const partial = scopedTags.filter((t) => t.resolvedStatus === 'partially_mapped').length;
    const unreviewed = flags.filter((f) => !reviewedFlagIds.has(f.id)).length;
    const domains = scopedTags
      .filter((t) => t.level === 0)
      .map((dom) => {
        const dTags = scopedTags.filter((t) => t.domainId === dom.id);
        const mappedCount = dTags.filter((t) => t.resolvedStatus === 'mapped').length;
        const pct = dTags.length > 0 ? Math.round((mappedCount / dTags.length) * 100) : 0;
        return {
          id: dom.id,
          code: dom.code,
          title: dom.title,
          mapped: mappedCount,
          total: dTags.length,
          pct,
        };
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

  const levelLabel = selectedTag
    ? selectedTag.level === 0
      ? 'Domain (L0)'
      : selectedTag.level === 1
        ? 'Parent Group (L1)'
        : 'Objective (L2)'
    : '—';

  return (
    <aside className="craft-studio-inspector" aria-label="Studio Inspector">
      {/* Simplified 2-Tab Craft Inspector Header (Details | Report Info) */}
      <div className="craft-inspector-tabs" role="tablist" aria-label="Inspector sections">
        {(
          [
            ['details', 'Details'],
            ['info', 'Report Info'],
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
        {/* TAB 1: DETAILS (Read-Only Tag Inspector) */}
        {activeTab === 'details' && (
          <>
            {selectedTag ? (
              <>
                <div className="craft-insp-section">
                  <div className="craft-insp-heading">SELECTED TAG</div>
                  <div className="craft-insp-card">
                    <div
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: 6,
                        marginBottom: 6,
                      }}
                    >
                      <span className="code-tag">{selectedTag.code}</span>
                      <span style={{ fontSize: 11, color: 'var(--text-muted)', fontWeight: 500 }}>
                        {levelLabel}
                      </span>
                    </div>
                    <div
                      style={{
                        fontSize: 13.5,
                        fontWeight: 600,
                        color: 'var(--text-primary)',
                        lineHeight: 1.35,
                      }}
                    >
                      {selectedTag.title}
                    </div>

                    {/* Full Parent Path Breadcrumb immediately beneath selected tag header */}
                    <nav
                      className="craft-insp-breadcrumb"
                      aria-label="Tag hierarchy parent path"
                    >
                      {ancestorChain.length === 0 ? (
                        <span className="craft-insp-crumb-current">
                          {selectedTag.code} · Top-level Domain
                        </span>
                      ) : (
                        <>
                          {ancestorChain.map((anc) => (
                            <Fragment key={anc.id}>
                              <button
                                type="button"
                                className="craft-insp-crumb-btn"
                                title={`Inspect ${anc.code} ${anc.title}`}
                                onClick={() => onSelectTag(anc.id)}
                              >
                                {anc.code}
                              </button>
                              <span className="craft-insp-crumb-sep" aria-hidden="true">
                                &gt;
                              </span>
                            </Fragment>
                          ))}
                          <span className="craft-insp-crumb-current" aria-current="location">
                            {selectedTag.code}
                          </span>
                        </>
                      )}
                    </nav>

                    <p
                      style={{
                        margin: '8px 0 0',
                        fontSize: 12,
                        color: 'var(--text-secondary)',
                        lineHeight: 1.45,
                      }}
                    >
                      {selectedTag.description}
                    </p>
                  </div>
                </div>

                {/* Strictly Read-Only Mapping Status Pill + Contextual Note */}
                <div className="craft-insp-section">
                  <div className="craft-insp-heading">MAPPING STATUS</div>
                  <div className="craft-readonly-status-row">
                    <span
                      className={`craft-readonly-pill craft-readonly-pill--${selectedTag.resolvedStatus}`}
                    >
                      <StatusRingIcon status={selectedTag.resolvedStatus} size={13.5} />
                      <span>{READONLY_STATUS_LABEL[selectedTag.resolvedStatus]}</span>
                    </span>
                    <span className="craft-readonly-tag">Read-only</span>
                  </div>
                  {selectedTag.resolvedReviewNote && (
                    <div className="craft-insp-note">
                      <ShieldAlert
                        size={13}
                        color="#b45309"
                        style={{ flexShrink: 0, marginTop: 1 }}
                        aria-hidden="true"
                      />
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
                        <Tag size={12} color="#5e6470" aria-hidden="true" />
                        <span
                          style={{
                            overflow: 'hidden',
                            textOverflow: 'ellipsis',
                            whiteSpace: 'nowrap',
                          }}
                        >
                          {selectedTag.domainTitle}
                        </span>
                      </dd>
                      <dt>Map</dt>
                      <dd>
                        <GitBranch size={12} color="#5e6470" aria-hidden="true" />
                        <code style={{ fontFamily: 'var(--font-mono)', fontSize: 11.5 }}>
                          {version?.code ?? setup.mapVersionId}
                        </code>
                      </dd>
                      <dt>Audited</dt>
                      <dd>
                        <Calendar size={12} color="#5e6470" aria-hidden="true" />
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
                    <div
                      className="craft-insp-card"
                      style={{ fontSize: 12, color: 'var(--text-muted)' }}
                    >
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
                              <code
                                style={{
                                  fontFamily: 'var(--font-mono)',
                                  fontSize: 11.5,
                                  fontWeight: 600,
                                  color: 'var(--text-primary)',
                                }}
                              >
                                {course.code}
                              </code>
                              <span className="inspector-course-credits">{course.credits}</span>
                            </div>
                            <div
                              style={{
                                fontSize: 12,
                                fontWeight: 500,
                                color: 'var(--text-primary)',
                                marginTop: 2,
                              }}
                            >
                              {course.title}
                            </div>
                            <div
                              style={{
                                fontSize: 11,
                                color: 'var(--text-muted)',
                                marginTop: 1,
                              }}
                            >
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
                <div
                  className="craft-insp-card"
                  style={{ fontSize: 12.5, color: 'var(--text-secondary)', lineHeight: 1.5 }}
                >
                  Select any curriculum tag or click <strong>Inspect</strong> on a validation flag to
                  view its metadata, parent path, and linked courses.
                </div>
              </div>
            )}
          </>
        )}

        {/* TAB 2: REPORT INFO (Coverage, Completeness, Domain Progress, Baseline Metadata) */}
        {activeTab === 'info' && (
          <>
            <div className="craft-insp-section">
              <div className="craft-insp-heading">REPORT COVERAGE</div>
              <div className="progress-stat-grid">
                <div className="progress-stat-col">
                  <span className="progress-stat-label">
                    <span
                      className="progress-sq"
                      style={{ background: '#5e6470' }}
                      aria-hidden="true"
                    />
                    <span>Scope</span>
                  </span>
                  <span className="progress-stat-num">{stats.total}</span>
                </div>
                <div className="progress-stat-col">
                  <span className="progress-stat-label">
                    <span
                      className="progress-sq"
                      style={{ background: '#248a3d' }}
                      aria-hidden="true"
                    />
                    <span>Mapped</span>
                  </span>
                  <span className="progress-stat-num">{stats.mapped}</span>
                </div>
                <div className="progress-stat-col">
                  <span className="progress-stat-label">
                    <span
                      className="progress-sq"
                      style={{ background: '#c96a00' }}
                      aria-hidden="true"
                    />
                    <span>Flagged</span>
                  </span>
                  <span className="progress-stat-num">{stats.flagged}</span>
                </div>
              </div>
              <div className="progress-hairline-bar" aria-hidden="true">
                <span
                  className="progress-hairline-seg"
                  style={{
                    width: `${(stats.mapped / Math.max(1, stats.total)) * 100}%`,
                    background: '#248a3d',
                  }}
                />
                <span
                  className="progress-hairline-seg"
                  style={{
                    width: `${(stats.partial / Math.max(1, stats.total)) * 100}%`,
                    background: '#d97706',
                  }}
                />
                <span
                  className="progress-hairline-seg"
                  style={{
                    width: `${(stats.flagged / Math.max(1, stats.total)) * 100}%`,
                    background: '#dc2626',
                  }}
                />
              </div>
            </div>

            <div className="craft-insp-section">
              <div className="craft-insp-heading">COMPLETENESS</div>
              <div className="craft-completeness-card">
                <div className="craft-completeness-card-title">
                  <CheckCircle2 size={14} color="#15693b" aria-hidden="true" />
                  <span>Completeness Guaranteed</span>
                </div>
                <p className="craft-completeness-card-body">
                  {stats.included === stats.total
                    ? `All ${stats.total} tags included in Preview & Export — even when collapsed on screen.`
                    : `${stats.included} of ${stats.total} selected tags included in Preview & Export — even when collapsed on screen.`}
                </p>
                {collapsedButIncludedCount > 0 && (
                  <p
                    className="craft-completeness-card-body"
                    style={{ marginTop: 4, fontSize: 11.5, fontWeight: 500 }}
                  >
                    {collapsedButIncludedCount}{' '}
                    {collapsedButIncludedCount === 1 ? 'collapsed row' : 'collapsed rows'} currently
                    preserved.
                  </p>
                )}
              </div>
            </div>

            <div className="craft-insp-section">
              <div className="craft-insp-heading">DOMAIN PROGRESS</div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                {stats.domains.map((dom) => (
                  <button
                    key={dom.id}
                    type="button"
                    className="craft-insp-card craft-insp-card--btn"
                    onClick={() => onSelectTag(dom.id)}
                  >
                    <div
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: 6,
                      }}
                    >
                      <span
                        style={{
                          fontSize: 12,
                          fontWeight: 600,
                          color: 'var(--text-primary)',
                          overflow: 'hidden',
                          textOverflow: 'ellipsis',
                          whiteSpace: 'nowrap',
                        }}
                      >
                        {dom.title}
                      </span>
                      <span
                        style={{
                          fontFamily: 'var(--font-mono)',
                          fontSize: 11,
                          color: 'var(--text-muted)',
                          whiteSpace: 'nowrap',
                        }}
                      >
                        {dom.mapped}/{dom.total}
                      </span>
                    </div>
                    <div className="craft-insp-bar-track" style={{ marginTop: 6 }}>
                      <div className="craft-insp-bar-fill" style={{ width: `${dom.pct}%` }} />
                    </div>
                  </button>
                ))}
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
                    <span style={{ fontSize: 11, color: 'var(--text-muted)' }}>
                      · {version?.status ?? 'Current'}
                    </span>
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
