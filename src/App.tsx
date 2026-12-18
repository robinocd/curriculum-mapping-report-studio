import { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowRight, Eye, Printer } from 'lucide-react';
import {
  CURRICULA,
  CURRICULUM_TAGS,
  INITIAL_SAVED_REPORTS,
  MAP_VERSIONS,
} from './data/curriculumData';
import type {
  DashboardSection,
  ExportResult,
  ExportSettingsState,
  ReportConfigState,
  ReportSetupState,
  SavedReport,
  ScreenId,
} from './types/curriculum';
import {
  buildReportCsv,
  deriveValidationFlags,
  getReportIncludedTags,
  getVisibleExpandedRows,
  resolveScopedTags,
  slugifyFilename,
} from './utils/hierarchy';
import { buildReportPdfBytes } from './utils/pdfExport';
import { AppShell } from './components/AppShell';
import {
  CraftStudioInspector,
  type StudioInspectorTab,
} from './components/CraftStudioInspector';
import { ReportDocumentView } from './components/ReportDocumentView';
import { DashboardScreen } from './screens/DashboardScreen';
import { ReportSetupScreen } from './screens/ReportSetupScreen';
import { MappingExplorerScreen } from './screens/MappingExplorerScreen';
import { ReportWorkspaceScreen } from './screens/ReportWorkspaceScreen';
import { ValidationScreen } from './screens/ValidationScreen';
import { ReportConfigurationScreen } from './screens/ReportConfigurationScreen';
import { ReportPreviewScreen } from './screens/ReportPreviewScreen';
import { ExportSettingsScreen } from './screens/ExportSettingsScreen';
import { ExportConfirmationScreen } from './screens/ExportConfirmationScreen';

const ALL_DOMAIN_IDS = CURRICULUM_TAGS.filter((t) => t.level === 0).map((t) => t.id);

const DEFAULT_SETUP: ReportSetupState = {
  reportTitle: '2026–2027 UGME Comprehensive Tag Mapping Report',
  curriculumId: 'md-ugme',
  academicPeriod: '2026–2027 Academic Year',
  mapVersionId: 'v2026.2',
  taxonomyId: 'all',
  scopeMode: 'entire',
  selectedDomainIds: ALL_DOMAIN_IDS,
};

const DEFAULT_CONFIG: ReportConfigState = {
  includeSummary: true,
  includeHierarchy: true,
  includeLinkedCourses: true,
  includeValidationSection: true,
  includeMappingStatus: true,
  groupBy: 'domain',
  sortBy: 'code_asc',
  finalTitle: DEFAULT_SETUP.reportTitle,
  preparedBy: 'Dr. Hannah Patel',
  reportNotes:
    'Prepared for Winter Curriculum Committee review. All nested hierarchy levels from the selected map version are included.',
};

const DEFAULT_EXPORT_SETTINGS: ExportSettingsState = {
  format: 'pdf',
  pdfPageSize: 'letter',
  pdfOrientation: 'portrait',
  pdfIncludeHeaderFooter: true,
  csvIncludeParentPath: true,
  csvIncludeCourseList: true,
  csvIncludeReviewStatus: true,
};

const SCREEN_DOC_TITLES: Record<ScreenId, string> = {
  dashboard: 'Reports',
  setup: 'Report Setup',
  explorer: 'Mapping Explorer',
  details: 'Mapping Details',
  workspace: 'Full Mapping Review',
  validation: 'Review & Validation',
  configuration: 'Report Configuration',
  preview: 'Report Preview',
  export: 'Export Settings',
  confirmation: 'Export Confirmation',
};

function triggerBlobDownload(
  content: BlobPart,
  fileName: string,
  mimeType = 'text/csv;charset=utf-8;'
): number {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = fileName;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  return blob.size;
}

const SCREEN_TO_QUERY: Record<ScreenId, string> = {
  dashboard: 'dashboard',
  setup: 'setup',
  explorer: 'explorer',
  details: 'explorer',
  workspace: 'review',
  validation: 'validation',
  configuration: 'config',
  preview: 'preview',
  export: 'export',
  confirmation: 'confirmation',
};

