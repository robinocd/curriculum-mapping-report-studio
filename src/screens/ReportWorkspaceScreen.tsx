import { useEffect, useMemo, useRef, useState } from 'react';
import {
  BookOpen,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  ChevronsDownUp,
  ChevronsUpDown,
  ListFilter,
  Plus,
  Search,
  Shield,
  SlidersHorizontal,
  Stethoscope,
  X,
} from 'lucide-react';
import type { MappingStatus, ResolvedTag } from '../types/curriculum';
import {
  STATUS_LABELS,
  filterHierarchyTags,
  getDescendantIds,
  getVisibleExpandedRows,
} from '../utils/hierarchy';
import { StatusRingIcon } from '../components/StatusBadge';

interface ReportWorkspaceScreenProps {
  mapVersionId: string;
  scopedTags: ResolvedTag[];
  expandedIds: Set<string>;
  excludedTagIds: Set<string>;
  selectedTagId: string | null;
  onToggleExpand: (tagId: string) => void;
  onExpandBranch: (domainId: string) => void;
  onExpandAll: () => void;
  onCollapseAll: () => void;
  onToggleIncludeTag: (tagId: string, includeSubtreeIds: string[]) => void;
  onToggleIncludeAll: (includeAll: boolean) => void;
  onSelectTag: (tagId: string, openDetails?: boolean) => void;
}

interface DisplayPropsState {
  coursePills: boolean;
  parentPath: boolean;
  taxonomy: boolean;
  auditDate: boolean;
}

const DEFAULT_DISPLAY: DisplayPropsState = {
  coursePills: true,
  parentPath: false,
  taxonomy: false,
  auditDate: true,
};

function DomainIcon({ domainId }: { domainId: string }) {
  const props = { size: 14, strokeWidth: 1.7, 'aria-hidden': true as const };
  if (domainId === 'CP-000') return <Stethoscope {...props} color="#34c759" />;
  if (domainId === 'PH-000') return <Shield {...props} color="#ff9500" />;
  return <BookOpen {...props} color="#007aff" />;
}

function getCourseTintClass(code: string): string {
  if (code.startsWith('MED-')) return 'craft-course-pill--blue';
  if (code.startsWith('CLK-')) return 'craft-course-pill--green';
  if (code.startsWith('CLN-')) return 'craft-course-pill--amber';
  return 'craft-course-pill--slate';
}

