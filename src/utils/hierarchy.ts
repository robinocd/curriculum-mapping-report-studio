import { COURSES, CURRICULUM_TAGS, MAP_VERSIONS } from '../data/curriculumData';
import type {
  ExportSettingsState,
  MappingStatus,
  ReportConfigState,
  ReportSetupState,
  ResolvedTag,
  ValidationFlag,
} from '../types/curriculum';

export const STATUS_LABELS: Record<MappingStatus, string> = {
  mapped: 'Mapped',
  partially_mapped: 'Partially mapped',
  unmapped: 'Unmapped',
  needs_review: 'Needs review',
};

const CLERKSHIP_PREFIXES = ['CLK-', 'CLN-201', 'CLN-204', 'PRO-202'];

/**
 * Resolves the coherent set of curriculum tags for the active setup
 * (map version, curriculum programme, taxonomy, and domain scope).
 */
export function resolveScopedTags(setup: ReportSetupState): ResolvedTag[] {
  const versionId = setup.mapVersionId;

  // 1. Filter by version availability & curriculum programme focus
  const rawInVersion = CURRICULUM_TAGS.filter((tag) => {
    if (!tag.availableInVersions.includes(versionId)) return false;
    if (setup.scopeMode === 'selected_domains' && setup.selectedDomainIds.length > 0) {
      if (!setup.selectedDomainIds.includes(tag.domainId)) return false;
    }
    if (setup.taxonomyId !== 'all' && tag.taxonomy !== setup.taxonomyId) {
      return false;
    }
    return true;
  });

  const byId = new Map(rawInVersion.map((t) => [t.id, t]));

  // Build children map
  const childrenMap = new Map<string, string[]>();
  for (const tag of rawInVersion) {
    if (tag.parentId && byId.has(tag.parentId)) {
      const list = childrenMap.get(tag.parentId) ?? [];
      list.push(tag.id);
      childrenMap.set(tag.parentId, list);
    }
  }

  const countDescendants = (id: string): number => {
    const kids = childrenMap.get(id) ?? [];
    return kids.reduce((acc, k) => acc + 1 + countDescendants(k), 0);
  };

  const buildParentPath = (tag: (typeof rawInVersion)[number]): string => {
    const parts: string[] = [];
    let current = tag.parentId ? byId.get(tag.parentId) : undefined;
    while (current) {
      parts.unshift(current.code);
      current = current.parentId ? byId.get(current.parentId) : undefined;
    }
    return parts.length > 0 ? parts.join(' › ') : 'Top-level Domain';
  };

  return rawInVersion.map((tag) => {
    const override = tag.versionOverrides?.[versionId];
    let resolvedCourseIds = override?.courseIds ?? tag.courseIds;
    let resolvedStatus: MappingStatus = override?.status ?? tag.status;

    // If Clerkship programme is chosen, filter course links to clinical / transition courses
    // while keeping pre-clerkship-only tags truthfully represented as partially mapped or unmapped
    if (setup.curriculumId === 'md-clerkship' && tag.level === 2) {
      const clinicalCourses = resolvedCourseIds.filter((cid) =>
        CLERKSHIP_PREFIXES.some((prefix) => cid.startsWith(prefix))
      );
      if (clinicalCourses.length !== resolvedCourseIds.length) {
        resolvedCourseIds = clinicalCourses;
        if (clinicalCourses.length === 0 && resolvedStatus === 'mapped') {
          resolvedStatus = 'partially_mapped';
        }
      }
    }

    const domainNode = CURRICULUM_TAGS.find((t) => t.id === tag.domainId);

    return {
      ...tag,
      resolvedStatus,
      resolvedCourseIds,
      resolvedReviewNote: override?.reviewNote ?? tag.reviewNote,
      resolvedIncompleteReason: override?.incompleteHierarchyReason ?? tag.incompleteHierarchyReason,
      childIds: childrenMap.get(tag.id) ?? [],
      descendantCount: countDescendants(tag.id),
      parentPath: buildParentPath(tag),
      domainTitle: domainNode ? domainNode.title : tag.domainId,
    };
  });
}

/**
 * Returns tags that match search/status/domain filters PLUS any ancestors needed
 * so hierarchical indentation always stays intact.
 */
