import { useRef, useState } from 'react';
import { AlertCircle, BookOpen, GitBranch, SlidersHorizontal } from 'lucide-react';
import {
  ACADEMIC_PERIODS,
  CURRICULA,
  CURRICULUM_TAGS,
  MAP_VERSIONS,
  TAXONOMY_OPTIONS,
} from '../data/curriculumData';
import type { ReportSetupState, TaxonomyId } from '../types/curriculum';
import { deriveValidationFlags, resolveScopedTags } from '../utils/hierarchy';
import { CustomSelect } from '../components/CustomSelect';
import { VersionStatusBadge } from '../components/StatusBadge';

interface ReportSetupScreenProps {
  setup: ReportSetupState;
  onChange: (next: ReportSetupState) => void;
  onBack: () => void;
  onContinue: () => void;
}

const TOP_LEVEL_DOMAINS = CURRICULUM_TAGS.filter((t) => t.level === 0);

export function ReportSetupScreen({
  setup,
  onChange,
  onBack,
  onContinue,
}: ReportSetupScreenProps) {
  const [touched, setTouched] = useState<Record<string, boolean>>({});
  const [submitAttempted, setSubmitAttempted] = useState(false);
  const titleInputRef = useRef<HTMLInputElement>(null);
  const domainErrorRef = useRef<HTMLDivElement>(null);

  const titleError =
    setup.reportTitle.trim().length < 3
      ? 'Enter a report name of at least 3 characters.'
      : '';
  const scopeError =
    setup.scopeMode === 'selected_domains' && setup.selectedDomainIds.length === 0
      ? 'Select at least one curriculum domain for a scoped report.'
      : '';

  const showTitleError = (touched.reportTitle || submitAttempted) && Boolean(titleError);
  const showScopeError = (touched.scope || submitAttempted) && Boolean(scopeError);

  const previewScopedTags = resolveScopedTags(setup);
  const selectedVersion = MAP_VERSIONS.find((v) => v.id === setup.mapVersionId);
  const domainCount = previewScopedTags.filter((t) => t.level === 0).length;

  const toggleDomain = (domainId: string) => {
    setTouched((prev) => ({ ...prev, scope: true }));
    const exists = setup.selectedDomainIds.includes(domainId);
    const nextIds = exists
      ? setup.selectedDomainIds.filter((id) => id !== domainId)
      : [...setup.selectedDomainIds, domainId];
    onChange({ ...setup, selectedDomainIds: nextIds });
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitAttempted(true);
    if (titleError) {
      titleInputRef.current?.focus();
      return;
    }
    if (scopeError) {
      domainErrorRef.current?.focus();
      return;
    }
    onContinue();
  };

  return (
    <div className="workspace-scroll">
      <form
        id="report-setup-form"
        className="linear-settings-page"
        onSubmit={handleSubmit}
        noValidate
        aria-labelledby="main-heading"
      >
        <header className="linear-settings-header">
          <h1 id="main-heading" tabIndex={-1} className="linear-settings-title">
            Report Setup
          </h1>
          <p className="linear-settings-subtitle">
            Configure the curriculum programme, reporting period, and map version before exploring tag relationships.
          </p>
        </header>

        <div className="stepper-list">
          {/* Step 1: Curriculum & Period */}
          <section className="stepper-item" aria-label="Step 1: Curriculum and Period">
            <div className="stepper-rail" aria-hidden="true">
              <span className="stepper-node">
                <BookOpen size={12} strokeWidth={1.7} />
              </span>
              <span className="stepper-line" />
            </div>

            <div>
              <h2 className="stepper-heading">1. Curriculum & Period</h2>
              <div className="linear-group-card">
                <div className="linear-setting-row">
                  <div className="linear-setting-meta">
                    <label htmlFor="setup-report-title" className="linear-setting-label">
                      Report name
                    </label>
                    <span className="linear-setting-desc">
                      Used in workspace breadcrumbs and exported file names
                    </span>
                    {showTitleError && (
                      <div id="setup-title-error" className="field-error" role="alert">
                        <AlertCircle size={13} aria-hidden="true" />
                        <span>{titleError}</span>
                      </div>
                    )}
                  </div>
                  <div className="linear-setting-control">
                    <input
                      ref={titleInputRef}
                      id="setup-report-title"
                      name="reportTitle"
                      type="text"
                      className="linear-input"
                      required
                      value={setup.reportTitle}
                      onChange={(e) => onChange({ ...setup, reportTitle: e.target.value })}
                      onBlur={() => setTouched((prev) => ({ ...prev, reportTitle: true }))}
                      aria-invalid={showTitleError ? 'true' : 'false'}
                      aria-describedby={showTitleError ? 'setup-title-error' : undefined}
                    />
                  </div>
                </div>

                <div className="linear-setting-row">
                  <div className="linear-setting-meta">
                    <span id="setup-curriculum-label" className="linear-setting-label">
                      Curriculum programme
                    </span>
                    <span className="linear-setting-desc">
                      Northbridge University School of Medicine
                    </span>
                  </div>
                  <div className="linear-setting-control">
                    <CustomSelect
                      id="setup-curriculum"
                      variant="form"
                      ariaLabelledBy="setup-curriculum-label"
                      value={setup.curriculumId}
                      onChange={(val) => onChange({ ...setup, curriculumId: val })}
                      options={CURRICULA.map((c) => ({
                        value: c.id,
                        label: c.shortName,
                        description: c.name,
                      }))}
                    />
                  </div>
                </div>

                <div className="linear-setting-row">
                  <div className="linear-setting-meta">
                    <span id="setup-period-label" className="linear-setting-label">
                      Reporting period
                    </span>
                    <span className="linear-setting-desc">
                      Academic year reflected in report metadata
                    </span>
                  </div>
                  <div className="linear-setting-control">
                    <CustomSelect
                      id="setup-period"
                      variant="form"
                      ariaLabelledBy="setup-period-label"
                      value={setup.academicPeriod}
                      onChange={(val) => onChange({ ...setup, academicPeriod: val })}
                      options={ACADEMIC_PERIODS.map((p) => ({
                        value: p,
                        label: p,
                      }))}
                    />
                  </div>
                </div>
              </div>
            </div>
          </section>

          {/* Step 2: Curriculum Map Version */}
          <section className="stepper-item" aria-label="Step 2: Curriculum Map Version">
            <div className="stepper-rail" aria-hidden="true">
              <span className="stepper-node">
                <GitBranch size={12} strokeWidth={1.7} />
              </span>
              <span className="stepper-line" />
            </div>

            <div>
              <h2 className="stepper-heading">2. Curriculum Map Version</h2>
              <fieldset className="fieldset-clean">
                <legend className="visually-hidden">Select curriculum map version</legend>
                <div className="linear-group-card">
                  {MAP_VERSIONS.map((version) => {
                    const isSelected = setup.mapVersionId === version.id;
                    const versionTags = resolveScopedTags({
                      ...setup,
                      mapVersionId: version.id,
                      scopeMode: 'entire',
                      taxonomyId: 'all',
                    });
                    const versionFlags = deriveValidationFlags(versionTags);

                    return (
                      <label
                        key={version.id}
                        htmlFor={`version-${version.id}`}
                        className={`linear-select-row ${isSelected ? 'is-selected' : ''}`}
                      >
                        <input
                          id={`version-${version.id}`}
                          type="radio"
                          name="mapVersionId"
                          value={version.id}
                          checked={isSelected}
                          onChange={() => onChange({ ...setup, mapVersionId: version.id })}
                        />
                        <div style={{ flex: 1, minWidth: 0 }}>
                          <div
                            style={{
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'space-between',
                              gap: 8,
                              flexWrap: 'wrap',
                            }}
                          >
                            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 7 }}>
                              <span className="code-tag" style={{ color: 'var(--text-primary)', fontWeight: 500 }}>
                                {version.code}
                              </span>
                              <span style={{ fontSize: 13, fontWeight: 500, color: 'var(--text-primary)' }}>
                                {version.label.replace(/^Map [^—]+ — /, '')}
                              </span>
                            </span>
                            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 10 }}>
                              <VersionStatusBadge status={version.status} />
                              <span style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>
                                {version.publishedDate}
                              </span>
                            </span>
                          </div>
                          <span className="linear-setting-desc" style={{ marginTop: 3 }}>
                            {versionTags.length} tags across 3 domains · {versionFlags.length} flagged for review
                          </span>
                        </div>
                      </label>
                    );
                  })}
                </div>
              </fieldset>
            </div>
          </section>

          {/* Step 3: Taxonomy & Scope */}
          <section className="stepper-item" aria-label="Step 3: Taxonomy and Scope">
            <div className="stepper-rail" aria-hidden="true">
              <span className="stepper-node">
                <SlidersHorizontal size={12} strokeWidth={1.7} />
              </span>
            </div>

            <div>
              <h2 className="stepper-heading">3. Taxonomy & Scope</h2>
              <div className="linear-group-card">
                <div className="linear-setting-row">
                  <div className="linear-setting-meta">
                    <span id="setup-taxonomy-label" className="linear-setting-label">
                      Taxonomy standard
                    </span>
                    <span className="linear-setting-desc">
                      Filter the report to a specific tag taxonomy or include all
                    </span>
                  </div>
                  <div className="linear-setting-control">
                    <CustomSelect
                      id="setup-taxonomy"
                      variant="form"
                      ariaLabelledBy="setup-taxonomy-label"
                      value={setup.taxonomyId}
                      onChange={(val) => onChange({ ...setup, taxonomyId: val as TaxonomyId })}
                      options={TAXONOMY_OPTIONS.map((t) => ({
                        value: t.id,
                        label: t.label,
                      }))}
                    />
                  </div>
                </div>

                <div className="linear-setting-row">
                  <div className="linear-setting-meta">
                    <span id="setup-scope-label" className="linear-setting-label">
                      Domain scope
                    </span>
                    <span className="linear-setting-desc">
                      Report on the full curriculum or selected domain branches
                    </span>
                  </div>
                  <div className="linear-setting-control">
                    <CustomSelect
                      id="setup-scope"
                      variant="form"
                      ariaLabelledBy="setup-scope-label"
                      value={setup.scopeMode}
                      onChange={(val) => {
                        const mode = val as 'entire' | 'selected_domains';
                        onChange({
                          ...setup,
                          scopeMode: mode,
                          selectedDomainIds:
                            mode === 'entire'
                              ? TOP_LEVEL_DOMAINS.map((d) => d.id)
                              : setup.selectedDomainIds,
                        });
                      }}
                      options={[
                        { value: 'entire', label: 'Entire curriculum (3 domains)' },
                        { value: 'selected_domains', label: 'Selected domains only' },
                      ]}
                    />
                  </div>
                </div>

                {setup.scopeMode === 'selected_domains' && (
                  <div className="linear-setting-row linear-setting-row--stack">
                    <span className="linear-setting-desc" style={{ marginTop: 0 }}>
                      Choose which curriculum domains to include
                    </span>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                      {TOP_LEVEL_DOMAINS.map((domain) => {
                        const checked = setup.selectedDomainIds.includes(domain.id);
                        return (
                          <label
                            key={domain.id}
                            htmlFor={`domain-check-${domain.id}`}
                            style={{
                              display: 'flex',
                              alignItems: 'center',
                              gap: 8,
                              fontSize: 13,
                              cursor: 'pointer',
                              padding: '3px 0',
                            }}
                          >
                            <input
                              id={`domain-check-${domain.id}`}
                              type="checkbox"
                              checked={checked}
                              onChange={() => toggleDomain(domain.id)}
                            />
                            <span className="code-tag">{domain.code}</span>
                            <span style={{ color: 'var(--text-primary)' }}>{domain.title}</span>
                          </label>
                        );
                      })}
                    </div>
                    {showScopeError && (
                      <div
                        ref={domainErrorRef}
                        tabIndex={-1}
                        className="field-error"
                        role="alert"
                      >
                        <AlertCircle size={13} aria-hidden="true" />
                        <span>{scopeError}</span>
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>
          </section>
        </div>

        <footer className="linear-form-footer">
          <span className="linear-form-summary">
            <strong style={{ fontFamily: 'var(--font-mono)', fontSize: 12 }}>
              {selectedVersion?.code}
            </strong>{' '}
            · {previewScopedTags.length} tags across {domainCount}{' '}
            {domainCount === 1 ? 'domain' : 'domains'}
          </span>
          <div className="linear-form-actions">
            <button type="button" className="btn btn-secondary" onClick={onBack}>
              Cancel
            </button>
            <button type="submit" className="btn btn-primary">
              Continue
            </button>
          </div>
        </footer>
      </form>
    </div>
  );
}