export function ReportWorkspaceScreen({
  scopedTags,
  expandedIds,
  excludedTagIds,
  selectedTagId,
  onToggleExpand,
  onExpandBranch,
  onExpandAll,
  onCollapseAll,
  onToggleIncludeTag,
  onToggleIncludeAll,
  onSelectTag,
}: ReportWorkspaceScreenProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<MappingStatus | 'all'>('all');
  const [domainFilter, setDomainFilter] = useState<string>('all');
  const [onlyIncluded, setOnlyIncluded] = useState(false);
  const [displayMenuOpen, setDisplayMenuOpen] = useState(false);
  const [filterOpen, setFilterOpen] = useState(false);
  const [displayProps, setDisplayProps] = useState<DisplayPropsState>(DEFAULT_DISPLAY);

  const popoverRef = useRef<HTMLDivElement>(null);
  const filterRef = useRef<HTMLDivElement>(null);
  const masterCheckboxRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!displayMenuOpen && !filterOpen) return;
    const handleOutside = (e: MouseEvent) => {
      if (displayMenuOpen && popoverRef.current && !popoverRef.current.contains(e.target as Node)) {
        setDisplayMenuOpen(false);
      }
      if (filterOpen && filterRef.current && !filterRef.current.contains(e.target as Node)) {
        setFilterOpen(false);
      }
    };
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setDisplayMenuOpen(false);
        setFilterOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleEsc);
    };
  }, [displayMenuOpen, filterOpen]);

  const domains = useMemo(() => scopedTags.filter((t) => t.level === 0), [scopedTags]);

  const statusCounts = useMemo(
    () => ({
      all: scopedTags.length,
      mapped: scopedTags.filter((t) => t.resolvedStatus === 'mapped').length,
      partially_mapped: scopedTags.filter((t) => t.resolvedStatus === 'partially_mapped').length,
      unmapped: scopedTags.filter((t) => t.resolvedStatus === 'unmapped').length,
      needs_review: scopedTags.filter((t) => t.resolvedStatus === 'needs_review').length,
    }),
    [scopedTags]
  );

  const hasActiveFilters =
    searchQuery.trim() !== '' ||
    statusFilter !== 'all' ||
    domainFilter !== 'all' ||
    onlyIncluded;

  const { visibleTreeTags } = useMemo(
    () =>
      filterHierarchyTags(scopedTags, {
        searchQuery,
        statusFilter,
        domainFilter,
        onlyIncluded,
        excludedTagIds,
      }),
    [scopedTags, searchQuery, statusFilter, domainFilter, onlyIncluded, excludedTagIds]
  );

  const displayedRows = useMemo(
    () => getVisibleExpandedRows(visibleTreeTags, expandedIds, hasActiveFilters),
    [visibleTreeTags, expandedIds, hasActiveFilters]
  );

  const includedTags = useMemo(
    () => scopedTags.filter((t) => !excludedTagIds.has(t.id)),
    [scopedTags, excludedTagIds]
  );

  const allIncluded = scopedTags.length > 0 && includedTags.length === scopedTags.length;
  const someIncluded = includedTags.length > 0 && includedTags.length < scopedTags.length;

  useEffect(() => {
    if (masterCheckboxRef.current) {
      masterCheckboxRef.current.indeterminate = someIncluded;
    }
  }, [someIncluded]);

  const visibleIdSet = useMemo(() => new Set(displayedRows.map((r) => r.id)), [displayedRows]);
  const collapsedButIncludedCount = useMemo(
    () => includedTags.filter((t) => !visibleIdSet.has(t.id)).length,
    [includedTags, visibleIdSet]
  );

  const expandableCount = scopedTags.filter((t) => t.childIds.length > 0).length;
  const expandedCount = scopedTags.filter(
    (t) => t.childIds.length > 0 && expandedIds.has(t.id)
  ).length;

  const clearFilters = () => {
    setSearchQuery('');
    setStatusFilter('all');
    setDomainFilter('all');
    setOnlyIncluded(false);
  };

  return (
    <div className="craft-sheet-scroll">
      <div className="craft-sheet-inner">
        {/* Craft Editorial Header */}
        <header className="craft-sheet-header">
          <div>
            <h1 id="main-heading" tabIndex={-1} className="craft-sheet-title">
              Full Mapping Review
            </h1>
            <p className="craft-sheet-subtitle">
              Confirm which curriculum tags are included in the final report. Expanding or collapsing rows only affects on-screen inspection.
            </p>
          </div>
          <div style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
            <button
              type="button"
              className={`craft-tactile-pill ${expandedCount === expandableCount ? 'is-active' : ''}`}
              onClick={onExpandAll}
            >
              <ChevronsUpDown size={13.5} strokeWidth={1.7} aria-hidden="true" />
              <span>Expand all</span>
            </button>
            <button
              type="button"
              className={`craft-tactile-pill ${expandedCount === 0 ? 'is-active' : ''}`}
              onClick={onCollapseAll}
            >
              <ChevronsDownUp size={13.5} strokeWidth={1.7} aria-hidden="true" />
              <span>Collapse all</span>
            </button>
          </div>
        </header>

        {/* Quiet Inline Completeness Banner (#F0F7FF / #0066CC) */}
        <div className="craft-completeness-banner" role="status">
          <div style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
            <CheckCircle2 size={15} strokeWidth={1.9} aria-hidden="true" />
            <span>
              <strong>
                All {includedTags.length} of {scopedTags.length} tags included in export
              </strong>
              {collapsedButIncludedCount > 0
                ? ` · ${collapsedButIncludedCount} collapsed rows remain preserved`
                : ' · all nested levels visible and preserved'}
            </span>
          </div>
          {excludedTagIds.size > 0 && (
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              style={{ color: '#0066cc', height: 24, padding: '0 8px' }}
              onClick={() => onToggleIncludeAll(true)}
            >
              Include all
            </button>
          )}
        </div>

        {/* Craft Filter Pill Strip + Search + Display Frosted Popover */}
        <search className="craft-sheet-toolbar" aria-label="Filter and display controls for full mapping review">
          <div style={{ display: 'inline-flex', alignItems: 'center', gap: 10 }}>
            <input
              ref={masterCheckboxRef}
              type="checkbox"
              checked={allIncluded}
              onChange={(e) => onToggleIncludeAll(e.target.checked)}
              aria-label={
                allIncluded
                  ? 'Exclude all tags from final report'
                  : 'Include all tags in final report'
              }
              title={allIncluded ? 'Exclude all tags' : 'Include all tags'}
            />
            <div className="craft-pill-group" role="tablist" aria-label="Filter rows by status">
              {(
                [
                  ['all', 'All', statusCounts.all],
                  ['mapped', 'Mapped', statusCounts.mapped],
                  ['partially_mapped', 'Partial', statusCounts.partially_mapped],
                  ['unmapped', 'Unmapped', statusCounts.unmapped],
                  ['needs_review', 'Review', statusCounts.needs_review],
                ] as const
              ).map(([val, label, count]) => (
                <button
                  key={val}
                  type="button"
                  role="tab"
                  aria-selected={statusFilter === val}
                  className={`craft-filter-pill ${statusFilter === val ? 'is-active' : ''}`}
                  style={{ height: 28, padding: '0 9px', fontSize: 12.5 }}
                  onClick={() => setStatusFilter(val)}
                >
                  {val !== 'all' && <StatusRingIcon status={val} size={12.5} />}
                  <span>{label}</span>
                  <span className="craft-filter-pill-count">{count}</span>
                </button>
              ))}
            </div>
          </div>

          <div style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
            <div className="linear-inline-search" style={{ width: 152 }}>
              <Search
                size={13}
                strokeWidth={1.7}
                style={{ position: 'absolute', left: 9, color: 'var(--text-muted)', pointerEvents: 'none' }}
                aria-hidden="true"
              />
              <label htmlFor="workspace-search" className="visually-hidden">
                Search mapping table
              </label>
              <input
                id="workspace-search"
                type="search"
                placeholder="Search tags..."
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

            <div className="popover-anchor" ref={filterRef}>
              <button
                type="button"
                className={`craft-tactile-pill ${filterOpen || domainFilter !== 'all' ? 'is-active' : ''}`}
                aria-expanded={filterOpen}
                aria-haspopup="dialog"
                onClick={() => setFilterOpen((prev) => !prev)}
              >
                <ListFilter size={13.5} strokeWidth={1.7} aria-hidden="true" />
                <span>Filter</span>
              </button>

              {filterOpen && (
                <div className="popover-panel craft-frosted-popover" role="dialog" aria-label="Filter by domain">
                  <div className="popover-title">
                    <span>Filter Domain</span>
                    <button
                      type="button"
                      className="craft-close-circle"
                      aria-label="Close filter"
                      onClick={() => setFilterOpen(false)}
                    >
                      <X size={11} strokeWidth={2.3} aria-hidden="true" />
                    </button>
                  </div>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                    <button
                      type="button"
                      className={`filter-popover-item ${domainFilter === 'all' ? 'is-selected' : ''}`}
                      onClick={() => setDomainFilter('all')}
                    >
                      <span>All domains</span>
                      {domainFilter === 'all' && <span style={{ color: 'var(--accent-blue)' }}>✓</span>}
                    </button>
                    {domains.map((d) => (
                      <button
                        key={d.id}
                        type="button"
                        className={`filter-popover-item ${domainFilter === d.id ? 'is-selected' : ''}`}
                        onClick={() => setDomainFilter(d.id)}
                      >
                        <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                          {d.code} · {d.title}
                        </span>
                        {domainFilter === d.id && <span style={{ color: 'var(--accent-blue)' }}>✓</span>}
                      </button>
                    ))}
                  </div>
                  <div className="craft-popover-footer">
                    <button
                      type="button"
                      className="btn btn-secondary btn-sm"
                      onClick={() => {
                        setDomainFilter('all');
                        setFilterOpen(false);
                      }}
                    >
                      Cancel
                    </button>
                    <button
                      type="button"
                      className="btn btn-primary btn-sm"
                      onClick={() => setFilterOpen(false)}
                    >
                      Apply
                    </button>
                  </div>
                </div>
              )}
            </div>

            <div className="popover-anchor" ref={popoverRef}>
              <button
                type="button"
                className={`craft-tactile-pill ${displayMenuOpen ? 'is-active' : ''}`}
                aria-expanded={displayMenuOpen}
                aria-haspopup="dialog"
                onClick={() => setDisplayMenuOpen((prev) => !prev)}
              >
                <SlidersHorizontal size={13.5} strokeWidth={1.7} aria-hidden="true" />
                <span>Display</span>
              </button>

              {displayMenuOpen && (
                <div className="popover-panel craft-frosted-popover" role="dialog" aria-label="Display settings">
                  <div className="popover-title">
                    <span>Display Options</span>
                    <button
                      type="button"
                      className="craft-close-circle"
                      aria-label="Close display options"
                      onClick={() => setDisplayMenuOpen(false)}
                    >
                      <X size={11} strokeWidth={2.3} aria-hidden="true" />
                    </button>
                  </div>

                  <div
                    className="linear-switch-row"
                    onClick={() => setOnlyIncluded((prev) => !prev)}
                  >
                    <span>Show only included rows</span>
                    <button
                      type="button"
                      role="switch"
                      aria-checked={onlyIncluded}
                      className="linear-switch"
                      onClick={(e) => {
                        e.stopPropagation();
                        setOnlyIncluded((prev) => !prev);
                      }}
                    >
                      <span className="linear-switch-thumb" />
                    </button>
                  </div>

                  <div className="popover-section">
                    <div style={{ fontSize: 11, fontWeight: 600, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                      Visible Properties
                    </div>
                    <div className="popover-chip-grid">
                      {(
                        [
                          ['coursePills', 'Courses'],
                          ['parentPath', 'Parent path'],
                          ['taxonomy', 'Taxonomy'],
                          ['auditDate', 'Last audited'],
                        ] as const
                      ).map(([key, label]) => (
                        <button
                          key={key}
                          type="button"
                          className={`popover-chip ${displayProps[key] ? 'is-active' : ''}`}
                          aria-pressed={displayProps[key]}
                          onClick={() =>
                            setDisplayProps((prev) => ({ ...prev, [key]: !prev[key] }))
                          }
                        >
                          {label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="craft-popover-footer">
                    <button
                      type="button"
                      className="btn btn-secondary btn-sm"
                      onClick={() => {
                        setDisplayProps(DEFAULT_DISPLAY);
                        setOnlyIncluded(false);
                      }}
                    >
                      Reset
                    </button>
                    <button
                      type="button"
                      className="btn btn-primary btn-sm"
                      onClick={() => setDisplayMenuOpen(false)}
                    >
                      Apply
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </search>

        {/* Active Filter Chips */}
        {hasActiveFilters && (
          <div className="craft-inline-chips">
            <div className="linear-chip-group">
              {statusFilter !== 'all' && (
                <span className="linear-filter-chip">
                  <span className="linear-chip-seg">Status</span>
                  <span className="linear-chip-seg linear-chip-op">is</span>
                  <span className="linear-chip-seg">{STATUS_LABELS[statusFilter]}</span>
                  <button
                    type="button"
                    className="linear-chip-close"
                    aria-label="Remove status filter"
                    onClick={() => setStatusFilter('all')}
                  >
                    <X size={11} aria-hidden="true" />
                  </button>
                </span>
              )}
              {domainFilter !== 'all' && (
                <span className="linear-filter-chip">
                  <span className="linear-chip-seg">Domain</span>
                  <span className="linear-chip-seg linear-chip-op">is</span>
                  <span className="linear-chip-seg">{domainFilter}</span>
                  <button
                    type="button"
                    className="linear-chip-close"
                    aria-label="Remove domain filter"
                    onClick={() => setDomainFilter('all')}
                  >
                    <X size={11} aria-hidden="true" />
                  </button>
                </span>
              )}
              {onlyIncluded && (
                <span className="linear-filter-chip">
                  <span className="linear-chip-seg">Inclusion</span>
                  <span className="linear-chip-seg linear-chip-op">is</span>
                  <span className="linear-chip-seg">Included only</span>
                  <button
                    type="button"
                    className="linear-chip-close"
                    aria-label="Remove inclusion filter"
                    onClick={() => setOnlyIncluded(false)}
                  >
                    <X size={11} aria-hidden="true" />
                  </button>
                </span>
              )}
              {searchQuery.trim() !== '' && (
                <span className="linear-filter-chip">
                  <span className="linear-chip-seg">Search</span>
                  <span className="linear-chip-seg linear-chip-op">“{searchQuery.trim()}”</span>
                  <button
                    type="button"
                    className="linear-chip-close"
                    aria-label="Remove search filter"
                    onClick={() => setSearchQuery('')}
                  >
                    <X size={11} aria-hidden="true" />
                  </button>
                </span>
              )}
            </div>
            <button type="button" className="btn btn-ghost btn-sm" onClick={clearFilters}>
              Clear all
            </button>
          </div>
        )}

        {/* Airy Craft Hierarchical Inclusion List */}
        {displayedRows.length === 0 ? (
          <div className="empty-state">
            <div className="empty-state-icon" aria-hidden="true">
              <Search size={18} />
            </div>
            <h2>No curriculum tags matching current filters</h2>
            <p>Adjust or clear your active filter criteria to review all scoped rows.</p>
            <button type="button" className="btn btn-secondary" onClick={clearFilters}>
              Clear Filters
            </button>
          </div>
        ) : (
          <div className="craft-tree-list" role="tree" aria-label="Full curriculum mapping review">
            {displayedRows.map((tag) => {
              const hasChildren = tag.childIds.length > 0;
              const isExpanded = hasActiveFilters || expandedIds.has(tag.id);
              const isIncluded = !excludedTagIds.has(tag.id);
              const isSelected = selectedTagId === tag.id;
              const descendantIds = hasChildren ? getDescendantIds(scopedTags, tag.id) : [];

              if (tag.level === 0) {
                const domainCount = scopedTags.filter((t) => t.domainId === tag.id).length;
                return (
                  <div
                    key={tag.id}
                    role="treeitem"
                    aria-level={1}
                    aria-expanded={isExpanded}
                    aria-selected={isSelected}
                    className={`craft-tree-domain-band ${isSelected ? 'is-selected' : ''} ${
                      isIncluded ? '' : 'is-excluded'
                    }`}
                    onClick={() => onSelectTag(tag.id, true)}
                  >
                    <span className="linear-group-left">
                      <input
                        type="checkbox"
                        checked={isIncluded}
                        onClick={(e) => e.stopPropagation()}
                        onChange={() => onToggleIncludeTag(tag.id, descendantIds)}
                        aria-label={`Include ${tag.code} ${tag.title} and nested tags in report`}
                      />
                      <button
                        type="button"
                        className="disclosure-btn"
                        aria-label={`${isExpanded ? 'Collapse' : 'Expand'} ${tag.title}`}
                        aria-expanded={isExpanded}
                        onClick={(e) => {
                          e.stopPropagation();
                          onToggleExpand(tag.id);
                        }}
                      >
                        {isExpanded ? <ChevronDown size={13} /> : <ChevronRight size={13} />}
                      </button>
                      <DomainIcon domainId={tag.id} />
                      <span style={{ fontFamily: 'var(--font-mono)', fontSize: 11.5, color: 'var(--text-muted)' }}>
                        {tag.code}
                      </span>
                      <span className="linear-group-title">{tag.title}</span>
                      <span className="linear-group-count">{domainCount}</span>
                    </span>

                    <button
                      type="button"
                      className="linear-group-action"
                      title={`Expand all in ${tag.title}`}
                      aria-label={`Expand all nested tags in ${tag.title}`}
                      onClick={(e) => {
                        e.stopPropagation();
                        onExpandBranch(tag.id);
                      }}
                    >
                      <Plus size={13.5} strokeWidth={1.7} aria-hidden="true" />
                    </button>
                  </div>
                );
              }

              const visibleCourses = tag.resolvedCourseIds.slice(0, 2);
              const overflowCourses = Math.max(0, tag.resolvedCourseIds.length - visibleCourses.length);
              const shortAudit = tag.lastAudited.replace(/, \d{4}$/, '');

              return (
                <div
                  key={tag.id}
                  role="treeitem"
                  aria-level={tag.level + 1}
                  aria-expanded={hasChildren ? isExpanded : undefined}
                  aria-selected={isSelected}
                  className={`craft-tree-row ${isSelected ? 'is-selected' : ''} ${
                    isIncluded ? '' : 'is-excluded'
                  }`}
                  onClick={() => onSelectTag(tag.id, true)}
                >
                  <div className="linear-row-left">
                    <input
                      type="checkbox"
                      checked={isIncluded}
                      onClick={(e) => e.stopPropagation()}
                      onChange={() => onToggleIncludeTag(tag.id, descendantIds)}
                      aria-label={`Include ${tag.code} ${tag.title} in report`}
                    />

                    <span className="tree-guides" aria-hidden="true">
                      {Array.from({ length: tag.level }).map((_, idx) => (
                        <span key={idx} className="tree-guide-slot" />
                      ))}
                    </span>

                    {hasChildren ? (
                      <button
                        type="button"
                        className="disclosure-btn"
                        aria-label={`${isExpanded ? 'Collapse' : 'Expand'} ${tag.title}`}
                        aria-expanded={isExpanded}
                        onClick={(e) => {
                          e.stopPropagation();
                          onToggleExpand(tag.id);
                        }}
                      >
                        {isExpanded ? <ChevronDown size={13} /> : <ChevronRight size={13} />}
                      </button>
                    ) : (
                      <span className="disclosure-spacer" aria-hidden="true" />
                    )}

                    <span className="linear-row-code">{tag.code}</span>
                    <StatusRingIcon status={tag.resolvedStatus} size={14} />
                    <span
                      className="linear-row-title"
                      style={{ fontWeight: tag.level === 1 ? 600 : 400 }}
                      title={tag.title}
                    >
                      {tag.title}
                    </span>

                    {displayProps.parentPath && (
                      <span className="linear-row-parent-hint">{tag.parentPath}</span>
                    )}
                  </div>

                  <div className="linear-row-right">
                    {displayProps.taxonomy && (
                      <span className="craft-course-pill craft-course-pill--slate">
                        {tag.taxonomyLabel}
                      </span>
                    )}
                    {displayProps.coursePills &&
                      visibleCourses.map((cid) => (
                        <span key={cid} className={`craft-course-pill ${getCourseTintClass(cid)}`}>
                          {cid}
                        </span>
                      ))}
                    {displayProps.coursePills && overflowCourses > 0 && (
                      <span className="craft-course-pill craft-course-pill--slate">
                        +{overflowCourses}
                      </span>
                    )}
                    {displayProps.auditDate && (
                      <span className="linear-meta-text" style={{ minWidth: 44, textAlign: 'right' }}>
                        {shortAudit}
                      </span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