export function filterHierarchyTags(
  tags: ResolvedTag[],
  options: {
    searchQuery: string;
    statusFilter: MappingStatus | 'all';
    domainFilter: string;
    onlyIncluded?: boolean;
    excludedTagIds?: Set<string>;
  }
): { matchingIds: Set<string>; visibleTreeTags: ResolvedTag[] } {
  const q = options.searchQuery.trim().toLowerCase();
  const byId = new Map(tags.map((t) => [t.id, t]));
  const matchingIds = new Set<string>();

  for (const tag of tags) {
    if (options.domainFilter !== 'all' && tag.domainId !== options.domainFilter) {
      continue;
    }
    if (options.statusFilter !== 'all' && tag.resolvedStatus !== options.statusFilter) {
      continue;
    }
    if (options.onlyIncluded && options.excludedTagIds?.has(tag.id)) {
      continue;
    }
    if (q) {
      const courseMatches = tag.resolvedCourseIds.some((cid) => {
        const c = COURSES[cid];
        return (
          cid.toLowerCase().includes(q) ||
          (c && c.title.toLowerCase().includes(q))
        );
      });
      const textMatches =
        tag.code.toLowerCase().includes(q) ||
        tag.title.toLowerCase().includes(q) ||
        tag.description.toLowerCase().includes(q) ||
        tag.taxonomyLabel.toLowerCase().includes(q) ||
        courseMatches;
      if (!textMatches) continue;
    }
    matchingIds.add(tag.id);
  }

  // Include ancestors of any matching node so the tree remains navigable
  const keepIds = new Set<string>(matchingIds);
  for (const id of matchingIds) {
    let curr = byId.get(id);
    while (curr?.parentId) {
      keepIds.add(curr.parentId);
      curr = byId.get(curr.parentId);
    }
  }

  const visibleTreeTags = tags.filter((t) => keepIds.has(t.id));
  return { matchingIds, visibleTreeTags };
}

/**
 * Computes which rows are currently expanded on screen for display ONLY.
 * Export and preview MUST NEVER call this function to slice report content.
 */
export function getVisibleExpandedRows(
  treeTags: ResolvedTag[],
  expandedIds: Set<string>,
  forceExpandAll = false
): ResolvedTag[] {
  const byId = new Map(treeTags.map((t) => [t.id, t]));

  return treeTags.filter((tag) => {
    if (forceExpandAll) return true;
    let parentId = tag.parentId;
    while (parentId) {
      if (!byId.has(parentId)) break;
      if (!expandedIds.has(parentId)) return false;
      parentId = byId.get(parentId)?.parentId ?? null;
    }
    return true;
  });
}

/**
 * Returns ALL tags included in the final report — strictly independent of
 * on-screen expand/collapse state!
 */
export function getReportIncludedTags(
  scopedTags: ResolvedTag[],
  excludedTagIds: Set<string>
): ResolvedTag[] {
  return scopedTags.filter((t) => !excludedTagIds.has(t.id));
}

/**
 * Returns all descendant IDs of a tag within the scoped tag list.
 */
export function getDescendantIds(tags: ResolvedTag[], rootId: string): string[] {
  const byId = new Map(tags.map((t) => [t.id, t]));
  const result: string[] = [];
  const visit = (id: string) => {
    const node = byId.get(id);
    if (!node) return;
    for (const cid of node.childIds) {
      result.push(cid);
      visit(cid);
    }
  };
  visit(rootId);
  return result;
}

/**
 * Computes truthful rollup coverage for Domain (L0) and Sub-group (L1) rows
 * from their actual descendants so mapping gaps are never hidden behind a green "Mapped" pill.
 */
export function getDomainRollup(
  scopedTags: ResolvedTag[],
  domainId: string
): { mapped: number; total: number; gaps: number } {
  const domainTags = scopedTags.filter((t) => t.domainId === domainId);
  const mapped = domainTags.filter((t) => t.resolvedStatus === 'mapped').length;
  const total = domainTags.length;
  return { mapped, total, gaps: Math.max(0, total - mapped) };
}

export function getSubgroupRollup(
  scopedTags: ResolvedTag[],
  subgroupId: string
): { mapped: number; total: number; gaps: number } {
  const children = scopedTags.filter((t) => t.parentId === subgroupId);
  const mapped = children.filter((t) => t.resolvedStatus === 'mapped').length;
  const total = children.length;
  return { mapped, total, gaps: Math.max(0, total - mapped) };
}

/**
 * Derives proposed validation flags from the scoped dataset (prototype checks).
 */
export function deriveValidationFlags(tags: ResolvedTag[]): ValidationFlag[] {
  const flags: ValidationFlag[] = [];

  for (const tag of tags) {
    if (tag.level === 0) continue;

    if (tag.resolvedStatus === 'unmapped' || (tag.level === 2 && tag.resolvedCourseIds.length === 0)) {
      flags.push({
        id: `flag-${tag.id}-unmapped`,
        tagId: tag.id,
        tagCode: tag.code,
        tagTitle: tag.title,
        domainId: tag.domainId,
        domainTitle: tag.domainTitle,
        issueType: 'no_linked_course',
        severity: 'high',
        summary: 'Tag has no linked course or learning activity',
        detail:
          tag.resolvedReviewNote ??
          'No active course linkage is recorded for this competency tag in the selected map version.',
      });
    } else if (tag.resolvedIncompleteReason) {
      flags.push({
        id: `flag-${tag.id}-hierarchy`,
        tagId: tag.id,
        tagCode: tag.code,
        tagTitle: tag.title,
        domainId: tag.domainId,
        domainTitle: tag.domainTitle,
        issueType: 'incomplete_hierarchy',
        severity: 'high',
        summary: 'Incomplete parent/child or crosswalk relationship',
        detail: tag.resolvedIncompleteReason,
      });
    } else if (tag.resolvedStatus === 'needs_review') {
      flags.push({
        id: `flag-${tag.id}-review`,
        tagId: tag.id,
        tagCode: tag.code,
        tagTitle: tag.title,
        domainId: tag.domainId,
        domainTitle: tag.domainTitle,
        issueType: 'needs_review',
        severity: 'medium',
        summary: 'Flagged for coordinator verification',
        detail:
          tag.resolvedReviewNote ??
          'Marked as needing manual verification prior to final report distribution.',
      });
    }
  }

  return flags;
}

