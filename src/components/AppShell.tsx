import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import {
  Archive,
  Bell,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronsDownUp,
  ChevronsUpDown,
  Download,
  FileCheck2,
  FilePlus2,
  FileText,
  Folder,
  FolderKanban,
  GitBranch,
  Hash,
  HelpCircle,
  History,
  LayoutGrid,
  LayoutList,
  Layers,
  List,
  PanelLeft,
  PanelRight,
  Search,
  ShieldAlert,
  SlidersHorizontal,
  Star,
  TableProperties,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import { CURRICULUM_TAGS, DEMO_INSTITUTION, MAP_VERSIONS } from '../data/curriculumData';
import type {
  DashboardSection,
  ResolvedTag,
  SavedReport,
  ScreenId,
  ValidationFlag,
} from '../types/curriculum';

export interface WorkflowStepDef {
  id: ScreenId;
  label: string;
}

export const WORKFLOW_STEPS: WorkflowStepDef[] = [
  { id: 'setup', label: 'Setup' },
  { id: 'explorer', label: 'Mapping Explorer' },
  { id: 'workspace', label: 'Full Mapping Review' },
  { id: 'validation', label: 'Review & Validation' },
  { id: 'configuration', label: 'Configuration' },
  { id: 'preview', label: 'Report Preview' },
  { id: 'export', label: 'Export Settings' },
  { id: 'confirmation', label: 'Export Confirmation' },
];

type StudioLeftTab = 'workflow' | 'toc' | 'validation';

interface AppShellProps {
  activeScreen: ScreenId;
  dashboardSection: DashboardSection;
  activeReportTitle: string;
  mapVersionId: string;
  hasActiveSession: boolean;
  hasExported: boolean;
  unreviewedFlagCount: number;
  baselineFlagCount: number;
  reports: SavedReport[];
  starredReportIds: Set<string>;
  scopedTags: ResolvedTag[];
  validationFlags: ValidationFlag[];
  selectedTagId: string | null;
  rightInspectorOpen: boolean;
  rightInspector?: ReactNode;
  liveAnnouncement: string;
  topbarActions?: ReactNode;
  onToggleRightInspector: () => void;
  onNavigate: (screen: ScreenId) => void;
  onSelectDashboardSection: (section: DashboardSection) => void;
  onOpenReport: (reportId: string) => void;
  onOpenValidationQueue: () => void;
  onQuickCreateReport: () => void;
  onSelectTagFromStudio: (tagId: string, goToScreen?: ScreenId) => void;
  onExpandAll: () => void;
  onCollapseAll: () => void;
  children: ReactNode;
}

export function AppShell({
  activeScreen,
  dashboardSection,
  activeReportTitle,
  mapVersionId,
  hasActiveSession,
  hasExported,
  unreviewedFlagCount,
  baselineFlagCount,
  reports,
  starredReportIds,
  scopedTags,
  validationFlags,
  selectedTagId,
  rightInspectorOpen,
  rightInspector,
  liveAnnouncement,
  topbarActions,
  onToggleRightInspector,
  onNavigate,
  onSelectDashboardSection,
  onOpenReport,
  onOpenValidationQueue,
  onQuickCreateReport,
  onSelectTagFromStudio,
  onExpandAll,
  onCollapseAll,
  children,
}: AppShellProps) {
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [studioLeftTab, setStudioLeftTab] = useState<StudioLeftTab>('workflow');
  const [switcherOpen, setSwitcherOpen] = useState(false);
  const [helpOpen, setHelpOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [quickOpen, setQuickOpen] = useState(false);
  const [quickQuery, setQuickQuery] = useState('');
  const [quickHoverIndex, setQuickHoverIndex] = useState(0);

  const switcherRef = useRef<HTMLDivElement>(null);
  const helpRef = useRef<HTMLDivElement>(null);
  const notifRef = useRef<HTMLDivElement>(null);
  const quickInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setQuickOpen(true);
      } else if (e.key === 'Escape') {
        setSwitcherOpen(false);
        setHelpOpen(false);
        setNotifOpen(false);
        setQuickOpen(false);
      }
    };
    const handleOutside = (e: MouseEvent) => {
      if (switcherOpen && switcherRef.current && !switcherRef.current.contains(e.target as Node)) {
        setSwitcherOpen(false);
      }
      if (helpOpen && helpRef.current && !helpRef.current.contains(e.target as Node)) {
        setHelpOpen(false);
      }
      if (notifOpen && notifRef.current && !notifRef.current.contains(e.target as Node)) {
        setNotifOpen(false);
      }
    };
    document.addEventListener('keydown', handleKey);
    document.addEventListener('mousedown', handleOutside);
    return () => {
      document.removeEventListener('keydown', handleKey);
      document.removeEventListener('mousedown', handleOutside);
    };
  }, [switcherOpen, helpOpen, notifOpen]);

  useEffect(() => {
    if (quickOpen) {
      setQuickHoverIndex(0);
      window.setTimeout(() => quickInputRef.current?.focus(), 20);
    }
  }, [quickOpen]);

  const activeVersion = MAP_VERSIONS.find((v) => v.id === mapVersionId);
  const normalizedScreen: ScreenId = activeScreen === 'details' ? 'explorer' : activeScreen;
  const activeStepIndex = WORKFLOW_STEPS.findIndex((s) => s.id === normalizedScreen);
  const isDashboard = activeScreen === 'dashboard';
  const isTreeOrListScreen =
    activeScreen === 'explorer' ||
    activeScreen === 'details' ||
    activeScreen === 'workspace' ||
    activeScreen === 'validation';
  const isHierarchyTreeScreen =
    activeScreen === 'explorer' || activeScreen === 'details' || activeScreen === 'workspace';

  const starredReports = useMemo(
    () => reports.filter((r) => starredReportIds.has(r.id)),
    [reports, starredReportIds]
  );

  const tocItems = useMemo(
    () => scopedTags.filter((t) => t.level === 0 || t.level === 1),
    [scopedTags]
  );

  const quickResults = useMemo(() => {
    const q = quickQuery.trim().toLowerCase();
    const matchedReports = reports
      .filter(
        (r) =>
          !q ||
          r.name.toLowerCase().includes(q) ||
          r.code.toLowerCase().includes(q) ||
          r.mapVersionId.toLowerCase().includes(q)
      )
      .slice(0, 6)
      .map((r) => ({
        kind: 'report' as const,
        id: r.id,
        title: r.name,
        subtitle: `${r.code} · ${r.mapVersionId} · ${r.owner}`,
        status: r.status,
      }));

    const matchedTags = CURRICULUM_TAGS.filter(
      (t) =>
        t.availableInVersions.includes('v2026.2') &&
        (!q || t.title.toLowerCase().includes(q) || t.code.toLowerCase().includes(q))
    )
      .slice(0, 4)
      .map((t) => ({
        kind: 'tag' as const,
        id: t.id,
        title: `${t.code} · ${t.title}`,
        subtitle: `${t.taxonomyLabel} · v2026.2`,
        status: t.status,
      }));

    return [...matchedReports, ...matchedTags];
  }, [reports, quickQuery]);

  const activeQuickPreview = quickResults[quickHoverIndex] ?? quickResults[0] ?? null;

  const getStepIcon = (id: ScreenId) => {
    const props = { size: 14, strokeWidth: 1.65, 'aria-hidden': true as const };
    switch (id) {
      case 'setup':
        return <FolderKanban {...props} />;
      case 'explorer':
        return <GitBranch {...props} />;
      case 'details':
        return <Layers {...props} />;
      case 'workspace':
        return <TableProperties {...props} />;
      case 'validation':
        return <ShieldAlert {...props} />;
      case 'configuration':
        return <SlidersHorizontal {...props} />;
      case 'preview':
        return <FileText {...props} />;
      case 'export':
        return <Download {...props} />;
      case 'confirmation':
        return <FileCheck2 {...props} />;
      default:
        return <LayoutList {...props} />;
    }
  };

  return (
    <div className={`craft-shell ${isDashboard ? '' : 'is-studio'}`}>
      <a href="#main-heading" className="skip-link visually-hidden">
        Skip to main content
      </a>

      <div aria-live="polite" aria-atomic="true" className="visually-hidden">
        {liveAnnouncement}
      </div>

      {/* ====================================================================
          TOP CHROME BAR (48px Craft Global Bar vs 44px Seamless Studio Bar)
          ==================================================================== */}
      {isDashboard ? (
        <header className="craft-topbar">
          <div className={`craft-topbar-sidebar-slot ${sidebarCollapsed ? 'is-collapsed' : ''}`}>
            <button
              type="button"
              className="craft-sidebar-toggle"
              aria-label={sidebarCollapsed ? 'Show sidebar' : 'Hide sidebar'}
              aria-pressed={sidebarCollapsed}
              onClick={() => setSidebarCollapsed((prev) => !prev)}
              title={sidebarCollapsed ? 'Show sidebar' : 'Hide sidebar'}
            >
              <PanelLeft size={16} strokeWidth={1.6} aria-hidden="true" />
              <ChevronDown size={11} strokeWidth={1.8} aria-hidden="true" />
            </button>
          </div>

          <div className="craft-topbar-main-slot">
            <div className="craft-quickopen-wrap">
              <button
                type="button"
                className="craft-quickopen-trigger"
                aria-label="Search reports, tags, maps (Command K)"
                onClick={() => setQuickOpen(true)}
              >
                <Search size={13.5} strokeWidth={1.7} aria-hidden="true" />
                <span
                  style={{
                    flex: 1,
                    textAlign: 'left',
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                    whiteSpace: 'nowrap',
                  }}
                >
                  Search reports, tags, maps...
                </span>
                <kbd className="kbd-hint" aria-hidden="true">
                  ⌘K
                </kbd>
              </button>
            </div>

            <div className="craft-topbar-utilities">
              <div className="popover-anchor" ref={notifRef}>
                <button
                  type="button"
                  className={`craft-util-icon-btn ${notifOpen ? 'is-active' : ''}`}
                  aria-label="Validation notifications"
                  aria-expanded={notifOpen}
                  onClick={() => setNotifOpen((prev) => !prev)}
                >
                  <Bell size={16} strokeWidth={1.6} aria-hidden="true" />
                  {baselineFlagCount > 0 && <span className="craft-notif-dot" aria-hidden="true" />}
                </button>
                {notifOpen && (
                  <div className="popover-panel craft-frosted-popover" role="dialog" aria-label="Validation notifications">
                    <div className="popover-title">
                      <span>Validation Queue</span>
                      <button
                        type="button"
                        className="craft-close-circle"
                        aria-label="Close notifications"
                        onClick={() => setNotifOpen(false)}
                      >
                        <X size={11} strokeWidth={2.3} aria-hidden="true" />
                      </button>
                    </div>
                    <p style={{ margin: '0 0 12px', fontSize: 12.5, color: 'var(--text-secondary)', lineHeight: 1.45 }}>
                      <strong>{baselineFlagCount} items</strong> in baseline <code>v2026.2</code> are awaiting coordinator review before accreditation export.
                    </p>
                    <button
                      type="button"
                      className="btn btn-primary btn-sm"
                      style={{ width: '100%' }}
                      onClick={() => {
                        setNotifOpen(false);
                        onOpenValidationQueue();
                      }}
                    >
                      Open Validation Queue
                    </button>
                  </div>
                )}
              </div>

              <div className="popover-anchor" ref={helpRef}>
                <button
                  type="button"
                  className={`craft-util-icon-btn ${helpOpen ? 'is-active' : ''}`}
                  aria-label="Help and studio info"
                  aria-expanded={helpOpen}
                  onClick={() => setHelpOpen((prev) => !prev)}
                >
                  <HelpCircle size={16} strokeWidth={1.6} aria-hidden="true" />
                </button>
                {helpOpen && (
                  <div className="popover-panel craft-frosted-popover" role="dialog" aria-label="Studio information">
                    <div className="popover-title">
                      <span>Curriculum Mapping Studio</span>
                      <button
                        type="button"
                        className="craft-close-circle"
                        aria-label="Close help"
                        onClick={() => setHelpOpen(false)}
                      >
                        <X size={11} strokeWidth={2.3} aria-hidden="true" />
                      </button>
                    </div>
                    <p style={{ margin: 0, fontSize: 12.5, color: 'var(--text-secondary)', lineHeight: 1.5 }}>
                      {DEMO_INSTITUTION.name}. All included curriculum hierarchy levels export in full regardless of on-screen row expansion state.
                    </p>
                  </div>
                )}
              </div>
            </div>
          </div>
        </header>
      ) : (
        /* Craft Seamless 44px 3-Pane Studio Top Bar (#F2F3F5) */
        <header className="craft-topbar">
          <div className="craft-studio-top-left">
            <button
              type="button"
              className="craft-sidebar-toggle"
              aria-label={sidebarCollapsed ? 'Show outline pane' : 'Hide outline pane'}
              aria-pressed={sidebarCollapsed}
              onClick={() => setSidebarCollapsed((prev) => !prev)}
            >
              <PanelLeft size={16} strokeWidth={1.6} aria-hidden="true" />
              <ChevronDown size={11} strokeWidth={1.8} aria-hidden="true" />
            </button>
            <button
              type="button"
              className="craft-studio-back-pill"
              onClick={() => {
                onSelectDashboardSection('reports');
                onNavigate('dashboard');
              }}
            >
              <ChevronLeft size={13.5} strokeWidth={1.9} aria-hidden="true" />
              <span>All Reports</span>
            </button>
          </div>

          <div className="craft-studio-top-center" title={activeReportTitle}>
            {activeReportTitle}
          </div>

          <div className="craft-studio-top-right">
            <span
              className="owner-avatar"
              title="Dr. Hannah Patel · Curriculum Coordinator"
              style={{ background: '#e07a5f', color: '#ffffff', width: 24, height: 24, fontSize: 10 }}
            >
              HP
            </span>
            {topbarActions}

            <div className="popover-anchor" ref={notifRef}>
              <button
                type="button"
                className={`craft-util-icon-btn ${notifOpen ? 'is-active' : ''}`}
                aria-label="Validation notifications"
                aria-expanded={notifOpen}
                onClick={() => setNotifOpen((prev) => !prev)}
              >
                <Bell size={15.5} strokeWidth={1.6} aria-hidden="true" />
                {unreviewedFlagCount > 0 && <span className="craft-notif-dot" aria-hidden="true" />}
              </button>
              {notifOpen && (
                <div className="popover-panel craft-frosted-popover" role="dialog" aria-label="Report validation alerts">
                  <div className="popover-title">
                    <span>Validation Alerts</span>
                    <button
                      type="button"
                      className="craft-close-circle"
                      aria-label="Close alerts"
                      onClick={() => setNotifOpen(false)}
                    >
                      <X size={11} strokeWidth={2.3} aria-hidden="true" />
                    </button>
                  </div>
                  <p style={{ margin: '0 0 10px', fontSize: 12.5, color: 'var(--text-secondary)', lineHeight: 1.45 }}>
                    <strong>{unreviewedFlagCount} items</strong> remain pending in {activeVersion?.code ?? mapVersionId}.
                  </p>
                  <button
                    type="button"
                    className="btn btn-primary btn-sm"
                    style={{ width: '100%' }}
                    onClick={() => {
                      setNotifOpen(false);
                      onNavigate('validation');
                    }}
                  >
                    Review Flagged Items
                  </button>
                </div>
              )}
            </div>

            <div className="popover-anchor" ref={helpRef}>
              <button
                type="button"
                className={`craft-util-icon-btn ${helpOpen ? 'is-active' : ''}`}
                aria-label="Studio help"
                aria-expanded={helpOpen}
                onClick={() => setHelpOpen((prev) => !prev)}
              >
                <HelpCircle size={15.5} strokeWidth={1.6} aria-hidden="true" />
              </button>
              {helpOpen && (
                <div className="popover-panel craft-frosted-popover" role="dialog" aria-label="Studio help">
                  <div className="popover-title">
                    <span>Report Completeness</span>
                    <button
                      type="button"
                      className="craft-close-circle"
                      aria-label="Close help"
                      onClick={() => setHelpOpen(false)}
                    >
                      <X size={11} strokeWidth={2.3} aria-hidden="true" />
                    </button>
                  </div>
                  <p style={{ margin: 0, fontSize: 12.5, color: 'var(--text-secondary)', lineHeight: 1.5 }}>
                    Collapsing hierarchy rows on screen never omits nested curriculum objectives from Report Preview or Export.
                  </p>
                </div>
              )}
            </div>

            <button
              type="button"
              className={`craft-sidebar-toggle ${rightInspectorOpen ? 'is-active' : ''}`}
              aria-label={rightInspectorOpen ? 'Hide right inspector' : 'Show right inspector'}
              aria-pressed={rightInspectorOpen}
              title={rightInspectorOpen ? 'Hide inspector' : 'Show inspector'}
              onClick={onToggleRightInspector}
            >
              <PanelRight size={16} strokeWidth={1.6} aria-hidden="true" />
              <ChevronDown size={11} strokeWidth={1.8} aria-hidden="true" />
            </button>
          </div>
        </header>
      )}

      {/* ====================================================================
          MAIN BODY: 2-PANE GLOBAL (#F8F8FA + #FFFFFF) OR 3-PANE STUDIO (#F2F3F5)
          ==================================================================== */}
      <div className="craft-body">
        <aside
          className={`craft-sidebar ${sidebarCollapsed ? 'is-collapsed' : ''}`}
          aria-label="Workspace navigation"
          aria-hidden={sidebarCollapsed}
        >
          {isDashboard ? (
            <>
              <div className="craft-sidebar-scroll">
                <div className="popover-anchor" style={{ width: '100%', marginBottom: 4 }} ref={switcherRef}>
                  <button
                    type="button"
                    className="craft-space-btn"
                    aria-haspopup="menu"
                    aria-expanded={switcherOpen}
                    onClick={() => setSwitcherOpen((prev) => !prev)}
                  >
                    <span className="craft-space-emblem" aria-hidden="true">
                      NM
                    </span>
                    <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                      Northbridge Med
                    </span>
                    <ChevronDown size={12} strokeWidth={1.8} color="#8e8e93" aria-hidden="true" />
                  </button>

                  {switcherOpen && (
                    <div
                      className="row-menu-popover craft-frosted-popover"
                      style={{ left: 0, right: 'auto', minWidth: 224 }}
                      role="menu"
                    >
                      <div style={{ padding: '6px 9px 8px', borderBottom: '1px solid var(--border-row)' }}>
                        <div style={{ fontSize: 13, fontWeight: 600, color: 'var(--text-primary)' }}>
                          {DEMO_INSTITUTION.name}
                        </div>
                        <div style={{ fontSize: 11.5, color: 'var(--text-muted)', marginTop: 2 }}>
                          Undergraduate Medical Education
                        </div>
                      </div>
                      <button
                        type="button"
                        role="menuitem"
                        className="row-menu-item"
                        style={{ marginTop: 4 }}
                        onClick={() => {
                          setSwitcherOpen(false);
                          onSelectDashboardSection('reports');
                        }}
                      >
                        <LayoutList size={14} aria-hidden="true" />
                        <span>All Reports</span>
                      </button>
                      <button
                        type="button"
                        role="menuitem"
                        className="row-menu-item"
                        onClick={() => {
                          setSwitcherOpen(false);
                          onSelectDashboardSection('versions');
                        }}
                      >
                        <GitBranch size={14} aria-hidden="true" />
                        <span>Map Versions</span>
                      </button>
                    </div>
                  )}
                </div>

                <button
                  type="button"
                  className="craft-nav-item"
                  style={{ marginBottom: 10, color: 'var(--text-secondary)' }}
                  onClick={onQuickCreateReport}
                >
                  <FilePlus2 size={15} strokeWidth={1.65} aria-hidden="true" />
                  <span className="craft-nav-item-label">New Report</span>
                </button>

                <nav aria-label="Primary workspace navigation">
                  <ul className="craft-nav-list">
                    <li>
                      <button
                        type="button"
                        className={`craft-nav-item ${dashboardSection === 'reports' ? 'is-active' : ''}`}
                        aria-current={dashboardSection === 'reports' ? 'page' : undefined}
                        onClick={() => onSelectDashboardSection('reports')}
                      >
                        <LayoutGrid size={15} strokeWidth={1.65} aria-hidden="true" />
                        <span className="craft-nav-item-label">All Reports</span>
                      </button>
                    </li>
                    <li>
                      <button
                        type="button"
                        className="craft-nav-item"
                        onClick={onOpenValidationQueue}
                      >
                        <CheckCircle2 size={15} strokeWidth={1.65} aria-hidden="true" />
                        <span className="craft-nav-item-label">Validation Queue</span>
                        {baselineFlagCount > 0 && (
                          <span className="craft-nav-badge" aria-label={`${baselineFlagCount} items flagged`}>
                            {baselineFlagCount}
                          </span>
                        )}
                      </button>
                    </li>
                    <li>
                      <button
                        type="button"
                        className={`craft-nav-item ${dashboardSection === 'versions' ? 'is-active' : ''}`}
                        aria-current={dashboardSection === 'versions' ? 'page' : undefined}
                        onClick={() => onSelectDashboardSection('versions')}
                      >
                        <GitBranch size={15} strokeWidth={1.65} aria-hidden="true" />
                        <span className="craft-nav-item-label">Map Versions</span>
                      </button>
                    </li>
                  </ul>

                  <div className="craft-nav-gap" />

                  <ul className="craft-nav-list">
                    <li>
                      <button
                        type="button"
                        className={`craft-nav-item ${dashboardSection === 'shared' ? 'is-active' : ''}`}
                        aria-current={dashboardSection === 'shared' ? 'page' : undefined}
                        onClick={() => onSelectDashboardSection('shared')}
                      >
                        <Users size={15} strokeWidth={1.65} aria-hidden="true" />
                        <span className="craft-nav-item-label">Shared With Committee</span>
                      </button>
                    </li>
                    <li>
                      <button
                        type="button"
                        className={`craft-nav-item ${dashboardSection === 'templates' ? 'is-active' : ''}`}
                        aria-current={dashboardSection === 'templates' ? 'page' : undefined}
                        onClick={() => onSelectDashboardSection('templates')}
                      >
                        <LayoutList size={15} strokeWidth={1.65} aria-hidden="true" />
                        <span className="craft-nav-item-label">Templates</span>
                      </button>
                    </li>
                  </ul>

                  <div className="craft-sidebar-heading">Starred</div>
                  {starredReports.length === 0 ? (
                    <div className="craft-sidebar-helper">Star reports to keep them close</div>
                  ) : (
                    <ul className="craft-nav-list">
                      {starredReports.map((r) => (
                        <li key={r.id}>
                          <button
                            type="button"
                            className="craft-nav-item"
                            onClick={() => onOpenReport(r.id)}
                            title={r.name}
                          >
                            <Star size={13.5} strokeWidth={1.7} color="#ff9500" fill="#ff9500" aria-hidden="true" />
                            <span className="craft-nav-item-label">{r.name}</span>
                          </button>
                        </li>
                      ))}
                    </ul>
                  )}

                  <div className="craft-sidebar-heading">Programmes</div>
                  <ul className="craft-nav-list">
                    <li>
                      <button
                        type="button"
                        className={`craft-nav-item ${dashboardSection === 'prog_ugme' ? 'is-active' : ''}`}
                        aria-current={dashboardSection === 'prog_ugme' ? 'page' : undefined}
                        onClick={() => onSelectDashboardSection('prog_ugme')}
                      >
                        <Folder size={14.5} strokeWidth={1.7} color="#007aff" aria-hidden="true" />
                        <span className="craft-nav-item-label">MD UGME</span>
                      </button>
                    </li>
                    <li>
                      <button
                        type="button"
                        className={`craft-nav-item ${dashboardSection === 'prog_clerkship' ? 'is-active' : ''}`}
                        aria-current={dashboardSection === 'prog_clerkship' ? 'page' : undefined}
                        onClick={() => onSelectDashboardSection('prog_clerkship')}
                      >
                        <Folder size={14.5} strokeWidth={1.7} color="#34c759" aria-hidden="true" />
                        <span className="craft-nav-item-label">Clerkship</span>
                      </button>
                    </li>
                    <li>
                      <button
                        type="button"
                        className={`craft-nav-item ${dashboardSection === 'prog_preclerkship' ? 'is-active' : ''}`}
                        aria-current={dashboardSection === 'prog_preclerkship' ? 'page' : undefined}
                        onClick={() => onSelectDashboardSection('prog_preclerkship')}
                      >
                        <Folder size={14.5} strokeWidth={1.7} color="#ff9500" aria-hidden="true" />
                        <span className="craft-nav-item-label">Pre-Clerkship</span>
                      </button>
                    </li>
                  </ul>

                  <div className="craft-sidebar-heading">Map Tags</div>
                  <ul className="craft-nav-list">
                    <li>
                      <button
                        type="button"
                        className={`craft-nav-item ${dashboardSection === 'tag_v2026_2' ? 'is-active' : ''}`}
                        aria-current={dashboardSection === 'tag_v2026_2' ? 'page' : undefined}
                        onClick={() => onSelectDashboardSection('tag_v2026_2')}
                      >
                        <Hash size={14} strokeWidth={1.7} color="#8e8e93" aria-hidden="true" />
                        <span className="craft-nav-item-label">v2026.2</span>
                      </button>
                    </li>
                    <li>
                      <button
                        type="button"
                        className={`craft-nav-item ${dashboardSection === 'tag_lcme' ? 'is-active' : ''}`}
                        aria-current={dashboardSection === 'tag_lcme' ? 'page' : undefined}
                        onClick={() => onSelectDashboardSection('tag_lcme')}
                      >
                        <Hash size={14} strokeWidth={1.7} color="#8e8e93" aria-hidden="true" />
                        <span className="craft-nav-item-label">LCME Accreditation</span>
                      </button>
                    </li>
                  </ul>
                </nav>
              </div>

              <div className="craft-sidebar-footer" aria-label="Workspace utilities">
                <button
                  type="button"
                  className={`craft-footer-icon-btn ${dashboardSection === 'archive' ? 'is-active' : ''}`}
                  aria-label="Archive"
                  title="Archive"
                  onClick={() => onSelectDashboardSection('archive')}
                >
                  <Archive size={15} strokeWidth={1.65} aria-hidden="true" />
                </button>
                <button
                  type="button"
                  className={`craft-footer-icon-btn ${dashboardSection === 'export_log' ? 'is-active' : ''}`}
                  aria-label="Export Log"
                  title="Export Log"
                  onClick={() => onSelectDashboardSection('export_log')}
                >
                  <History size={15} strokeWidth={1.65} aria-hidden="true" />
                </button>
                <button
                  type="button"
                  className={`craft-footer-icon-btn ${dashboardSection === 'trash' ? 'is-active' : ''}`}
                  aria-label="Trash"
                  title="Trash"
                  onClick={() => onSelectDashboardSection('trash')}
                >
                  <Trash2 size={15} strokeWidth={1.65} aria-hidden="true" />
                </button>
              </div>
            </>
          ) : (
            /* Exact Craft 56/202 248px Transparent Left Studio Pane on #F2F3F5 */
            <>
              <div className="craft-sidebar-scroll" style={{ padding: '4px 12px 12px' }}>
                {/* Top Mini Doc Header (26x32 white mini sheet thumbnail) */}
                <div className="craft-studio-doc-head">
                  <div className="craft-mini-sheet-thumb" aria-hidden="true">
                    <span style={{ width: '75%' }} />
                    <span style={{ width: '100%' }} />
                    <span style={{ width: '62%' }} />
                    <span style={{ width: '85%' }} />
                  </div>
                  <div style={{ minWidth: 0, flex: 1 }}>
                    <div className="craft-studio-doc-title" title={activeReportTitle}>
                      {activeReportTitle}
                    </div>
                    <div className="craft-studio-doc-sub">
                      {activeVersion?.code ?? mapVersionId} · Updated 7m ago
                    </div>
                  </div>
                </div>

                {/* Craft 4-Icon Segmented Pill Bar */}
                <div className="craft-studio-seg-bar" role="tablist" aria-label="Left pane mode">
                  <button
                    type="button"
                    role="tab"
                    aria-selected={studioLeftTab === 'workflow'}
                    className={`craft-studio-seg-btn ${studioLeftTab === 'workflow' ? 'is-active' : ''}`}
                    title="Workflow Steps"
                    aria-label="Workflow Steps"
                    onClick={() => setStudioLeftTab('workflow')}
                  >
                    <List size={14} strokeWidth={1.7} aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    role="tab"
                    aria-selected={studioLeftTab === 'toc'}
                    className={`craft-studio-seg-btn ${studioLeftTab === 'toc' ? 'is-active' : ''}`}
                    title="Hierarchy Table of Contents"
                    aria-label="Hierarchy Table of Contents"
                    onClick={() => setStudioLeftTab('toc')}
                  >
                    <GitBranch size={14} strokeWidth={1.7} aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    role="tab"
                    aria-selected={studioLeftTab === 'validation'}
                    className={`craft-studio-seg-btn ${studioLeftTab === 'validation' ? 'is-active' : ''}`}
                    title={`Validation (${unreviewedFlagCount})`}
                    aria-label={`Validation (${unreviewedFlagCount})`}
                    onClick={() => setStudioLeftTab('validation')}
                  >
                    <CheckCircle2 size={14} strokeWidth={1.7} aria-hidden="true" />
                    {unreviewedFlagCount > 0 && <span className="craft-seg-dot" aria-hidden="true" />}
                  </button>
                  <button
                    type="button"
                    className="craft-studio-seg-btn"
                    title="Quick Search (⌘K)"
                    aria-label="Quick Search"
                    onClick={() => setQuickOpen(true)}
                  >
                    <Search size={14} strokeWidth={1.7} aria-hidden="true" />
                  </button>
                </div>

                {/* Tab Content: Workflow Steps | Hierarchy TOC | Validation */}
                {studioLeftTab === 'workflow' && (
                  <>
                    <div className="craft-studio-toc-label">Report Workflow</div>
                    <nav aria-label="Report workflow steps">
                      <ol className="craft-nav-list">
                        {WORKFLOW_STEPS.map((step, idx) => {
                      const isActive = normalizedScreen === step.id;
                      const isCompleted = activeStepIndex > idx;
                      const isDisabled =
                        (!hasActiveSession && step.id !== 'setup') ||
                        (step.id === 'confirmation' && !hasExported);

                      return (
                        <li key={step.id}>
                          <button
                            type="button"
                            className={`craft-studio-row ${isActive ? 'is-active' : ''}`}
                            aria-current={isActive ? 'step' : undefined}
                            disabled={isDisabled}
                            onClick={() => onNavigate(step.id)}
                          >
                            {getStepIcon(step.id)}
                            <span className="craft-nav-item-label">{step.label}</span>
                            {step.id === 'validation' && hasActiveSession && unreviewedFlagCount > 0 ? (
                              <span
                                className="craft-nav-badge"
                                aria-label={`${unreviewedFlagCount} items needing review`}
                              >
                                {unreviewedFlagCount}
                              </span>
                            ) : isCompleted ? (
                              <Check size={13} strokeWidth={2.2} color="#34c759" aria-hidden="true" />
                            ) : null}
                          </button>
                        </li>
                      );
                    })}
                      </ol>
                    </nav>
                  </>
                )}

                {studioLeftTab === 'toc' && (
                  <>
                    <div className="craft-studio-toc-label">Table of Contents</div>
                    <nav aria-label="Curriculum hierarchy table of contents">
                      <ul className="craft-nav-list">
                        {tocItems.map((tag) => {
                          const isDomain = tag.level === 0;
                          const isSelected = selectedTagId === tag.id;
                          return (
                            <li key={tag.id}>
                              <button
                                type="button"
                                className={`craft-studio-row ${isSelected ? 'is-active' : ''}`}
                                style={{
                                  paddingLeft: isDomain ? 10 : 22,
                                  fontWeight: isDomain ? 600 : 400,
                                  fontSize: isDomain ? 12.5 : 12,
                                }}
                                onClick={() => onSelectTagFromStudio(tag.id, 'explorer')}
                              >
                                <span style={{ fontFamily: 'var(--font-mono)', fontSize: 11, color: 'var(--text-muted)', flexShrink: 0 }}>
                                  {tag.code}
                                </span>
                                <span className="craft-nav-item-label">{tag.title}</span>
                              </button>
                            </li>
                          );
                        })}
                      </ul>
                    </nav>
                  </>
                )}

                {studioLeftTab === 'validation' && (
                  <>
                    <div className="craft-studio-toc-label">
                      Validation Queue ({validationFlags.length})
                    </div>
                    <nav aria-label="Flagged items quick list">
                      <ul className="craft-nav-list">
                        {validationFlags.map((flag) => (
                          <li key={flag.id}>
                            <button
                              type="button"
                              className={`craft-studio-row ${selectedTagId === flag.tagId ? 'is-active' : ''}`}
                              onClick={() => onSelectTagFromStudio(flag.tagId, 'validation')}
                            >
                              <span className="status-dot status-dot--warning" aria-hidden="true" />
                              <span style={{ fontFamily: 'var(--font-mono)', fontSize: 11, color: 'var(--text-muted)', flexShrink: 0 }}>
                                {flag.tagCode}
                              </span>
                              <span className="craft-nav-item-label">{flag.tagTitle}</span>
                            </button>
                          </li>
                        ))}
                      </ul>
                    </nav>
                  </>
                )}
              </div>

              {/* Floating Bottom-Left Capsule ONLY on Hierarchy/List Screens */}
              {isTreeOrListScreen && (
                <div className="craft-studio-floating-switcher">
                  {isHierarchyTreeScreen ? (
                    <div className="craft-studio-pill-switch" role="group" aria-label="Hierarchy expand controls">
                      <button
                        type="button"
                        className="craft-studio-pill-opt"
                        title="Expand all hierarchy levels"
                        aria-label="Expand all hierarchy levels"
                        onClick={onExpandAll}
                      >
                        <ChevronsUpDown size={14} strokeWidth={1.75} aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        className="craft-studio-pill-opt"
                        title="Collapse all hierarchy levels"
                        aria-label="Collapse all hierarchy levels"
                        onClick={onCollapseAll}
                      >
                        <ChevronsDownUp size={14} strokeWidth={1.75} aria-hidden="true" />
                      </button>
                    </div>
                  ) : (
                    <div className="craft-studio-pill-switch" role="group" aria-label="Quick view toggle">
                      <button
                        type="button"
                        className="craft-studio-pill-opt"
                        title="Open Mapping Explorer"
                        aria-label="Open Mapping Explorer"
                        onClick={() => onNavigate('explorer')}
                      >
                        <GitBranch size={14} strokeWidth={1.75} aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        className="craft-studio-pill-opt"
                        title="Open Full Mapping Review"
                        aria-label="Open Full Mapping Review"
                        onClick={() => onNavigate('workspace')}
                      >
                        <TableProperties size={14} strokeWidth={1.75} aria-hidden="true" />
                      </button>
                    </div>
                  )}
                </div>
              )}
            </>
          )}
        </aside>

        {/* Main Surface: Pure #FFFFFF on Global, or Craft 3-Pane Center Hero Sheet + 268px Right Inspector */}
        <main className="craft-main">
          {isDashboard ? (
            children
          ) : (
            <div className="craft-studio-stage">
              <div className="craft-doc-sheet">{children}</div>
              {rightInspectorOpen && rightInspector}
            </div>
          )}
        </main>
      </div>

      {/* Craft Dual-Pane Quick-Open Modal (Screenshot 26) */}
      {quickOpen && (
        <div
          className="craft-quickopen-backdrop"
          onClick={() => setQuickOpen(false)}
          role="dialog"
          aria-modal="true"
          aria-label="Quick open reports and tags"
        >
          <div className="craft-quickopen-modal craft-frosted-popover" onClick={(e) => e.stopPropagation()}>
            <div className="craft-quickopen-head">
              <Search size={15} color="#8e8e93" aria-hidden="true" />
              <input
                ref={quickInputRef}
                type="search"
                className="craft-quickopen-input"
                placeholder="Search reports, curriculum tags, or map versions..."
                value={quickQuery}
                onChange={(e) => {
                  setQuickQuery(e.target.value);
                  setQuickHoverIndex(0);
                }}
              />
              <button
                type="button"
                className="craft-close-circle"
                aria-label="Close quick open"
                onClick={() => setQuickOpen(false)}
              >
                <X size={11} strokeWidth={2.3} aria-hidden="true" />
              </button>
            </div>

            <div className="craft-quickopen-body">
              <div className="craft-quickopen-list">
                {quickResults.length === 0 ? (
                  <div style={{ padding: 20, textAlign: 'center', fontSize: 13, color: 'var(--text-muted)' }}>
                    No matching reports or tags
                  </div>
                ) : (
                  <>
                    <div className="craft-quickopen-section">Reports & Curriculum Tags</div>
                    {quickResults.map((item, idx) => (
                      <button
                        key={`${item.kind}-${item.id}`}
                        type="button"
                        className={`craft-quickopen-item ${idx === quickHoverIndex ? 'is-active' : ''}`}
                        onMouseEnter={() => setQuickHoverIndex(idx)}
                        onClick={() => {
                          setQuickOpen(false);
                          setQuickQuery('');
                          if (item.kind === 'report') {
                            onOpenReport(item.id);
                          } else {
                            onSelectTagFromStudio(item.id, 'explorer');
                          }
                        }}
                      >
                        {item.kind === 'report' ? (
                          <FileText size={14} color="#6e6e73" aria-hidden="true" />
                        ) : (
                          <GitBranch size={14} color="#007aff" aria-hidden="true" />
                        )}
                        <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                          {item.title}
                        </span>
                      </button>
                    ))}
                  </>
                )}
              </div>

              <div className="craft-quickopen-preview">
                {activeQuickPreview ? (
                  <>
                    <div
                      style={{
                        width: 44,
                        height: 44,
                        borderRadius: 12,
                        background:
                          activeQuickPreview.kind === 'report' ? '#e1f0ff' : '#eaecef',
                        color:
                          activeQuickPreview.kind === 'report' ? '#007aff' : '#48484a',
                        display: 'inline-flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                      }}
                    >
                      {activeQuickPreview.kind === 'report' ? (
                        <FileText size={20} strokeWidth={1.7} />
                      ) : (
                        <GitBranch size={20} strokeWidth={1.7} />
                      )}
                    </div>
                    <div style={{ fontSize: 13, fontWeight: 600, color: 'var(--text-primary)' }}>
                      {activeQuickPreview.title}
                    </div>
                    <div style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>
                      {activeQuickPreview.subtitle}
                    </div>
                  </>
                ) : null}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
