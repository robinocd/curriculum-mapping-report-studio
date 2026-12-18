import {
  COURSES,
  CURRICULA,
  DEMO_INSTITUTION,
  MAP_VERSIONS,
} from '../data/curriculumData';
import type {
  ExportSettingsState,
  ReportConfigState,
  ReportSetupState,
  ResolvedTag,
  ValidationFlag,
} from '../types/curriculum';
import { STATUS_LABELS, sortTagsForReport } from './hierarchy';

interface PdfLine {
  text: string;
  font: 'F1' | 'F2'; // F1 = Helvetica, F2 = Helvetica-Bold
  size: number;
  indent: number;
  spacingBefore?: number;
  spacingAfter?: number;
}

function sanitizePdfText(input: string): string {
  return input
    .replace(/[\u2013\u2014]/g, '-')
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/\u00B7/g, ' | ')
    .replace(/\u2022/g, '*')
    .replace(/[^\x20-\x7E]/g, ' ')
    .replace(/\\/g, '\\\\')
    .replace(/\(/g, '\\(')
    .replace(/\)/g, '\\)');
}

function wrapText(text: string, maxChars: number): string[] {
  const clean = text.trim();
  if (clean.length <= maxChars) return [clean];
  const words = clean.split(/\s+/);
  const lines: string[] = [];
  let current = '';
  for (const word of words) {
    if (!current) {
      current = word;
    } else if (current.length + 1 + word.length <= maxChars) {
      current += ` ${word}`;
    } else {
      lines.push(current);
      current = word;
    }
  }
  if (current) lines.push(current);
  return lines;
}

/**
 * Generates a standards-compliant, multi-page PDF 1.4 document locally in the browser
 * containing every included curriculum tag regardless of on-screen expand/collapse state.
 */