function parseInitialUrlState() {
  const params = new URLSearchParams(
    typeof window !== 'undefined' ? window.location.search : ''
  );
  const rawScreen = (params.get('screen') ?? '').trim().toLowerCase();
  const rawTag = (params.get('tag') ?? '').trim().toUpperCase();
  const rawCollapsed = (params.get('collapsed') ?? '').trim().toLowerCase();
  const rawFormat = (params.get('format') ?? '').trim().toLowerCase();

  let screen: ScreenId = 'dashboard';
  switch (rawScreen) {
    case 'setup':
      screen = 'setup';
      break;
    case 'explorer':
    case 'details':
      screen = 'explorer';
      break;
    case 'review':
    case 'workspace':
      screen = 'workspace';
      break;
    case 'validation':
      screen = 'validation';
      break;
    case 'config':
    case 'configuration':
      screen = 'configuration';
      break;
    case 'preview':
      screen = 'preview';
      break;
    case 'export':
      screen = 'export';
      break;
    case 'confirmation':
      screen = 'confirmation';
      break;
    case 'dashboard':
    default:
      screen = 'dashboard';
      break;
  }

  const defaultScoped = resolveScopedTags(DEFAULT_SETUP);
  const matchedTag = rawTag
    ? defaultScoped.find(
        (t) => t.id.toUpperCase() === rawTag || t.code.toUpperCase() === rawTag
      )
    : undefined;

  const selectedTagId =
    matchedTag?.id ?? (screen === 'validation' ? 'BF-203' : 'BF-101');

  const rightInspectorOpen =
    screen === 'explorer' || screen === 'workspace' || screen === 'validation';

  const inspectorTab: StudioInspectorTab =
    screen === 'configuration'
      ? 'config'
      : screen === 'explorer' || screen === 'workspace' || screen === 'validation'
        ? 'details'
        : 'info';

  const expandedIds =
    rawCollapsed === 'all'
      ? new Set<string>()
      : new Set<string>(['BF-000', 'BF-100', 'CP-000', 'CP-100', 'PH-000']);

  if (matchedTag && rawCollapsed !== 'all') {
    const byId = new Map(defaultScoped.map((t) => [t.id, t]));
    let curr = matchedTag.parentId ? byId.get(matchedTag.parentId) : undefined;
    while (curr) {
      expandedIds.add(curr.id);
      curr = curr.parentId ? byId.get(curr.parentId) : undefined;
    }
  }

  const exportSettings: ExportSettingsState = {
    ...DEFAULT_EXPORT_SETTINGS,
    format: rawFormat === 'csv' ? 'csv' : 'pdf',
  };

  let exportResult: ExportResult | null = null;
  if (screen === 'confirmation') {
    const flags = deriveValidationFlags(defaultScoped);
    const dateLabel = new Intl.DateTimeFormat('en-US', {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
    }).format(new Date());
    const timestamp = new Intl.DateTimeFormat('en-US', {
      dateStyle: 'medium',
      timeStyle: 'short',
    }).format(new Date());
    const pdfBytes = buildReportPdfBytes({
      setup: DEFAULT_SETUP,
      config: DEFAULT_CONFIG,
      exportSettings: DEFAULT_EXPORT_SETTINGS,
      includedTags: defaultScoped,
      collapsedAtExportCount: 37,
      flags,
      reviewedFlagIds: new Set(),
      generatedDateLabel: dateLabel,
    });
    exportResult = {
      status: 'success',
      format: 'pdf',
      fileName: '2026-2027-ugme-comprehensive-tag-mapping-report-v2026.2.pdf',
      timestamp,
      includedTagCount: defaultScoped.length,
      collapsedAtExportCount: 37,
      byteSize: pdfBytes.byteLength,
      pdfBytes: new Uint8Array(pdfBytes),
      pageSize: 'letter',
      orientation: 'portrait',
    };
  }

  return {
    screen,
    selectedTagId,
    rightInspectorOpen,
    inspectorTab,
    expandedIds,
    exportSettings,
    exportResult,
  };
}

