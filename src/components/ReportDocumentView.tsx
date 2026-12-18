import { COURSES, CURRICULA, DEMO_INSTITUTION, MAP_VERSIONS, TAXONOMY_OPTIONS } from '../data/curriculumData';
import type {
  MappingStatus,
  ReportConfigState,
  ReportSetupState,
  ResolvedTag,
  ValidationFlag,
} from '../types/curriculum';
import { STATUS_LABELS, sortTagsForReport } from '../utils/hierarchy';
import { MappingStatusBadge, ReviewStateBadge } from './StatusBadge';

interface ReportDocumentViewProps {
  setup: ReportSetupState;
  config: ReportConfigState;
  includedTags: ResolvedTag[];
  flags: ValidationFlag[];
  reviewedFlagIds: Set<string>;
  generatedDateLabel: string;
  collapsedAtPreviewCount: number;
  forPrint?: boolean;
  embedded?: boolean;
}

export function ReportDocumentView({
  setup,
  config,
  includedTags,
  flags,
  reviewedFlagIds,
  generatedDateLabel,
  collapsedAtPreviewCount,
  forPrint = false,
  embedded = false,
}: ReportDocumentViewProps) {
  const curriculum = CURRICULA.find((c) => c.id === setup.curriculumId);
  const version = MAP_VERSIONS.find((v) => v.id === setup.mapVersionId);
  const taxonomy = TAXONOMY_OPTIONS.find((t) => t.id === setup.taxonomyId);

  const domains = includedTags.filter((t) => t.level === 0);
  const includedIdSet = new Set(includedTags.map((t) => t.id));
  const scopedFlags = flags.filter((f) => includedIdSet.has(f.tagId));

  const leafTags = includedTags.filter((t) => t.level === 2);
  const mappedCount = leafTags.filter((t) => t.resolvedStatus === 'mapped').length;
  const partialCount = leafTags.filter((t) => t.resolvedStatus === 'partially_mapped').length;
  const unmappedCount = leafTags.filter((t) => t.resolvedStatus === 'unmapped').length;
  const reviewCount = leafTags.filter((t) => t.resolvedStatus === 'needs_review').length;

  // Build grouped slices according to config.groupBy
  const renderGroupedHierarchy = () => {
    if (config.groupBy === 'domain') {
      // Group by top-level domain, preserving nested indentation across all 3 levels
      const domainIds = Array.from(new Set(includedTags.map((t) => t.domainId)));
      return domainIds.map((domainId, idx) => {
        const domainTags = includedTags.filter((t) => t.domainId === domainId);
        const domainNode = domainTags.find((t) => t.level === 0);
        const domainLabel = domainNode?.title ?? domainTags[0]?.domainTitle ?? domainId;

        // Sort children within each parent while keeping tree hierarchy intact
        const orderedRows: ResolvedTag[] = [];
        const addWithChildren = (parentId: string | null) => {
          const siblings = domainTags.filter((t) => t.parentId === parentId);
          const sortedSiblings = sortTagsForReport(siblings, config.sortBy);
          for (const node of sortedSiblings) {
            orderedRows.push(node);
            addWithChildren(node.id);
          }
        };
        if (domainNode) {
          orderedRows.push(domainNode);
          addWithChildren(domainNode.id);
        } else {
          orderedRows.push(...sortTagsForReport(domainTags, config.sortBy));
        }

        return (
          <div
            key={domainId}
            id={!forPrint ? `doc-domain-${domainId}` : undefined}
            style={{ marginTop: idx === 0 ? 12 : 24 }}
          >
            <h3>
              {domainNode ? `${domainNode.code} — ` : ''}
              {domainLabel} ({domainTags.length} included tags)
            </h3>
            <table className="doc-table">
              <thead>
                <tr>
                  <th scope="col" style={{ width: 92 }}>Code</th>
                  <th scope="col">Curriculum Tag Hierarchy</th>
                  {config.includeLinkedCourses && <th scope="col" style={{ width: '30%' }}>Linked Courses</th>}
                  {config.includeMappingStatus && <th scope="col" style={{ width: 128 }}>Status</th>}
                </tr>
              </thead>
              <tbody>
                {orderedRows.map((tag) => (
                  <tr
                    key={tag.id}
                    className={tag.level === 0 ? 'is-doc-level-0' : undefined}
                  >
                    <td style={{ fontFamily: 'var(--font-mono)', fontSize: 11.5, whiteSpace: 'nowrap' }}>
                      {tag.code}
                    </td>
                    <td>
                      <div style={{ paddingLeft: tag.level * 18 }}>
                        <span style={{ fontWeight: tag.level < 2 ? 600 : 400 }}>
                          {tag.level === 2 ? '• ' : ''}
                          {tag.title}
                        </span>
                        {tag.level === 2 && (
                          <div style={{ fontSize: 11.5, color: 'var(--text-muted)', marginTop: 2 }}>
                            {tag.description}
                          </div>
                        )}
                      </div>
                    </td>
                    {config.includeLinkedCourses && (
                      <td>
                        {tag.resolvedCourseIds.length > 0 ? (
                          <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                            {tag.resolvedCourseIds.map((cid) => {
                              const c = COURSES[cid];
                              return (
                                <span key={cid} style={{ fontSize: 11.5 }}>
                                  <strong style={{ fontFamily: 'var(--font-mono)' }}>{cid}</strong>
                                  {c ? ` · ${c.title}` : ''}
                                </span>
                              );
                            })}
                          </div>
                        ) : (
                          <span style={{ fontSize: 11.5, color: 'var(--text-danger)' }}>
                            No linked course
                          </span>
                        )}
                      </td>
                    )}
                    {config.includeMappingStatus && (
                      <td>
                        <MappingStatusBadge status={tag.resolvedStatus} />
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        );
      });
    }

    if (config.groupBy === 'status') {
      const order: MappingStatus[] = ['mapped', 'partially_mapped', 'needs_review', 'unmapped'];
      return order.map((st) => {
        const items = sortTagsForReport(
          includedTags.filter((t) => t.resolvedStatus === st),
          config.sortBy
        );
        if (items.length === 0) return null;
        return (
          <div key={st} style={{ marginTop: 18 }}>
            <h3>
              {STATUS_LABELS[st]} ({items.length} tags)
            </h3>
            <table className="doc-table">
              <thead>
                <tr>
                  <th scope="col" style={{ width: 92 }}>Code</th>
                  <th scope="col">Tag Title & Parent Path</th>
                  {config.includeLinkedCourses && <th scope="col" style={{ width: '32%' }}>Linked Courses</th>}
                </tr>
              </thead>
              <tbody>
                {items.map((tag) => (
                  <tr key={tag.id}>
                    <td style={{ fontFamily: 'var(--font-mono)', fontSize: 11.5 }}>{tag.code}</td>
                    <td>
                      <div style={{ fontWeight: 550 }}>{tag.title}</div>
                      <div style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>
                        {tag.domainTitle} · {tag.parentPath}
                      </div>
                    </td>
                    {config.includeLinkedCourses && (
                      <td style={{ fontSize: 11.5 }}>
                        {tag.resolvedCourseIds.length > 0
                          ? tag.resolvedCourseIds.join(', ')
                          : 'None linked'}
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        );
      });
    }

    // Group by taxonomy
    const taxonomies = Array.from(new Set(includedTags.map((t) => t.taxonomyLabel)));
    return taxonomies.map((taxLabel) => {
      const items = sortTagsForReport(
        includedTags.filter((t) => t.taxonomyLabel === taxLabel),
        config.sortBy
      );
      return (
        <div key={taxLabel} style={{ marginTop: 18 }}>
          <h3>
            {taxLabel} ({items.length} tags)
          </h3>
          <table className="doc-table">
            <thead>
              <tr>
                <th scope="col" style={{ width: 92 }}>Code</th>
                <th scope="col">Tag Title & Parent Path</th>
                {config.includeLinkedCourses && <th scope="col" style={{ width: '28%' }}>Linked Courses</th>}
                {config.includeMappingStatus && <th scope="col" style={{ width: 124 }}>Status</th>}
              </tr>
            </thead>
            <tbody>
              {items.map((tag) => (
                <tr key={tag.id}>
                  <td style={{ fontFamily: 'var(--font-mono)', fontSize: 11.5 }}>{tag.code}</td>
                  <td>
                    <div style={{ fontWeight: tag.level < 2 ? 600 : 450 }}>{tag.title}</div>
                    <div style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>{tag.parentPath}</div>
                  </td>
                  {config.includeLinkedCourses && (
                    <td style={{ fontSize: 11.5 }}>
                      {tag.resolvedCourseIds.length > 0
                        ? tag.resolvedCourseIds.join(', ')
                        : 'None linked'}
                    </td>
                  )}
                  {config.includeMappingStatus && (
                    <td>
                      <MappingStatusBadge status={tag.resolvedStatus} />
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      );
    });
  };

  return (
    <article
      className={embedded ? undefined : 'report-document'}
      aria-label="Curriculum Mapping Report Document"
    >
      {!embedded && (
        <div className="doc-institution-strip">
          <span>{DEMO_INSTITUTION.name}</span>
          <span>Curriculum Mapping Report</span>
        </div>
      )}

      <h2 className="doc-title" style={{ fontSize: 24, marginTop: embedded ? 0 : 20 }}>
        {config.finalTitle.trim() || setup.reportTitle}
      </h2>
      <p className="doc-date-line">
        {DEMO_INSTITUTION.name} · Generated {generatedDateLabel} · Prepared by{' '}
        {config.preparedBy.trim() || 'Curriculum Office'}
      </p>

      {embedded ? (
        <div className="craft-editorial-callout" aria-label="Report metadata summary">
          <div className="craft-editorial-callout-top">
            <div>
              <div className="craft-editorial-callout-eyebrow">
                INSTITUTIONAL CURRICULUM REPORT · {version?.code ?? setup.mapVersionId}
              </div>
              <div className="craft-editorial-callout-headline">
                All {includedTags.length} included tags rendered across 3 hierarchy levels
                {collapsedAtPreviewCount > 0
                  ? ` (${collapsedAtPreviewCount} collapsed rows preserved)`
                  : ''}
              </div>
            </div>
            <span className="craft-version-badge" style={{ background: '#ffffff' }}>
              {version?.code} · {version?.status}
            </span>
          </div>
          <div className="craft-editorial-callout-grid">
            <span className="preview-prop-pair">
              <span className="preview-prop-key">Programme</span>
              <span className="preview-prop-val">{curriculum?.shortName ?? setup.curriculumId}</span>
            </span>
            <span className="preview-prop-pair">
              <span className="preview-prop-key">Period</span>
              <span className="preview-prop-val">{setup.academicPeriod}</span>
            </span>
            <span className="preview-prop-pair">
              <span className="preview-prop-key">Taxonomy</span>
              <span className="preview-prop-val">{taxonomy?.label ?? 'All'}</span>
            </span>
          </div>
        </div>
      ) : (
        <dl className="doc-meta-grid">
          <div className="doc-meta-item">
            <dt>Curriculum Programme</dt>
            <dd>{curriculum?.name ?? setup.curriculumId}</dd>
          </div>
          <div className="doc-meta-item">
            <dt>Academic Period</dt>
            <dd>{setup.academicPeriod}</dd>
          </div>
          <div className="doc-meta-item">
            <dt>Curriculum Map Version</dt>
            <dd>
              <code style={{ fontFamily: 'var(--font-mono)' }}>{version?.code}</code> ({version?.status})
            </dd>
          </div>
          <div className="doc-meta-item">
            <dt>Map Published Date</dt>
            <dd>{version?.publishedDate ?? '—'}</dd>
          </div>
          <div className="doc-meta-item">
            <dt>Tag Taxonomy</dt>
            <dd>{taxonomy?.label ?? 'All'}</dd>
          </div>
          <div className="doc-meta-item">
            <dt>Included Records</dt>
            <dd>{includedTags.length} tags across 3 levels</dd>
          </div>
        </dl>
      )}

      {!embedded && (
        <div className="quiet-note-block" style={{ marginBottom: 14 }}>
          <strong style={{ color: 'var(--text-primary)' }}>Completeness verification:</strong> This document renders all{' '}
          <strong>{includedTags.length}</strong> included hierarchy tags from map version{' '}
          <strong>{version?.code}</strong>, independent of on-screen row expansion.
          {collapsedAtPreviewCount > 0 && (
            <>
              {' '}
              ({collapsedAtPreviewCount} nested tags currently collapsed in the workspace are included below.)
            </>
          )}
        </div>
      )}

      {config.reportNotes.trim() && (
        <div className="quiet-note-block" style={{ marginBottom: 8 }}>
          <strong
            style={{
              color: 'var(--text-primary)',
              whiteSpace: 'nowrap',
              flexShrink: 0,
            }}
          >
            Coordinator Notes
          </strong>
          <span>{config.reportNotes}</span>
        </div>
      )}

      {/* Section 1: Executive Overview */}
      {config.includeSummary && (
        <section
          id={!forPrint ? 'doc-section-summary' : undefined}
          className="doc-section"
        >
          <h2>1. Executive Overview & Mapping Coverage</h2>
          <p>
            This report summarizes curriculum tag-to-course relationships for{' '}
            <strong>{curriculum?.name}</strong> under curriculum map version{' '}
            <strong>{version?.code}</strong> ({version?.publishedDate}). Across{' '}
            <strong>{includedTags.length}</strong> included tags ({leafTags.length} leaf learning objectives),{' '}
            <strong>{mappedCount}</strong> objectives are fully mapped,{' '}
            <strong>{partialCount}</strong> are partially mapped,{' '}
            <strong>{reviewCount}</strong> require coordinator verification, and{' '}
            <strong>{unmappedCount}</strong> currently have no linked course.
          </p>

          <table className="doc-table">
            <thead>
              <tr>
                <th scope="col">Curriculum Domain</th>
                <th scope="col">Leaf Objectives</th>
                <th scope="col">Mapped</th>
                <th scope="col">Partially Mapped</th>
                <th scope="col">Unmapped / Needs Review</th>
              </tr>
            </thead>
            <tbody>
              {(domains.length > 0 ? domains : includedTags.filter((t) => t.level === 1)).map((dom) => {
                const branch = includedTags.filter((t) => t.domainId === dom.domainId);
                const branchLeafs = branch.filter((t) => t.level === 2);
                return (
                  <tr key={dom.id}>
                    <td>
                      <strong style={{ fontFamily: 'var(--font-mono)', marginRight: 6 }}>{dom.code}</strong>
                      {dom.title}
                    </td>
                    <td style={{ fontVariantNumeric: 'tabular-nums', fontWeight: 600 }}>
                      {branchLeafs.length}
                    </td>
                    <td style={{ fontVariantNumeric: 'tabular-nums' }}>
                      {branchLeafs.filter((t) => t.resolvedStatus === 'mapped').length}
                    </td>
                    <td style={{ fontVariantNumeric: 'tabular-nums' }}>
                      {branchLeafs.filter((t) => t.resolvedStatus === 'partially_mapped').length}
                    </td>
                    <td style={{ fontVariantNumeric: 'tabular-nums' }}>
                      {
                        branchLeafs.filter(
                          (t) =>
                            t.resolvedStatus === 'unmapped' || t.resolvedStatus === 'needs_review'
                        ).length
                      }
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </section>
      )}

      {/* Section 2: Hierarchical Mapping */}
      {config.includeHierarchy && (
        <>
          {!forPrint && <div className="doc-page-break-hint">Page break · Full Mapping Detail</div>}
          <section
            id={!forPrint ? 'doc-section-hierarchy' : undefined}
            className="doc-section page-break-before"
          >
            <h2>
              {config.includeSummary ? '2.' : '1.'} Hierarchical Curriculum Tag Mapping
            </h2>
            <p>
              All included parent, child, and grandchild tags from <strong>{version?.code}</strong>{' '}
              are expanded in full below. Grouping: <strong>{config.groupBy}</strong>.
            </p>
            {renderGroupedHierarchy()}
          </section>
        </>
      )}

      {/* Section 3: Review & Validation Exceptions */}
      {config.includeValidationSection && (
        <>
          {!forPrint && <div className="doc-page-break-hint">Page break · Review Exceptions</div>}
          <section
            id={!forPrint ? 'doc-section-validation' : undefined}
            className="doc-section page-break-before"
          >
            <h2>
              {[config.includeSummary, config.includeHierarchy].filter(Boolean).length + 1}. Review & Validation Appendix
            </h2>
            <p>
              The table below records items flagged during pre-export audit along with coordinator acknowledgement status.
            </p>
            {scopedFlags.length === 0 ? (
              <p>No flagged exceptions exist within the included tag scope.</p>
            ) : (
              <table className="doc-table">
                <thead>
                  <tr>
                    <th scope="col" style={{ width: 88 }}>Code</th>
                    <th scope="col">Affected Tag</th>
                    <th scope="col">Flagged Condition</th>
                    <th scope="col" style={{ width: 132 }}>Review Status</th>
                  </tr>
                </thead>
                <tbody>
                  {scopedFlags.map((flag) => {
                    const isReviewed = reviewedFlagIds.has(flag.id);
                    return (
                      <tr key={flag.id}>
                        <td style={{ fontFamily: 'var(--font-mono)', fontSize: 11.5 }}>{flag.tagCode}</td>
                        <td>
                          <div style={{ fontWeight: 550 }}>{flag.tagTitle}</div>
                          <div style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>{flag.domainTitle}</div>
                        </td>
                        <td>
                          <div style={{ fontWeight: 550 }}>{flag.summary}</div>
                          <div style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>{flag.detail}</div>
                        </td>
                        <td>
                          <ReviewStateBadge reviewed={isReviewed} issueType={flag.issueType} />
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            )}
          </section>
        </>
      )}

      <footer
        style={{
          marginTop: 36,
          paddingTop: 14,
          borderTop: '1px solid var(--border-default)',
          display: 'flex',
          justifyContent: 'space-between',
          gap: 12,
          fontSize: 11,
          color: 'var(--text-muted)',
          flexWrap: 'wrap',
        }}
      >
        <span>
          Curriculum Mapping Report Studio · Map {version?.code} · {setup.academicPeriod}
        </span>
        <span>{DEMO_INSTITUTION.disclaimer}</span>
      </footer>
    </article>
  );
}