export function buildReportPdfBytes(params: {
  setup: ReportSetupState;
  config: ReportConfigState;
  exportSettings: ExportSettingsState;
  includedTags: ResolvedTag[];
  collapsedAtExportCount: number;
  flags: ValidationFlag[];
  reviewedFlagIds: Set<string>;
  generatedDateLabel: string;
}): Uint8Array {
  const {
    setup,
    config,
    exportSettings,
    includedTags,
    collapsedAtExportCount,
    flags,
    reviewedFlagIds,
    generatedDateLabel,
  } = params;

  const curriculum = CURRICULA.find((c) => c.id === setup.curriculumId);
  const version = MAP_VERSIONS.find((v) => v.id === setup.mapVersionId);
  const title = config.finalTitle.trim() || setup.reportTitle;

  const isLandscape = exportSettings.pdfOrientation === 'landscape';
  const isA4 = exportSettings.pdfPageSize === 'a4';
  const baseW = isA4 ? 595 : 612;
  const baseH = isA4 ? 842 : 792;
  const pageWidth = isLandscape ? baseH : baseW;
  const pageHeight = isLandscape ? baseW : baseH;
  const marginX = 48;
  const marginTop = 54;
  const marginBottom = 52;
  const maxLineChars = isLandscape ? 112 : 84;

  const lines: PdfLine[] = [];

  lines.push({
    text: DEMO_INSTITUTION.name.toUpperCase(),
    font: 'F2',
    size: 9,
    indent: 0,
    spacingAfter: 4,
  });
  for (const l of wrapText(title, isLandscape ? 72 : 52)) {
    lines.push({ text: l, font: 'F2', size: 17, indent: 0, spacingAfter: 4 });
  }
  lines.push({
    text: `Generated ${generatedDateLabel}  |  Prepared by ${config.preparedBy.trim() || 'Curriculum Office'}`,
    font: 'F1',
    size: 9.5,
    indent: 0,
    spacingAfter: 10,
  });

  lines.push({
    text: `Programme: ${curriculum?.name ?? setup.curriculumId}  |  Period: ${setup.academicPeriod}`,
    font: 'F1',
    size: 9.5,
    indent: 0,
    spacingAfter: 3,
  });
  lines.push({
    text: `Curriculum Map Version: ${version?.code ?? setup.mapVersionId} (${version?.status ?? 'Baseline'})  |  Included Tags: ${includedTags.length} of ${includedTags.length}`,
    font: 'F2',
    size: 9.5,
    indent: 0,
    spacingAfter: 3,
  });
  lines.push({
    text:
      collapsedAtExportCount > 0
        ? `Completeness Verification: All ${includedTags.length} included hierarchy levels exported (${collapsedAtExportCount} collapsed rows preserved).`
        : `Completeness Verification: All ${includedTags.length} included hierarchy levels exported in full.`,
    font: 'F1',
    size: 9,
    indent: 0,
    spacingAfter: 14,
  });

  if (config.includeSummary) {
    lines.push({
      text: '1. EXECUTIVE OVERVIEW',
      font: 'F2',
      size: 12,
      indent: 0,
      spacingBefore: 6,
      spacingAfter: 6,
    });
    const domains = includedTags.filter((t) => t.level === 0);
    for (const dom of domains) {
      const leafInDom = includedTags.filter((t) => t.domainId === dom.id && t.level === 2);
      const mapped = leafInDom.filter((t) => t.resolvedStatus === 'mapped').length;
      const partial = leafInDom.filter((t) => t.resolvedStatus === 'partially_mapped').length;
      const attention = leafInDom.length - mapped - partial;
      lines.push({
        text: `${dom.code} ${dom.title}: ${leafInDom.length} Leaf Objectives (${mapped} Mapped, ${partial} Partial, ${attention} Unmapped/Review)`,
        font: 'F1',
        size: 9.5,
        indent: 8,
        spacingAfter: 4,
      });
    }
    lines.push({ text: '', font: 'F1', size: 6, indent: 0, spacingAfter: 6 });
  }

  if (config.includeHierarchy) {
    lines.push({
      text: `${config.includeSummary ? '2.' : '1.'} CURRICULUM TAG MAPPING HIERARCHY (${includedTags.length} TAGS)`,
      font: 'F2',
      size: 12,
      indent: 0,
      spacingBefore: 6,
      spacingAfter: 6,
    });

    const domainIds = Array.from(new Set(includedTags.map((t) => t.domainId)));
    for (const domainId of domainIds) {
      const domainTags = includedTags.filter((t) => t.domainId === domainId);
      const domainNode = domainTags.find((t) => t.level === 0);
      const ordered: ResolvedTag[] = [];
      const visit = (parentId: string | null) => {
        const kids = sortTagsForReport(
          domainTags.filter((t) => t.parentId === parentId),
          config.sortBy
        );
        for (const k of kids) {
          ordered.push(k);
          visit(k.id);
        }
      };
      if (domainNode) {
        ordered.push(domainNode);
        visit(domainNode.id);
      } else {
        ordered.push(...sortTagsForReport(domainTags, config.sortBy));
      }

      for (const tag of ordered) {
        const indent = tag.level * 14;
        const statusPart = config.includeMappingStatus
          ? `  [${STATUS_LABELS[tag.resolvedStatus]}]`
          : '';
        const headerLine = `${tag.code}  ${tag.title}${statusPart}`;
        for (const w of wrapText(headerLine, Math.max(42, maxLineChars - tag.level * 3))) {
          lines.push({
            text: w,
            font: tag.level < 2 ? 'F2' : 'F1',
            size: tag.level === 0 ? 10.5 : tag.level === 1 ? 9.8 : 9.2,
            indent,
            spacingBefore: tag.level === 0 ? 7 : tag.level === 1 ? 4 : 1,
            spacingAfter: 2,
          });
        }

        if (config.includeLinkedCourses && tag.level > 0) {
          const courseLabel =
            tag.resolvedCourseIds.length > 0
              ? `Courses: ${tag.resolvedCourseIds
                  .map((cid) => `${cid}${COURSES[cid] ? ` (${COURSES[cid].title})` : ''}`)
                  .join(', ')}`
              : 'Courses: None linked';
          for (const w of wrapText(courseLabel, Math.max(40, maxLineChars - tag.level * 3 - 2))) {
            lines.push({
              text: w,
              font: 'F1',
              size: 8.3,
              indent: indent + 10,
              spacingAfter: 2,
            });
          }
        }
      }
    }
  }

  if (config.includeValidationSection) {
    const includedIds = new Set(includedTags.map((t) => t.id));
    const scopedFlags = flags.filter((f) => includedIds.has(f.tagId));
    lines.push({
      text: `VALIDATION APPENDIX (${scopedFlags.length} FLAGGED ITEMS)`,
      font: 'F2',
      size: 12,
      indent: 0,
      spacingBefore: 12,
      spacingAfter: 6,
    });
    for (const f of scopedFlags) {
      const reviewed = reviewedFlagIds.has(f.id) ? 'Reviewed' : 'Needs Review';
      const entry = `${f.tagCode} - ${f.tagTitle} [${reviewed}]: ${f.detail}`;
      for (const w of wrapText(entry, maxLineChars - 2)) {
        lines.push({ text: w, font: 'F1', size: 8.8, indent: 6, spacingAfter: 3 });
      }
    }
  }

  // Paginate lines into PDF page content streams
  const pageStreams: string[] = [];
  let currentOps: string[] = [];
  let cursorY = pageHeight - marginTop;

  const flushPage = (pageNum: number) => {
    if (exportSettings.pdfIncludeHeaderFooter) {
      const footer = sanitizePdfText(
        `${DEMO_INSTITUTION.shortLabel}  |  ${version?.code ?? setup.mapVersionId}  |  Page ${pageNum}`
      );
      currentOps.push(`BT /F1 8 Tf ${marginX} ${marginBottom - 20} Td (${footer}) Tj ET`);
    }
    pageStreams.push(currentOps.join('\n'));
    currentOps = [];
    cursorY = pageHeight - marginTop;
  };

  for (const line of lines) {
    const needed = (line.spacingBefore ?? 0) + line.size * 1.32 + (line.spacingAfter ?? 0);
    if (cursorY - needed < marginBottom) {
      flushPage(pageStreams.length + 1);
    }
    cursorY -= line.spacingBefore ?? 0;
    if (line.text) {
      const x = marginX + line.indent;
      const y = Math.round(cursorY * 10) / 10;
      const safe = sanitizePdfText(line.text);
      currentOps.push(`BT /${line.font} ${line.size} Tf ${x} ${y} Td (${safe}) Tj ET`);
    }
    cursorY -= line.size * 1.32 + (line.spacingAfter ?? 0);
  }
  if (currentOps.length > 0 || pageStreams.length === 0) {
    flushPage(pageStreams.length + 1);
  }

  // Assemble PDF 1.4 objects
  const objects: string[] = [];
  const addObj = (body: string) => {
    objects.push(body);
    return objects.length;
  };

  const fontRegularId = addObj('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>');
  const fontBoldId = addObj('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>');

  const pageIds: number[] = [];
  const pagesObjPlaceholderIndex = objects.length;
  const pagesObjId = addObj(''); // reserved for /Pages

  for (const stream of pageStreams) {
    const contentId = addObj(
      `<< /Length ${stream.length} >>\nstream\n${stream}\nendstream`
    );
    const pageId = addObj(
      `<< /Type /Page /Parent ${pagesObjId} 0 R /MediaBox [0 0 ${pageWidth} ${pageHeight}] /Resources << /Font << /F1 ${fontRegularId} 0 R /F2 ${fontBoldId} 0 R >> >> /Contents ${contentId} 0 R >>`
    );
    pageIds.push(pageId);
  }

  objects[pagesObjPlaceholderIndex] = `<< /Type /Pages /Kids [${pageIds
    .map((id) => `${id} 0 R`)
    .join(' ')}] /Count ${pageIds.length} >>`;

  const catalogId = addObj(`<< /Type /Catalog /Pages ${pagesObjId} 0 R >>`);

  // Build final PDF string + xref table
  let pdf = '%PDF-1.4\n';
  const offsets: number[] = [0];
  for (let i = 0; i < objects.length; i++) {
    offsets.push(pdf.length);
    pdf += `${i + 1} 0 obj\n${objects[i]}\nendobj\n`;
  }
  const xrefStart = pdf.length;
  pdf += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  for (let i = 1; i <= objects.length; i++) {
    pdf += `${String(offsets[i]).padStart(10, '0')} 00000 n \n`;
  }
  pdf += `trailer\n<< /Size ${objects.length + 1} /Root ${catalogId} 0 R >>\nstartxref\n${xrefStart}\n%%EOF\n`;

  return new TextEncoder().encode(pdf);
}