export function App() {
  const initialUrlState = useMemo(() => parseInitialUrlState(), []);

  const [activeScreen, setActiveScreen] = useState<ScreenId>(initialUrlState.screen);
  const [dashboardSection, setDashboardSection] = useState<DashboardSection>('reports');
  const [reports, setReports] = useState<SavedReport[]>(INITIAL_SAVED_REPORTS);
  const [activeReportId, setActiveReportId] = useState<string | null>(
    INITIAL_SAVED_REPORTS[0].id
  );
  const [hasActiveSession, setHasActiveSession] = useState<boolean>(true);

  const [setup, setSetup] = useState<ReportSetupState>(DEFAULT_SETUP);
  const [config, setConfig] = useState<ReportConfigState>(DEFAULT_CONFIG);
  const [exportSettings, setExportSettings] = useState<ExportSettingsState>(
    initialUrlState.exportSettings
  );
  const [exportResult, setExportResult] = useState<ExportResult | null>(
    initialUrlState.exportResult
  );

  const [expandedIds, setExpandedIds] = useState<Set<string>>(
    () => initialUrlState.expandedIds
  );

  const [excludedTagIds, setExcludedTagIds] = useState<Set<string>>(() => new Set());

  const [selectedTagId, setSelectedTagId] = useState<string | null>(
    initialUrlState.selectedTagId
  );
  const [rightInspectorOpen, setRightInspectorOpen] = useState<boolean>(
    initialUrlState.rightInspectorOpen
  );
  const [inspectorTab, setInspectorTab] = useState<StudioInspectorTab>(
    initialUrlState.inspectorTab
  );
  const [starredReportIds, setStarredReportIds] = useState<Set<string>>(
    () => new Set([INITIAL_SAVED_REPORTS[0].id])
  );

  // Start consistently with 0 reviewed flags so v2026.2 always shows 7 flagged items everywhere
  const [reviewedFlagIds, setReviewedFlagIds] = useState<Set<string>>(() => new Set());

  const [liveAnnouncement, setLiveAnnouncement] = useState<string>('');

  const generatedDateLabel = useMemo(() => {
    return new Intl.DateTimeFormat('en-US', {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
    }).format(new Date());
  }, []);

  const scopedTags = useMemo(() => resolveScopedTags(setup), [setup]);
  const includedTags = useMemo(
    () => getReportIncludedTags(scopedTags, excludedTagIds),
    [scopedTags, excludedTagIds]
  );
  const validationFlags = useMemo(() => deriveValidationFlags(scopedTags), [scopedTags]);

  const collapsedButIncludedCount = useMemo(() => {
    const visible = getVisibleExpandedRows(scopedTags, expandedIds, false);
    const visibleIds = new Set(visible.map((t) => t.id));
    return includedTags.filter((t) => !visibleIds.has(t.id)).length;
  }, [scopedTags, expandedIds, includedTags]);

  const unreviewedFlagCount = useMemo(
    () => validationFlags.filter((f) => !reviewedFlagIds.has(f.id)).length,
    [validationFlags, reviewedFlagIds]
  );

  const baselineFlagCount = useMemo(() => {
    if (activeReportId === 'rep-2026-annual') {
      return unreviewedFlagCount;
    }
    const baselineReport = reports.find((r) => r.id === 'rep-2026-annual');
    const tags = resolveScopedTags(DEFAULT_SETUP);
    const flags = deriveValidationFlags(tags);
    const reviewed = new Set(baselineReport?.reviewedFlagIds ?? []);
    return flags.filter((f) => !reviewed.has(f.id)).length;
  }, [activeReportId, unreviewedFlagCount, reports]);

  const prevScreenRef = useRef<ScreenId>(activeScreen);

  useEffect(() => {
    document.title = `${SCREEN_DOC_TITLES[activeScreen]} | Curriculum Mapping Report Studio`;
    if (prevScreenRef.current !== activeScreen) {
      prevScreenRef.current = activeScreen;
      const targetSlug = SCREEN_TO_QUERY[activeScreen];
      const nextUrl = `${window.location.pathname}?screen=${targetSlug}`;
      window.history.replaceState(null, '', nextUrl);
      const heading = document.getElementById('main-heading');
      if (heading) {
        heading.focus({ preventScroll: true });
      }
    }
  }, [activeScreen]);

  useEffect(() => {
    const styleId = 'dynamic-print-page-style';
    let styleEl = document.getElementById(styleId) as HTMLStyleElement | null;
    if (!styleEl) {
      styleEl = document.createElement('style');
      styleEl.id = styleId;
      document.head.appendChild(styleEl);
    }
    styleEl.textContent = `@media print { @page { size: ${exportSettings.pdfPageSize} ${exportSettings.pdfOrientation}; margin: 14mm; } }`;
  }, [exportSettings.pdfPageSize, exportSettings.pdfOrientation]);

  useEffect(() => {
    if (selectedTagId && !scopedTags.some((t) => t.id === selectedTagId)) {
      setSelectedTagId(scopedTags[0]?.id ?? null);
    }
  }, [scopedTags, selectedTagId]);

  const announce = (msg: string) => {
    setLiveAnnouncement('');
    window.setTimeout(() => setLiveAnnouncement(msg), 40);
  };

  const navigateTo = (screen: ScreenId) => {
    const targetScreen: ScreenId = screen === 'details' ? 'explorer' : screen;
    if (targetScreen === 'explorer' || targetScreen === 'workspace') {
      if (!selectedTagId || !scopedTags.some((t) => t.id === selectedTagId)) {
        const preferred = scopedTags.find((t) => t.level === 2) ?? scopedTags[0];
        if (preferred) setSelectedTagId(preferred.id);
      }
      setInspectorTab('details');
      setRightInspectorOpen(true);
    } else if (targetScreen === 'validation') {
      setSelectedTagId(validationFlags[0]?.tagId ?? null);
      setInspectorTab('details');
      setRightInspectorOpen(false);
    } else if (targetScreen === 'configuration') {
      setInspectorTab('config');
      setRightInspectorOpen(false);
    } else if (
      targetScreen === 'preview' ||
      targetScreen === 'setup' ||
      targetScreen === 'export' ||
      targetScreen === 'confirmation'
    ) {
      setInspectorTab('info');
      setRightInspectorOpen(false);
    }
    setActiveScreen(targetScreen);
  };

  const handleCreateNewReport = (presetVersionId?: string) => {
    const newId = `rep-${Date.now()}`;
    const versionId = presetVersionId ?? 'v2026.2';
    const freshSetup: ReportSetupState = {
      reportTitle: '2026–2027 Curriculum Audit Draft',
      curriculumId: 'md-ugme',
      academicPeriod: '2026–2027 Academic Year',
      mapVersionId: versionId,
      taxonomyId: 'all',
      scopeMode: 'entire',
      selectedDomainIds: ALL_DOMAIN_IDS,
    };
    setActiveReportId(newId);
    setHasActiveSession(true);
    setSetup(freshSetup);
    setConfig({
      ...DEFAULT_CONFIG,
      finalTitle: freshSetup.reportTitle,
    });
    setExcludedTagIds(new Set());
    setReviewedFlagIds(new Set());
    setExportResult(null);
    setInspectorTab('info');
    setRightInspectorOpen(false);
    setActiveScreen('setup');
    announce('Started new curriculum mapping report setup.');
  };

  const handleOpenSavedReport = (reportId: string) => {
    const target = reports.find((r) => r.id === reportId);
    if (!target) return;
    setActiveReportId(target.id);
    setHasActiveSession(true);
    const loadedSetup: ReportSetupState = {
      reportTitle: target.name,
      curriculumId: target.curriculumId,
      academicPeriod: target.academicPeriod,
      mapVersionId: target.mapVersionId,
      taxonomyId: target.taxonomyId,
      scopeMode: target.scopeMode,
      selectedDomainIds: target.selectedDomainIds,
    };
    setSetup(loadedSetup);
    setConfig((prev) => ({
      ...prev,
      finalTitle: target.name,
      preparedBy: target.owner,
      reportNotes: target.notes,
    }));
    setExcludedTagIds(new Set(target.excludedTagIds));
    setReviewedFlagIds(new Set(target.reviewedFlagIds));
    setExportResult(null);
    setInspectorTab('details');
    setRightInspectorOpen(true);
    setActiveScreen('workspace');
    announce(`Opened report ${target.name}.`);
  };

  const nextReportCode = () => {
    const maxNum = reports.reduce((max, r) => {
      const m = /^RPT-(\d+)$/.exec(r.code);
      return m ? Math.max(max, Number(m[1])) : max;
    }, 112);
    return `RPT-${maxNum + 1}`;
  };

  const handleToggleStarReport = (reportId: string) => {
    setStarredReportIds((prev) => {
      const next = new Set(prev);
      if (next.has(reportId)) next.delete(reportId);
      else next.add(reportId);
      return next;
    });
  };

  const handleDuplicateReport = (reportId: string) => {
    const source = reports.find((r) => r.id === reportId);
    if (!source) return;
    const nowLabel = new Intl.DateTimeFormat('en-US', {
      month: 'short',
      day: '2-digit',
      year: 'numeric',
    }).format(new Date());

    const copy: SavedReport = {
      ...source,
      id: `rep-${Date.now()}`,
      code: nextReportCode(),
      name: `${source.name} (Copy)`,
      status: 'Draft',
      lastUpdated: nowLabel,
    };
    setReports((prev) => [copy, ...prev]);
    announce(`Duplicated report ${source.name}.`);
  };

  const handleDeleteReport = (reportId: string) => {
    setReports((prev) => prev.filter((r) => r.id !== reportId));
    if (activeReportId === reportId) {
      setActiveReportId(null);
    }
    announce('Deleted report from list.');
  };

  const upsertCurrentReportRecord = (status: SavedReport['status']) => {
    const id = activeReportId ?? `rep-${Date.now()}`;
    setActiveReportId(id);
    const existing = reports.find((r) => r.id === id);
    const nowLabel = new Intl.DateTimeFormat('en-US', {
      month: 'short',
      day: '2-digit',
      year: 'numeric',
    }).format(new Date());

    const record: SavedReport = {
      id,
      code: existing?.code ?? nextReportCode(),
      name: config.finalTitle.trim() || setup.reportTitle.trim() || 'Untitled Mapping Report',
      curriculumId: setup.curriculumId,
      academicPeriod: setup.academicPeriod,
      mapVersionId: setup.mapVersionId,
      taxonomyId: setup.taxonomyId,
      scopeMode: setup.scopeMode,
      selectedDomainIds: setup.selectedDomainIds,
      owner: config.preparedBy.trim() || 'Curriculum Coordinator',
      lastUpdated: nowLabel,
      status,
      reviewedFlagIds: Array.from(reviewedFlagIds),
      excludedTagIds: Array.from(excludedTagIds),
      notes: config.reportNotes,
    };

    setReports((prev) => {
      const exists = prev.some((r) => r.id === id);
      if (exists) {
        return prev.map((r) => (r.id === id ? record : r));
      }
      return [record, ...prev];
    });
  };

  const handleSetupChange = (next: ReportSetupState) => {
    const titleChanged = next.reportTitle !== setup.reportTitle;
    setSetup(next);
    if (titleChanged && config.finalTitle === setup.reportTitle) {
      setConfig((prev) => ({ ...prev, finalTitle: next.reportTitle }));
    }
  };

  const handleToggleExpand = (tagId: string) => {
    setExpandedIds((prev) => {
      const next = new Set(prev);
      if (next.has(tagId)) next.delete(tagId);
      else next.add(tagId);
      return next;
    });
  };

  const handleExpandAll = () => {
    const allExpandable = scopedTags
      .filter((t) => t.childIds.length > 0)
      .map((t) => t.id);
    setExpandedIds(new Set(allExpandable));
    announce(`Expanded all ${allExpandable.length} parent groups.`);
  };

  const handleCollapseAll = () => {
    setExpandedIds(new Set());
    announce('Collapsed all hierarchy groups. Report completeness remains unchanged.');
  };

  const handleExpandBranch = (domainId: string) => {
    const branchExpandable = scopedTags
      .filter((t) => t.domainId === domainId && t.childIds.length > 0)
      .map((t) => t.id);
    setExpandedIds((prev) => {
      const next = new Set(prev);
      for (const id of branchExpandable) next.add(id);
      return next;
    });
    announce(`Expanded all nested tags in domain ${domainId}.`);
  };

  const handleInspectPinnedFlag = (reportId: string, tagId: string) => {
    const target = reports.find((r) => r.id === reportId);
    if (target) {
      setActiveReportId(target.id);
      setHasActiveSession(true);
      setSetup({
        reportTitle: target.name,
        curriculumId: target.curriculumId,
        academicPeriod: target.academicPeriod,
        mapVersionId: target.mapVersionId,
        taxonomyId: target.taxonomyId,
        scopeMode: target.scopeMode,
        selectedDomainIds: target.selectedDomainIds,
      });
      setConfig((prev) => ({
        ...prev,
        finalTitle: target.name,
        preparedBy: target.owner,
        reportNotes: target.notes,
      }));
      setExcludedTagIds(new Set(target.excludedTagIds));
      setReviewedFlagIds(new Set(target.reviewedFlagIds));
      setExportResult(null);
    }
    setSelectedTagId(tagId);
    setInspectorTab('details');
    setRightInspectorOpen(true);
    setActiveScreen('validation');
    announce(`Inspecting flagged tag ${tagId} in Review & Validation.`);
  };

  const handleSelectTag = (tagId: string, openDetails = true) => {
    setSelectedTagId(tagId);
    if (openDetails) {
      setRightInspectorOpen(true);
      setInspectorTab('details');
    }
  };

  const handleSelectTagFromStudio = (tagId: string, goToScreen?: ScreenId) => {
    setSelectedTagId(tagId);
    setRightInspectorOpen(true);
    setInspectorTab('details');
    if (goToScreen) {
      setActiveScreen(goToScreen);
    }
  };

  const handleToggleIncludeTag = (tagId: string, descendantIds: string[]) => {
    setExcludedTagIds((prev) => {
      const next = new Set(prev);
      const currentlyExcluded = next.has(tagId);
      if (currentlyExcluded) {
        next.delete(tagId);
        for (const d of descendantIds) next.delete(d);
      } else {
        next.add(tagId);
        for (const d of descendantIds) next.add(d);
      }
      return next;
    });
  };

  const handleToggleIncludeAll = (includeAll: boolean) => {
    if (includeAll) {
      setExcludedTagIds(new Set());
      announce(`Included all ${scopedTags.length} scoped tags in report.`);
    } else {
      setExcludedTagIds(new Set(scopedTags.map((t) => t.id)));
      announce('Excluded all scoped tags from report.');
    }
  };

  const handleToggleReviewed = (flagId: string) => {
    setReviewedFlagIds((prev) => {
      const next = new Set(prev);
      if (next.has(flagId)) {
        next.delete(flagId);
        announce('Review acknowledgement removed.');
      } else {
        next.add(flagId);
        announce('Item marked as reviewed for this report.');
      }
      if (activeReportId) {
        const nextArr = Array.from(next);
        setReports((prevReports) =>
          prevReports.map((r) =>
            r.id === activeReportId ? { ...r, reviewedFlagIds: nextArr } : r
          )
        );
      }
      return next;
    });
  };

  const executeExport = (overrideFormat?: 'pdf' | 'csv') => {
    const format = overrideFormat ?? exportSettings.format;
    if (overrideFormat && overrideFormat !== exportSettings.format) {
      setExportSettings((prev) => ({ ...prev, format: overrideFormat }));
    }

    const version = MAP_VERSIONS.find((v) => v.id === setup.mapVersionId);
    const fileName = slugifyFilename(
      config.finalTitle || setup.reportTitle,
      version?.code ?? setup.mapVersionId,
      format
    );
    const now = new Date();
    const timestamp = new Intl.DateTimeFormat('en-US', {
      dateStyle: 'medium',
      timeStyle: 'short',
    }).format(now);

    if (format === 'csv') {
      try {
        const csvContent = buildReportCsv({
          setup,
          config,
          exportSettings,
          includedTags,
          reviewedFlagIds,
          flags: validationFlags,
        });
        const byteSize = triggerBlobDownload(csvContent, fileName, 'text/csv;charset=utf-8;');
        setExportResult({
          status: 'success',
          format: 'csv',
          fileName,
          timestamp,
          includedTagCount: includedTags.length,
          collapsedAtExportCount: collapsedButIncludedCount,
          byteSize,
          csvContent,
        });
        upsertCurrentReportRecord(unreviewedFlagCount === 0 ? 'Ready' : 'In review');
        setRightInspectorOpen(false);
        setActiveScreen('confirmation');
        announce(`CSV file ${fileName} downloaded with ${includedTags.length} tags.`);
      } catch (err) {
        setExportResult({
          status: 'error',
          format: 'csv',
          fileName,
          timestamp,
          includedTagCount: includedTags.length,
          collapsedAtExportCount: collapsedButIncludedCount,
          errorMessage: err instanceof Error ? err.message : 'Unable to generate CSV file.',
        });
        setRightInspectorOpen(false);
        setActiveScreen('confirmation');
      }
      return;
    }

    try {
      const pdfBytes = buildReportPdfBytes({
        setup,
        config,
        exportSettings,
        includedTags,
        collapsedAtExportCount: collapsedButIncludedCount,
        flags: validationFlags,
        reviewedFlagIds,
        generatedDateLabel,
      });
      const pdfCopy = new Uint8Array(pdfBytes);
      const byteSize = triggerBlobDownload(pdfCopy, fileName, 'application/pdf');

      setExportResult({
        status: 'success',
        format: 'pdf',
        fileName,
        timestamp,
        includedTagCount: includedTags.length,
        collapsedAtExportCount: collapsedButIncludedCount,
        byteSize,
        pdfBytes: pdfCopy,
        pageSize: exportSettings.pdfPageSize,
        orientation: exportSettings.pdfOrientation,
      });
      upsertCurrentReportRecord(unreviewedFlagCount === 0 ? 'Ready' : 'In review');
      setRightInspectorOpen(false);
      setActiveScreen('confirmation');
      announce(`PDF file ${fileName} downloaded with ${includedTags.length} tags.`);
    } catch (err) {
      setExportResult({
        status: 'error',
        format: 'pdf',
        fileName,
        timestamp,
        includedTagCount: includedTags.length,
        collapsedAtExportCount: collapsedButIncludedCount,
        errorMessage:
          err instanceof Error ? err.message : 'Unable to generate PDF document.',
      });
      setRightInspectorOpen(false);
      setActiveScreen('confirmation');
    }
  };

  const handleDownloadAgain = () => {
    if (!exportResult) return;
    if (exportResult.format === 'csv' && exportResult.csvContent) {
      triggerBlobDownload(exportResult.csvContent, exportResult.fileName, 'text/csv;charset=utf-8;');
      announce(`Downloaded ${exportResult.fileName} again.`);
    } else if (exportResult.format === 'pdf' && exportResult.pdfBytes) {
      triggerBlobDownload(
        new Uint8Array(exportResult.pdfBytes),
        exportResult.fileName,
        'application/pdf'
      );
      announce(`Downloaded ${exportResult.fileName} again.`);
    }
  };

  const curriculumObj = CURRICULA.find((c) => c.id === setup.curriculumId);
  const selectedTag = useMemo(() => {
    if (activeScreen === 'validation') {
      const flaggedIds = new Set(validationFlags.map((f) => f.tagId));
      const id =
        selectedTagId && flaggedIds.has(selectedTagId)
          ? selectedTagId
          : validationFlags[0]?.tagId ?? null;
      return id ? scopedTags.find((t) => t.id === id) ?? null : null;
    }
    return scopedTags.find((t) => t.id === selectedTagId) ?? scopedTags[0] ?? null;
  }, [activeScreen, validationFlags, scopedTags, selectedTagId]);

  // Craft top-right studio action pill (Continue -> or Export Report)
  const topbarActions = (() => {
    if (activeScreen === 'dashboard') {
      return null;
    }

    if (activeScreen === 'setup') {
      return (
        <button
          type="button"
          className="btn btn-secondary btn-pill"
          onClick={() => {
            upsertCurrentReportRecord('Draft');
            announce('Report draft saved.');
          }}
        >
          <span>Save draft</span>
        </button>
      );
    }

    if (activeScreen === 'explorer' || activeScreen === 'details') {
      return (
        <button
          type="button"
          className="btn btn-primary btn-pill"
          onClick={() => {
            setInspectorTab('details');
            setRightInspectorOpen(true);
            setActiveScreen('workspace');
          }}
        >
          <span>Continue</span>
          <ArrowRight size={13} strokeWidth={2} aria-hidden="true" />
        </button>
      );
    }

    if (activeScreen === 'workspace') {
      return (
        <button
          type="button"
          className="btn btn-primary btn-pill"
          onClick={() => {
            upsertCurrentReportRecord(unreviewedFlagCount === 0 ? 'Ready' : 'In review');
            setSelectedTagId(validationFlags[0]?.tagId ?? null);
            setInspectorTab('details');
            setRightInspectorOpen(false);
            setActiveScreen('validation');
          }}
        >
          <span>Continue</span>
          <ArrowRight size={13} strokeWidth={2} aria-hidden="true" />
        </button>
      );
    }

    if (activeScreen === 'validation') {
      return (
        <button
          type="button"
          className="btn btn-primary btn-pill"
          onClick={() => {
            setInspectorTab('config');
            setRightInspectorOpen(false);
            setActiveScreen('configuration');
          }}
        >
          <span>Continue</span>
          <ArrowRight size={13} strokeWidth={2} aria-hidden="true" />
        </button>
      );
    }

    if (activeScreen === 'configuration') {
      return (
        <button
          type="button"
          className="btn btn-secondary btn-pill"
          onClick={() => {
            setInspectorTab('info');
            setRightInspectorOpen(false);
            setActiveScreen('preview');
          }}
        >
          <Eye size={13} strokeWidth={1.7} aria-hidden="true" />
          <span>Preview</span>
        </button>
      );
    }

    if (activeScreen === 'preview') {
      return (
        <>
          <button
            type="button"
            className="btn btn-secondary btn-pill"
            onClick={() => window.print()}
          >
            <Printer size={13} strokeWidth={1.7} aria-hidden="true" />
            <span>Print</span>
          </button>
          <button
            type="button"
            className="btn btn-primary btn-pill"
            onClick={() => {
              setInspectorTab('info');
              setRightInspectorOpen(false);
              setActiveScreen('export');
            }}
          >
            <span>Export Report</span>
            <ArrowRight size={13} strokeWidth={2} aria-hidden="true" />
          </button>
        </>
      );
    }

    if (activeScreen === 'export') {
      return (
        <button
          type="button"
          className="btn btn-secondary btn-pill"
          onClick={() => {
            setInspectorTab('info');
            setRightInspectorOpen(false);
            setActiveScreen('preview');
          }}
        >
          <Eye size={13} strokeWidth={1.7} aria-hidden="true" />
          <span>Preview</span>
        </button>
      );
    }

    return null;
  })();

  const studioInspectorNode = (
    <CraftStudioInspector
      activeTab={inspectorTab}
      onChangeTab={setInspectorTab}
      selectedTag={selectedTag}
      scopedTags={scopedTags}
      includedTags={includedTags}
      collapsedButIncludedCount={collapsedButIncludedCount}
      flags={validationFlags}
      reviewedFlagIds={reviewedFlagIds}
      setup={setup}
      config={config}
      onChangeConfig={setConfig}
      onSelectTag={(id) => {
        setSelectedTagId(id);
        setInspectorTab('details');
      }}
      onExpandAll={handleExpandAll}
      onCollapseAll={handleCollapseAll}
    />
  );

  return (
    <>
      <AppShell
        activeScreen={activeScreen}
        dashboardSection={dashboardSection}
        activeReportTitle={config.finalTitle.trim() || setup.reportTitle}
        mapVersionId={setup.mapVersionId}
        hasActiveSession={hasActiveSession}
        hasExported={Boolean(exportResult)}
        unreviewedFlagCount={unreviewedFlagCount}
        baselineFlagCount={baselineFlagCount}
        reports={reports}
        starredReportIds={starredReportIds}
        scopedTags={scopedTags}
        validationFlags={validationFlags}
        selectedTagId={selectedTagId}
        rightInspectorOpen={rightInspectorOpen}
        rightInspector={studioInspectorNode}
        liveAnnouncement={liveAnnouncement}
        topbarActions={topbarActions}
        onToggleRightInspector={() => setRightInspectorOpen((prev) => !prev)}
        onNavigate={navigateTo}
        onSelectDashboardSection={(sec) => {
          setDashboardSection(sec);
          setActiveScreen('dashboard');
        }}
        onOpenReport={handleOpenSavedReport}
        onOpenValidationQueue={() => {
          setSelectedTagId(validationFlags[0]?.tagId ?? null);
          setInspectorTab('details');
          setRightInspectorOpen(false);
          setActiveScreen('validation');
        }}
        onQuickCreateReport={() => handleCreateNewReport()}
        onSelectTagFromStudio={handleSelectTagFromStudio}
        onExpandAll={handleExpandAll}
        onCollapseAll={handleCollapseAll}
      >
        {activeScreen === 'dashboard' && (
          <DashboardScreen
            section={dashboardSection}
            reports={reports}
            starredReportIds={starredReportIds}
            baselineFlagCount={baselineFlagCount}
            onSelectSection={(sec) => setDashboardSection(sec)}
            onToggleStar={handleToggleStarReport}
            onCreateNew={handleCreateNewReport}
            onOpenReport={handleOpenSavedReport}
            onInspectPinnedFlag={handleInspectPinnedFlag}
            onDuplicateReport={handleDuplicateReport}
            onDeleteReport={handleDeleteReport}
            onRestoreReports={() => {
              setReports(INITIAL_SAVED_REPORTS);
              announce('Restored reports.');
            }}
          />
        )}

        {activeScreen === 'setup' && (
          <ReportSetupScreen
            setup={setup}
            onChange={handleSetupChange}
            onBack={() => {
              setDashboardSection('reports');
              setActiveScreen('dashboard');
            }}
            onContinue={() => {
              upsertCurrentReportRecord('Draft');
              setInspectorTab('details');
              setRightInspectorOpen(true);
              setActiveScreen('explorer');
            }}
          />
        )}

        {(activeScreen === 'explorer' || activeScreen === 'details') && (
          <MappingExplorerScreen
            scopedTags={scopedTags}
            mapVersionId={setup.mapVersionId}
            expandedIds={expandedIds}
            selectedTagId={selectedTagId}
            onToggleExpand={handleToggleExpand}
            onExpandBranch={handleExpandBranch}
            onExpandAll={handleExpandAll}
            onCollapseAll={handleCollapseAll}
            onSelectTag={handleSelectTag}
          />
        )}

        {activeScreen === 'workspace' && (
          <ReportWorkspaceScreen
            mapVersionId={setup.mapVersionId}
            scopedTags={scopedTags}
            expandedIds={expandedIds}
            excludedTagIds={excludedTagIds}
            selectedTagId={selectedTagId}
            onToggleExpand={handleToggleExpand}
            onExpandBranch={handleExpandBranch}
            onExpandAll={handleExpandAll}
            onCollapseAll={handleCollapseAll}
            onToggleIncludeTag={handleToggleIncludeTag}
            onToggleIncludeAll={handleToggleIncludeAll}
            onSelectTag={(id, open) => {
              setSelectedTagId(id);
              if (open) {
                setRightInspectorOpen(true);
                setInspectorTab('details');
              }
            }}
          />
        )}

        {activeScreen === 'validation' && (
          <ValidationScreen
            flags={validationFlags}
            reviewedFlagIds={reviewedFlagIds}
            selectedTagId={selectedTagId}
            onToggleReviewed={handleToggleReviewed}
            onSelectTag={(id, open) => {
              setSelectedTagId(id);
              if (open) {
                setRightInspectorOpen(true);
                setInspectorTab('details');
              }
            }}
          />
        )}

        {activeScreen === 'configuration' && (
          <ReportConfigurationScreen
            setup={setup}
            config={config}
            includedTags={includedTags}
            collapsedButIncludedCount={collapsedButIncludedCount}
            flags={validationFlags}
            onChange={setConfig}
            onBack={() => {
              setSelectedTagId(validationFlags[0]?.tagId ?? null);
              setInspectorTab('details');
              setRightInspectorOpen(false);
              setActiveScreen('validation');
            }}
            onContinue={() => {
              setInspectorTab('info');
              setRightInspectorOpen(false);
              setActiveScreen('preview');
            }}
          />
        )}

        {activeScreen === 'preview' && (
          <ReportPreviewScreen
            setup={setup}
            config={config}
            includedTags={includedTags}
            collapsedAtPreviewCount={collapsedButIncludedCount}
            flags={validationFlags}
            reviewedFlagIds={reviewedFlagIds}
            generatedDateLabel={generatedDateLabel}
          />
        )}

        {activeScreen === 'export' && (
          <ExportSettingsScreen
            setup={setup}
            config={config}
            exportSettings={exportSettings}
            includedTags={includedTags}
            collapsedAtExportCount={collapsedButIncludedCount}
            curriculumName={curriculumObj?.shortName ?? setup.curriculumId}
            onChange={setExportSettings}
            onBack={() => {
              setRightInspectorOpen(false);
              setActiveScreen('preview');
            }}
            onExecuteExport={() => executeExport()}
          />
        )}

        {activeScreen === 'confirmation' && (
          <ExportConfirmationScreen
            setup={setup}
            exportResult={exportResult}
            onDownloadAgain={handleDownloadAgain}
            onExportOtherFormat={(fmt) => executeExport(fmt)}
            onOpenPreview={() => {
              setRightInspectorOpen(false);
              setActiveScreen('preview');
            }}
            onBackToDashboard={() => {
              setDashboardSection('reports');
              setActiveScreen('dashboard');
            }}
          />
        )}
      </AppShell>

      <div className="print-only-root" aria-hidden="true">
        <ReportDocumentView
          setup={setup}
          config={config}
          includedTags={includedTags}
          flags={validationFlags}
          reviewedFlagIds={reviewedFlagIds}
          generatedDateLabel={generatedDateLabel}
          collapsedAtPreviewCount={collapsedButIncludedCount}
          forPrint
        />
      </div>
    </>
  );
}
