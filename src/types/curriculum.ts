export type ScreenId =
  | 'dashboard'
  | 'setup'
  | 'explorer'
  | 'details'
  | 'workspace'
  | 'validation'
  | 'configuration'
  | 'preview'
  | 'export'
  | 'confirmation';

export type DashboardSection =
  | 'reports'
  | 'versions'
  | 'shared'
  | 'templates'
  | 'prog_ugme'
  | 'prog_clerkship'
  | 'prog_preclerkship'
  | 'tag_v2026_2'
  | 'tag_lcme'
  | 'archive'
  | 'export_log'
  | 'trash';

export type MappingStatus =
  | 'mapped'
  | 'partially_mapped'
  | 'unmapped'
  | 'needs_review';

export type ReportLifecycleStatus = 'Draft' | 'In review' | 'Ready';

export type TaxonomyId =
  | 'all'
  | 'foundational_sciences'
  | 'core_competencies'
  | 'health_systems';

export type ValidationIssueType =
  | 'no_linked_course'
  | 'incomplete_hierarchy'
  | 'needs_review';

export type ValidationSeverity = 'high' | 'medium';

export interface CurriculumProgramme {
  id: string;
  name: string;
  shortName: string;
  degreeLevel: string;
  description: string;
}

export interface MapVersion {
  id: string;
  code: string;
  label: string;
  status: 'Current' | 'Previous' | 'Working Draft';
  publishedDate: string;
  authorNote: string;
  summaryDelta: string;
}

export interface CourseActivity {
  id: string;
  code: string;
  title: string;
  phase: 'Year 1 Pre-Clerkship' | 'Year 2 Pre-Clerkship' | 'Year 3 Clerkship' | 'Year 4 Transition';
  deliveryType: 'Lecture & Lab' | 'Case-Based Learning' | 'Clinical Skills Lab' | 'Clinical Rotation' | 'Seminar';
  credits: string;
}

export interface CurriculumTag {
  id: string;
  code: string;
  title: string;
  description: string;
  level: 0 | 1 | 2;
  parentId: string | null;
  domainId: string;
  taxonomy: Exclude<TaxonomyId, 'all'>;
  taxonomyLabel: string;
  status: MappingStatus;
  courseIds: string[];
  availableInVersions: string[];
  versionOverrides?: Record<
    string,
    {
      status?: MappingStatus;
      courseIds?: string[];
      reviewNote?: string;
      incompleteHierarchyReason?: string;
    }
  >;
  reviewNote?: string;
  incompleteHierarchyReason?: string;
  lastAudited: string;
}

export interface ResolvedTag extends CurriculumTag {
  resolvedStatus: MappingStatus;
  resolvedCourseIds: string[];
  resolvedReviewNote?: string;
  resolvedIncompleteReason?: string;
  childIds: string[];
  descendantCount: number;
  parentPath: string;
  domainTitle: string;
}

export interface ValidationFlag {
  id: string;
  tagId: string;
  tagCode: string;
  tagTitle: string;
  domainId: string;
  domainTitle: string;
  issueType: ValidationIssueType;
  severity: ValidationSeverity;
  summary: string;
  detail: string;
}

export interface ReportSetupState {
  reportTitle: string;
  curriculumId: string;
  academicPeriod: string;
  mapVersionId: string;
  taxonomyId: TaxonomyId;
  scopeMode: 'entire' | 'selected_domains';
  selectedDomainIds: string[];
}

export type ReportGroupBy = 'domain' | 'status' | 'taxonomy';
export type ReportSortBy = 'code_asc' | 'title_asc' | 'courses_desc';

export interface ReportConfigState {
  includeSummary: boolean;
  includeHierarchy: boolean;
  includeLinkedCourses: boolean;
  includeValidationSection: boolean;
  includeMappingStatus: boolean;
  groupBy: ReportGroupBy;
  sortBy: ReportSortBy;
  finalTitle: string;
  preparedBy: string;
  reportNotes: string;
}

export interface ExportSettingsState {
  format: 'pdf' | 'csv';
  pdfPageSize: 'letter' | 'a4';
  pdfOrientation: 'portrait' | 'landscape';
  pdfIncludeHeaderFooter: boolean;
  csvIncludeParentPath: boolean;
  csvIncludeCourseList: boolean;
  csvIncludeReviewStatus: boolean;
}

export interface ExportResult {
  status: 'success' | 'print_launched' | 'error';
  format: 'pdf' | 'csv';
  fileName: string;
  timestamp: string;
  includedTagCount: number;
  collapsedAtExportCount: number;
  byteSize?: number;
  csvContent?: string;
  pdfBytes?: Uint8Array;
  errorMessage?: string;
  pageSize?: 'letter' | 'a4';
  orientation?: 'portrait' | 'landscape';
}

export interface SavedReport {
  id: string;
  code: string;
  name: string;
  curriculumId: string;
  academicPeriod: string;
  mapVersionId: string;
  taxonomyId: TaxonomyId;
  scopeMode: 'entire' | 'selected_domains';
  selectedDomainIds: string[];
  owner: string;
  lastUpdated: string;
  status: ReportLifecycleStatus;
  reviewedFlagIds: string[];
  excludedTagIds: string[];
  notes: string;
}