export function sortTagsForReport(
  tags: ResolvedTag[],
  sortBy: ReportConfigState['sortBy']
): ResolvedTag[] {
  const copy = [...tags];
  if (sortBy === 'title_asc') {
    copy.sort((a, b) => a.title.localeCompare(b.title));
  } else if (sortBy === 'courses_desc') {
    copy.sort(
      (a, b) =>
        b.resolvedCourseIds.length - a.resolvedCourseIds.length ||
        a.code.localeCompare(b.code)
    );
  } else {
    copy.sort((a, b) => a.code.localeCompare(b.code));
  }
  return copy;
}

export function slugifyFilename(title: string, versionCode: string, ext: 'csv' | 'pdf'): string {
  const base = title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48);
  return `${base || 'curriculum-mapping-report'}-${versionCode.toLowerCase()}.${ext}`;
}

function escapeCsvCell(value: string): string {
  if (/[",\r\n]/.test(value)) {
    return `"${value.replace(/"/g, '""')}"`;
  }
  return value;
}

/**
 * Generates a real UTF-8 CSV file containing ALL included hierarchy tags,
 * regardless of on-screen expand/collapse state.
 */
export function buildReportCsv(params: {
  setup: ReportSetupState;
  config: ReportConfigState;
  exportSettings: ExportSettingsState;
  includedTags: ResolvedTag[];
  reviewedFlagIds: Set<string>;
  flags: ValidationFlag[];
}): string {
  const { setup, config, exportSettings, includedTags, reviewedFlagIds, flags } = params;
  const version = MAP_VERSIONS.find((v) => v.id === setup.mapVersionId);
  const flagByTag = new Map(flags.map((f) => [f.tagId, f]));

  const headers: string[] = [
    'Tag Code',
    'Hierarchy Level',
    'Tag Title',
    'Domain',
    'Taxonomy',
  ];

  if (exportSettings.csvIncludeParentPath) {
    headers.push('Parent Path');
  }
  if (config.includeMappingStatus) {
    headers.push('Mapping Status');
  }
  if (config.includeLinkedCourses && exportSettings.csvIncludeCourseList) {
    headers.push('Linked Course Count', 'Linked Courses');
  }
  if (exportSettings.csvIncludeReviewStatus) {
    headers.push('Validation Check', 'Coordinator Review Status');
  }
  headers.push('Curriculum Map Version', 'Academic Period', 'Institution');

  const rows: string[][] = [headers];

  const ordered =
    config.groupBy === 'domain'
      ? includedTags // preserves true hierarchical tree order
      : sortTagsForReport(includedTags, config.sortBy);

  for (const tag of ordered) {
    const levelLabel =
      tag.level === 0 ? 'Level 0 — Domain' : tag.level === 1 ? 'Level 1 — Parent Tag' : 'Level 2 — Competency Tag';

    const row: string[] = [
      tag.code,
      levelLabel,
      tag.title,
      tag.domainTitle,
      tag.taxonomyLabel,
    ];

    if (exportSettings.csvIncludeParentPath) {
      row.push(tag.parentPath);
    }
    if (config.includeMappingStatus) {
      row.push(STATUS_LABELS[tag.resolvedStatus]);
    }
    if (config.includeLinkedCourses && exportSettings.csvIncludeCourseList) {
      const courseStr = tag.resolvedCourseIds
        .map((cid) => {
          const c = COURSES[cid];
          return c ? `${c.code} (${c.title})` : cid;
        })
        .join('; ');
      row.push(String(tag.resolvedCourseIds.length), courseStr || 'None');
    }
    if (exportSettings.csvIncludeReviewStatus) {
      const flag = flagByTag.get(tag.id);
      row.push(
        flag ? flag.summary : 'No flags',
        flag ? (reviewedFlagIds.has(flag.id) ? 'Reviewed' : 'Pending review') : 'Not applicable'
      );
    }

    row.push(
      version ? `${version.code} (${version.status})` : setup.mapVersionId,
      setup.academicPeriod,
      'Northbridge University School of Medicine'
    );

    rows.push(row);
  }

  // UTF-8 BOM + CRLF for clean Excel & spreadsheet opening
  return '\uFEFF' + rows.map((r) => r.map(escapeCsvCell).join(',')).join('\r\n');
}
