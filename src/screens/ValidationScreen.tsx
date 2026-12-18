import { useMemo, useState } from 'react';
import {
  Check,
  ChevronDown,
  ChevronRight,
  Eye,
  MoreHorizontal,
  RotateCcw,
  Search,
  X,
} from 'lucide-react';
import type { ValidationFlag, ValidationIssueType } from '../types/curriculum';
import { StatusRingIcon } from '../components/StatusBadge';

interface ValidationScreenProps {
  flags: ValidationFlag[];
  reviewedFlagIds: Set<string>;
  selectedTagId: string | null;
  onToggleReviewed: (flagId: string) => void;
  onSelectTag: (tagId: string, openDetails?: boolean) => void;
}

const GROUP_META: { type: ValidationIssueType; title: string }[] = [
  { type: 'no_linked_course', title: 'Unmapped Objectives' },
  { type: 'incomplete_hierarchy', title: 'Incomplete Relationships' },
  { type: 'needs_review', title: 'Needs Coordinator Review' },
];

function getDomainTintClass(domainId: string): string {
  if (domainId === 'CP-000') return 'craft-course-pill--green';
  if (domainId === 'PH-000') return 'craft-course-pill--amber';
  return 'craft-course-pill--blue';
}

export function ValidationScreen({
  flags,
  reviewedFlagIds,
  selectedTagId,
  onToggleReviewed,
  onSelectTag,
}: ValidationScreenProps) {
  const [filterMode, setFilterMode] = useState<'all' | 'pending' | 'reviewed'>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [collapsedGroups, setCollapsedGroups] = useState<Set<ValidationIssueType>>(() => new Set());

  const reviewedCount = flags.filter((f) => reviewedFlagIds.has(f.id)).length;
  const pendingCount = flags.length - reviewedCount;

  const filteredFlags = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return flags.filter((f) => {
      if (filterMode === 'pending' && reviewedFlagIds.has(f.id)) return false;
      if (filterMode === 'reviewed' && !reviewedFlagIds.has(f.id)) return false;
      if (q) {
        const hit =
          f.tagCode.toLowerCase().includes(q) ||
          f.tagTitle.toLowerCase().includes(q) ||
          f.detail.toLowerCase().includes(q);
        if (!hit) return false;
      }
      return true;
    });
  }, [flags, filterMode, reviewedFlagIds, searchQuery]);

  const clearFilters = () => {
    setFilterMode('all');
    setSearchQuery('');
  };

  const toggleGroup = (type: ValidationIssueType) => {
    setCollapsedGroups((prev) => {
      const next = new Set(prev);
      if (next.has(type)) next.delete(type);
      else next.add(type);
      return next;
    });
  };

  return (
    <div className="craft-sheet-scroll">
      <div className="craft-sheet-inner">
        {/* Craft Editorial Header */}
        <header className="craft-sheet-header">
          <div>
            <h1 id="main-heading" tabIndex={-1} className="craft-sheet-title">
              Review & Validation
            </h1>
            <p className="craft-sheet-subtitle">
              Audit unmapped objectives, incomplete hierarchy links, and coordinator sign-off flags prior to report configuration.
            </p>
          </div>
        </header>

        {/* Craft 314 Checklist Filter Pill Bar */}
        <search className="craft-sheet-toolbar" aria-label="Filter validation items">
          <div className="craft-pill-group" role="tablist" aria-label="Filter review items">
            {(
              [
                ['all', 'All', flags.length],
                ['pending', 'Pending', pendingCount],
                ['reviewed', 'Reviewed', reviewedCount],
              ] as const
            ).map(([val, label, count]) => (
              <button
                key={val}
                type="button"
                role="tab"
                aria-selected={filterMode === val}
                className={`craft-filter-pill ${filterMode === val ? 'is-active' : ''}`}
                style={{ height: 28, padding: '0 10px', fontSize: 12.5 }}
                onClick={() => setFilterMode(val)}
              >
                <span>{label}</span>
                <span className="craft-filter-pill-count">{count}</span>
              </button>
            ))}
          </div>

          <div className="linear-inline-search" style={{ width: 204 }}>
            <Search
              size={13}
              strokeWidth={1.7}
              style={{ position: 'absolute', left: 9, color: 'var(--text-muted)', pointerEvents: 'none' }}
              aria-hidden="true"
            />
            <label htmlFor="validation-search" className="visually-hidden">
              Search flagged items
            </label>
            <input
              id="validation-search"
              type="search"
              placeholder="Search flagged tags..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              autoCorrect="off"
              spellCheck={false}
            />
            {searchQuery && (
              <button
                type="button"
                className="search-clear-btn"
                onClick={() => setSearchQuery('')}
                aria-label="Clear search"
              >
                <X size={10} strokeWidth={2.3} aria-hidden="true" />
              </button>
            )}
          </div>
        </search>

        {/* Craft 314 Collapsible Checklist Sections */}
        {flags.length === 0 ? (
          <div className="empty-state">
            <h2>No review flags in the selected scope</h2>
            <p>All scoped tags have linked courses and no open review notes.</p>
          </div>
        ) : filteredFlags.length === 0 ? (
          <div className="empty-state">
            <div className="empty-state-icon" aria-hidden="true">
              <Search size={18} />
            </div>
            <h2>No flagged items matching current filters</h2>
            <p>Clear your active criteria to inspect every flagged curriculum record.</p>
            <button type="button" className="btn btn-secondary" onClick={clearFilters}>
              Clear Filters
            </button>
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 22, marginTop: 18 }}>
            {GROUP_META.map((group) => {
              const groupItems = filteredFlags.filter((f) => f.issueType === group.type);
              if (groupItems.length === 0) return null;
              const isCollapsed = collapsedGroups.has(group.type);

              return (
                <section key={group.type} aria-label={group.title}>
                  <div className="craft-section-head" style={{ marginBottom: 8 }}>
                    <button
                      type="button"
                      className="craft-section-toggle"
                      aria-expanded={!isCollapsed}
                      onClick={() => toggleGroup(group.type)}
                    >
                      {isCollapsed ? <ChevronRight size={13} /> : <ChevronDown size={13} />}
                      <span style={{ fontWeight: 600, color: 'var(--text-primary)' }}>
                        {group.title}
                      </span>
                      <span style={{ color: 'var(--text-muted)', fontSize: 12 }}>
                        · {groupItems.length}
                      </span>
                    </button>
                    <MoreHorizontal size={14} color="#aeaeb2" aria-hidden="true" />
                  </div>

                  {!isCollapsed && (
                    <div className="craft-validation-list">
                      {groupItems.map((flag) => {
                        const isReviewed = reviewedFlagIds.has(flag.id);
                        const isSelected = selectedTagId === flag.tagId;
                        const ringStatus = isReviewed
                          ? 'reviewed'
                          : flag.issueType === 'no_linked_course'
                            ? 'unmapped'
                            : flag.issueType === 'incomplete_hierarchy'
                              ? 'incomplete'
                              : 'needs_review';

                        return (
                          <div
                            key={flag.id}
                            className={`craft-validation-row ${isSelected ? 'is-selected' : ''} ${
                              isReviewed ? 'is-reviewed' : ''
                            }`}
                            onClick={() => onSelectTag(flag.tagId, true)}
                          >
                            <input
                              type="checkbox"
                              checked={isReviewed}
                              onClick={(e) => e.stopPropagation()}
                              onChange={() => onToggleReviewed(flag.id)}
                              aria-label={`Mark ${flag.tagCode} as reviewed`}
                              style={{ marginTop: 2 }}
                            />

                            <div style={{ flex: 1, minWidth: 0 }}>
                              <div style={{ display: 'flex', alignItems: 'center', gap: 8, minWidth: 0 }}>
                                <span className="code-tag">{flag.tagCode}</span>
                                <StatusRingIcon status={ringStatus} size={14} />
                                <span
                                  className="linear-row-title"
                                  style={{
                                    textDecoration: isReviewed ? 'line-through' : 'none',
                                  }}
                                >
                                  {flag.tagTitle}
                                </span>
                              </div>
                              <div className="craft-validation-reason" title={flag.detail}>
                                {flag.detail}
                              </div>
                            </div>

                            <div
                              className="linear-row-right"
                              onClick={(e) => e.stopPropagation()}
                            >
                              <span
                                className={`craft-course-pill ${getDomainTintClass(flag.domainId)}`}
                              >
                                {flag.domainTitle.split(/[\s,]+/)[0]}
                              </span>

                              <button
                                type="button"
                                className="craft-tactile-pill"
                                onClick={() => onSelectTag(flag.tagId, true)}
                              >
                                <Eye size={13} strokeWidth={1.7} aria-hidden="true" />
                                <span>Inspect</span>
                              </button>

                              <button
                                type="button"
                                className={`craft-tactile-pill ${isReviewed ? 'is-active' : ''}`}
                                aria-pressed={isReviewed}
                                onClick={() => onToggleReviewed(flag.id)}
                              >
                                {isReviewed ? (
                                  <>
                                    <RotateCcw size={12.5} strokeWidth={1.7} aria-hidden="true" />
                                    <span>Reviewed</span>
                                  </>
                                ) : (
                                  <>
                                    <Check size={13} strokeWidth={1.9} aria-hidden="true" />
                                    <span>Mark reviewed</span>
                                  </>
                                )}
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </section>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
