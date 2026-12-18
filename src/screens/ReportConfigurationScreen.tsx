import { MAP_VERSIONS } from '../data/curriculumData';
import type {
  ReportConfigState,
  ReportGroupBy,
  ReportSetupState,
  ReportSortBy,
  ResolvedTag,
  ValidationFlag,
} from '../types/curriculum';
import { CustomSelect } from '../components/CustomSelect';

interface ReportConfigurationScreenProps {
  setup: ReportSetupState;
  config: ReportConfigState;
  includedTags: ResolvedTag[];
  collapsedButIncludedCount: number;
  flags: ValidationFlag[];
  onChange: (next: ReportConfigState) => void;
  onBack: () => void;
  onContinue: () => void;
}

export function ReportConfigurationScreen({
  setup,
  config,
  includedTags,
  collapsedButIncludedCount,
  flags,
  onChange,
  onBack,
  onContinue,
}: ReportConfigurationScreenProps) {
  const version = MAP_VERSIONS.find((v) => v.id === setup.mapVersionId);
  const includedFlagCount = flags.filter((f) =>
    includedTags.some((t) => t.id === f.tagId)
  ).length;
  const totalCourseLinks = includedTags.reduce(
    (sum, t) => sum + t.resolvedCourseIds.length,
    0
  );

  const selectedSectionCount = [
    config.includeSummary,
    config.includeHierarchy,
    config.includeValidationSection,
  ].filter(Boolean).length;

  const estimatedPages = Math.max(
    1,
    (config.includeSummary ? 1 : 0) +
      (config.includeHierarchy ? Math.ceil(includedTags.length / 16) : 0) +
      (config.includeValidationSection && includedFlagCount > 0 ? 1 : 0)
  );

  const noSectionsSelected = selectedSectionCount === 0;

  const toggle = (
    key: keyof Pick<
      ReportConfigState,
      | 'includeSummary'
      | 'includeHierarchy'
      | 'includeLinkedCourses'
      | 'includeValidationSection'
      | 'includeMappingStatus'
    >
  ) => {
    onChange({ ...config, [key]: !config[key] });
  };

  const toggleItems: {
    key: keyof Pick<
      ReportConfigState,
      | 'includeSummary'
      | 'includeHierarchy'
      | 'includeLinkedCourses'
      | 'includeValidationSection'
      | 'includeMappingStatus'
    >;
    label: string;
    desc: string;
  }[] = [
    {
      key: 'includeSummary',
      label: 'Executive overview & domain coverage',
      desc: 'Opening summary table with leaf objective counts across each domain',
    },
    {
      key: 'includeHierarchy',
      label: 'Complete tag hierarchy & nested levels',
      desc:
        collapsedButIncludedCount > 0
          ? `Renders all ${includedTags.length} included tags (${collapsedButIncludedCount} collapsed rows remain included)`
          : `Renders all ${includedTags.length} included tags across 3 hierarchy levels`,
    },
    {
      key: 'includeLinkedCourses',
      label: 'Linked courses & learning activities',
      desc: `Displays ${totalCourseLinks} associated course links beside each curriculum tag`,
    },
    {
      key: 'includeMappingStatus',
      label: 'Mapping-status indicators',
      desc: 'Shows Mapped, Partial, Needs review, and Unmapped states per row',
    },
    {
      key: 'includeValidationSection',
      label: 'Unmapped & flagged validation appendix',
      desc: `Appends ${includedFlagCount} flagged items and their coordinator review status`,
    },
  ];

  return (
    <div className="workspace-scroll">
      <div className="linear-settings-page">
        <header className="linear-settings-header">
          <h1 id="main-heading" tabIndex={-1} className="linear-settings-title">
            Report Configuration
          </h1>
          <p className="linear-settings-subtitle">
            Choose sections, ordering rules, and document header metadata for {version?.code}.
          </p>
        </header>

        {/* Card 1: Grouped Toggle Rows (Linear AS Mobbin settings pattern) */}
        <section className="linear-group-section" aria-label="Report sections">
          <h2 className="linear-group-heading">Report sections</h2>
          <div className="linear-group-card">
            {toggleItems.map((item) => {
              const isOn = config[item.key];
              return (
                <div
                  key={item.key}
                  className="linear-setting-row"
                  style={{ cursor: 'pointer' }}
                  onClick={() => toggle(item.key)}
                >
                  <div className="linear-setting-meta">
                    <span className="linear-setting-label">{item.label}</span>
                    <span className="linear-setting-desc">{item.desc}</span>
                  </div>
                  <div className="linear-setting-control--auto">
                    <button
                      type="button"
                      role="switch"
                      aria-checked={isOn}
                      aria-label={item.label}
                      className={`linear-switch ${isOn ? 'is-on' : ''}`}
                      onClick={(e) => {
                        e.stopPropagation();
                        toggle(item.key);
                      }}
                    >
                      <span className="linear-switch-thumb" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
          {noSectionsSelected && (
            <div className="field-error" role="alert">
              Enable at least one major report section to generate a preview.
            </div>
          )}
        </section>

        {/* Card 2: Organization & Ordering */}
        <section className="linear-group-section" aria-label="Organization and ordering">
          <h2 className="linear-group-heading">Organization & ordering</h2>
          <div className="linear-group-card">
            <div className="linear-setting-row">
              <div className="linear-setting-meta">
                <span id="cfg-groupby-label" className="linear-setting-label">
                  Group mapping table by
                </span>
                <span className="linear-setting-desc">
                  Controls primary section grouping inside the mapping hierarchy
                </span>
              </div>
              <div className="linear-setting-control">
                <CustomSelect
                  id="cfg-groupby"
                  variant="form"
                  ariaLabelledBy="cfg-groupby-label"
                  value={config.groupBy}
                  onChange={(val) => onChange({ ...config, groupBy: val as ReportGroupBy })}
                  options={[
                    { value: 'domain', label: 'Curriculum Domain (Nested)' },
                    { value: 'status', label: 'Mapping Status' },
                    { value: 'taxonomy', label: 'Institutional Taxonomy' },
                  ]}
                />
              </div>
            </div>

            <div className="linear-setting-row">
              <div className="linear-setting-meta">
                <span id="cfg-sortby-label" className="linear-setting-label">
                  Sort records within groups
                </span>
                <span className="linear-setting-desc">
                  Ordering applied to sibling tags inside each section
                </span>
              </div>
              <div className="linear-setting-control">
                <CustomSelect
                  id="cfg-sortby"
                  variant="form"
                  ariaLabelledBy="cfg-sortby-label"
                  value={config.sortBy}
                  onChange={(val) => onChange({ ...config, sortBy: val as ReportSortBy })}
                  options={[
                    { value: 'code_asc', label: 'Tag Code (Ascending)' },
                    { value: 'title_asc', label: 'Tag Title (A → Z)' },
                    { value: 'courses_desc', label: 'Linked Course Count' },
                  ]}
                />
              </div>
            </div>
          </div>
        </section>

        {/* Card 3: Document Header & Cover Notes */}
        <section className="linear-group-section" aria-label="Document header and cover notes">
          <h2 className="linear-group-heading">Document header & cover notes</h2>
          <div className="linear-group-card">
            <div className="linear-setting-row">
              <div className="linear-setting-meta">
                <label htmlFor="cfg-title" className="linear-setting-label">
                  Document title
                </label>
                <span className="linear-setting-desc">
                  Printed on page 1 above metadata
                </span>
              </div>
              <div className="linear-setting-control">
                <input
                  id="cfg-title"
                  type="text"
                  className="linear-input"
                  value={config.finalTitle}
                  onChange={(e) => onChange({ ...config, finalTitle: e.target.value })}
                />
              </div>
            </div>

            <div className="linear-setting-row">
              <div className="linear-setting-meta">
                <label htmlFor="cfg-prepared-by" className="linear-setting-label">
                  Prepared by
                </label>
                <span className="linear-setting-desc">
                  Coordinator or committee attribution
                </span>
              </div>
              <div className="linear-setting-control">
                <input
                  id="cfg-prepared-by"
                  type="text"
                  className="linear-input"
                  value={config.preparedBy}
                  onChange={(e) => onChange({ ...config, preparedBy: e.target.value })}
                />
              </div>
            </div>

            <div className="linear-setting-row linear-setting-row--stack">
              <div className="linear-setting-meta">
                <label htmlFor="cfg-notes" className="linear-setting-label">
                  Methodology or committee note
                </label>
                <span className="linear-setting-desc">
                  Optional introductory callout shown above Section 1
                </span>
              </div>
              <textarea
                id="cfg-notes"
                className="linear-textarea"
                value={config.reportNotes}
                onChange={(e) => onChange({ ...config, reportNotes: e.target.value })}
              />
            </div>
          </div>
        </section>

        <footer className="linear-form-footer">
          <span className="linear-form-summary">
            <strong>{selectedSectionCount}</strong> sections · <strong>{includedTags.length}</strong> tags · ~{estimatedPages} {estimatedPages === 1 ? 'page' : 'pages'}
          </span>
          <div className="linear-form-actions">
            <button type="button" className="btn btn-secondary" onClick={onBack}>
              Back
            </button>
            <button
              type="button"
              className="btn btn-primary"
              disabled={noSectionsSelected}
              onClick={onContinue}
            >
              Continue
            </button>
          </div>
        </footer>
      </div>
    </div>
  );
}
