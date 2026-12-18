import { useMemo, useState } from 'react';
import {
  ArrowRight,
  Calendar,
  ChevronDown,
  ChevronRight,
  GitBranch,
  Layers,
  Tag,
  X,
} from 'lucide-react';
import { COURSES, MAP_VERSIONS } from '../data/curriculumData';
import type { ResolvedTag } from '../types/curriculum';
import { deriveValidationFlags } from '../utils/hierarchy';
import { MappingStatusBadge } from './StatusBadge';
import { CoverageProgressWidget } from './CoverageProgressWidget';

interface MappingDetailsPanelProps {
  tag: ResolvedTag | null;
  allTags: ResolvedTag[];
  mapVersionId: string;
  isIncludedInReport?: boolean;
  onSelectTag: (tagId: string) => void;
  onClose: () => void;
}

export function MappingDetailsPanel({
  tag,
  allTags,
  mapVersionId,
  isIncludedInReport,
  onSelectTag,
  onClose,
}: MappingDetailsPanelProps) {
  const [openSections, setOpenSections] = useState({
    properties: true,
    hierarchy: true,
    courses: true,
    progress: true,
  });

  const toggleSection = (key: keyof typeof openSections) => {
    setOpenSections((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const progressStats = useMemo(() => {
    const flags = deriveValidationFlags(allTags);
    return {
      scope: allTags.length,
      mapped: allTags.filter((t) => t.resolvedStatus === 'mapped').length,
      partial: allTags.filter((t) => t.resolvedStatus === 'partially_mapped').length,
      flagged: flags.length,
    };
  }, [allTags]);

  if (!tag) {
    return (
      <aside className="linear-inspector" aria-label="Tag details">
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 14 }}>
          <span style={{ fontSize: 12, fontWeight: 500, color: '#6e747e' }}>Properties</span>
          <button
            type="button"
            className="craft-close-circle"
            onClick={onClose}
            aria-label="Close inspector"
          >
            <X size={11} strokeWidth={2.3} aria-hidden="true" />
          </button>
        </div>
        <p style={{ margin: '12px 0 0', fontSize: 12.5, color: '#8a8f98' }}>
          Select any tag row to inspect its properties, hierarchy links, and associated courses.
        </p>
      </aside>
    );
  }

  const byId = new Map(allTags.map((t) => [t.id, t]));
  const parentTag = tag.parentId ? byId.get(tag.parentId) ?? null : null;
  const childTags = tag.childIds
    .map((cid) => byId.get(cid))
    .filter((t): t is ResolvedTag => Boolean(t));
  const version = MAP_VERSIONS.find((v) => v.id === mapVersionId);

  const levelLabel =
    tag.level === 0
      ? 'Domain (L0)'
      : tag.level === 1
        ? 'Parent Group (L1)'
        : 'Objective (L2)';

  return (
    <aside className="linear-inspector" aria-label={`Properties for ${tag.code}`}>
      {/* Selected Tag Header */}
      <div className="inspector-section">
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
          <span className="code-tag" style={{ color: '#5e646e', fontWeight: 500 }}>
            {tag.code}
          </span>
          <button
            type="button"
            className="craft-close-circle"
            onClick={onClose}
            aria-label="Close properties panel"
          >
            <X size={11} strokeWidth={2.3} aria-hidden="true" />
          </button>
        </div>
        <h2
          style={{
            margin: '6px 0 0',
            fontSize: 14,
            fontWeight: 600,
            color: 'var(--text-primary)',
            lineHeight: 1.35,
          }}
        >
          {tag.title}
        </h2>
        <p style={{ margin: '5px 0 0', fontSize: 12, color: '#6e747e', lineHeight: 1.5 }}>
          {tag.description}
        </p>
      </div>

      {/* Section 1: Properties */}
      <div className="inspector-section">
        <button
          type="button"
          className="inspector-section-toggle"
          aria-expanded={openSections.properties}
          onClick={() => toggleSection('properties')}
        >
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
            <span>Properties</span>
            {openSections.properties ? (
              <ChevronDown size={12} aria-hidden="true" />
            ) : (
              <ChevronRight size={12} aria-hidden="true" />
            )}
          </span>
        </button>

        {openSections.properties && (
          <dl className="inspector-props-grid">
            <dt>Status</dt>
            <dd>
              <MappingStatusBadge status={tag.resolvedStatus} />
            </dd>

            <dt>Level</dt>
            <dd>
              <Layers size={13} color="#8a8f98" aria-hidden="true" />
              <span>{levelLabel}</span>
            </dd>

            <dt>Domain</dt>
            <dd>
              <Tag size={13} color="#8a8f98" aria-hidden="true" />
              <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                {tag.domainTitle}
              </span>
            </dd>

            <dt>Map version</dt>
            <dd>
              <GitBranch size={13} color="#8a8f98" aria-hidden="true" />
              <code style={{ fontFamily: 'var(--font-mono)', fontSize: 12 }}>
                {version?.code ?? mapVersionId}
              </code>
            </dd>

            {typeof isIncludedInReport === 'boolean' && (
              <>
                <dt>In report</dt>
                <dd>{isIncludedInReport ? 'Included' : 'Excluded'}</dd>
              </>
            )}

            <dt>Last audited</dt>
            <dd>
              <Calendar size={13} color="#8a8f98" aria-hidden="true" />
              <span>{tag.lastAudited}</span>
            </dd>
          </dl>
        )}

        {(tag.resolvedReviewNote || tag.resolvedIncompleteReason) && openSections.properties && (
          <div className="quiet-note-block" style={{ marginTop: 12 }}>
            {tag.resolvedIncompleteReason ?? tag.resolvedReviewNote}
          </div>
        )}
      </div>

      {/* Section 2: Hierarchy */}
      <div className="inspector-section">
        <button
          type="button"
          className="inspector-section-toggle"
          aria-expanded={openSections.hierarchy}
          onClick={() => toggleSection('hierarchy')}
        >
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
            <span>Hierarchy</span>
            {openSections.hierarchy ? (
              <ChevronDown size={12} aria-hidden="true" />
            ) : (
              <ChevronRight size={12} aria-hidden="true" />
            )}
          </span>
          <span style={{ fontSize: 11.5, color: '#8a8f98', fontVariantNumeric: 'tabular-nums' }}>
            {childTags.length} {childTags.length === 1 ? 'child' : 'children'}
          </span>
        </button>

        {openSections.hierarchy && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
            {parentTag ? (
              <button
                type="button"
                className="inspector-hover-row"
                onClick={() => onSelectTag(parentTag.id)}
              >
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 7, minWidth: 0 }}>
                  <span className="code-tag">{parentTag.code}</span>
                  <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                    {parentTag.title}
                  </span>
                </span>
                <ArrowRight size={12} color="#8a8f98" style={{ flexShrink: 0 }} aria-hidden="true" />
              </button>
            ) : (
              <span style={{ fontSize: 12, color: '#8a8f98', padding: '2px 0' }}>
                Top-level curriculum domain
              </span>
            )}

            {childTags.length > 0 && (
              <div style={{ marginTop: 4, display: 'flex', flexDirection: 'column', gap: 2 }}>
                {childTags.map((child) => (
                  <button
                    key={child.id}
                    type="button"
                    className="inspector-hover-row"
                    onClick={() => onSelectTag(child.id)}
                  >
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 7, minWidth: 0 }}>
                      <span className="code-tag">{child.code}</span>
                      <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                        {child.title}
                      </span>
                    </span>
                    <ArrowRight size={12} color="#8a8f98" style={{ flexShrink: 0 }} aria-hidden="true" />
                  </button>
                ))}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Section 3: Linked Courses */}
      <div className="inspector-section">
        <button
          type="button"
          className="inspector-section-toggle"
          aria-expanded={openSections.courses}
          onClick={() => toggleSection('courses')}
        >
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
            <span>Linked Courses</span>
            {openSections.courses ? (
              <ChevronDown size={12} aria-hidden="true" />
            ) : (
              <ChevronRight size={12} aria-hidden="true" />
            )}
          </span>
          <span style={{ fontSize: 11.5, color: '#8a8f98', fontVariantNumeric: 'tabular-nums' }}>
            {tag.resolvedCourseIds.length}
          </span>
        </button>

        {openSections.courses && (
          <div>
            {tag.resolvedCourseIds.length > 0 ? (
              tag.resolvedCourseIds.map((cid) => {
                const course = COURSES[cid];
                if (!course) return null;
                return (
                  <div key={cid} className="inspector-course-row">
                    <div className="inspector-course-top">
                      <span className="code-tag" style={{ color: '#5e646e' }}>
                        {course.code}
                      </span>
                      <span className="inspector-course-credits">{course.credits}</span>
                    </div>
                    <div style={{ fontSize: 12.5, fontWeight: 500, color: 'var(--text-primary)', marginTop: 2 }}>
                      {course.title}
                    </div>
                    <div style={{ fontSize: 11.5, color: '#8a8f98', marginTop: 1 }}>
                      {course.phase} · {course.deliveryType}
                    </div>
                  </div>
                );
              })
            ) : (
              <span style={{ fontSize: 12, color: '#8a8f98' }}>
                No linked courses in {version?.code ?? mapVersionId}.
              </span>
            )}
          </div>
        )}
      </div>

      {/* Section 4: Coverage Progress */}
      <div className="inspector-section">
        <button
          type="button"
          className="inspector-section-toggle"
          aria-expanded={openSections.progress}
          onClick={() => toggleSection('progress')}
        >
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
            <span>Coverage Progress</span>
            {openSections.progress ? (
              <ChevronDown size={12} aria-hidden="true" />
            ) : (
              <ChevronRight size={12} aria-hidden="true" />
            )}
          </span>
        </button>

        {openSections.progress && (
          <CoverageProgressWidget
            scopeCount={progressStats.scope}
            mappedCount={progressStats.mapped}
            partialCount={progressStats.partial}
            flaggedCount={progressStats.flagged}
          />
        )}
      </div>
    </aside>
  );
}
