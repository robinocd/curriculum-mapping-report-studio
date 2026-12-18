import type { MappingStatus, ReportLifecycleStatus } from '../types/curriculum';
import { STATUS_LABELS } from '../utils/hierarchy';

export function StatusRingIcon({
  status,
  size = 14,
}: {
  status: MappingStatus | 'reviewed' | 'incomplete';
  size?: number;
}) {
  if (status === 'mapped' || status === 'reviewed') {
    // Soft emerald circular ring with crisp check
    return (
      <svg
        width={size}
        height={size}
        viewBox="0 0 16 16"
        fill="none"
        aria-hidden="true"
        style={{ flexShrink: 0 }}
      >
        <circle cx="8" cy="8" r="6.5" fill="#10B981" fillOpacity="0.12" stroke="#10B981" strokeWidth="1.4" />
        <path
          d="M5.3 8.1L7.1 9.9L10.8 6.2"
          stroke="#10B981"
          strokeWidth="1.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    );
  }

  if (status === 'partially_mapped') {
    // Warm amber half-filled circle (Linear in-progress signature)
    return (
      <svg
        width={size}
        height={size}
        viewBox="0 0 16 16"
        fill="none"
        aria-hidden="true"
        style={{ flexShrink: 0 }}
      >
        <circle cx="8" cy="8" r="6.5" stroke="#F59E0B" strokeWidth="1.4" />
        <path d="M8 2.5A5.5 5.5 0 0 1 8 13.5V2.5Z" fill="#F59E0B" />
      </svg>
    );
  }

  if (status === 'needs_review') {
    // Crisp amber outline ring with center dot
    return (
      <svg
        width={size}
        height={size}
        viewBox="0 0 16 16"
        fill="none"
        aria-hidden="true"
        style={{ flexShrink: 0 }}
      >
        <circle cx="8" cy="8" r="6.5" stroke="#D97706" strokeWidth="1.4" />
        <circle cx="8" cy="8" r="2.2" fill="#D97706" />
      </svg>
    );
  }

  // Unmapped / Incomplete: Subtle muted rose dashed circle
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 16 16"
      fill="none"
      aria-hidden="true"
      style={{ flexShrink: 0 }}
    >
      <circle
        cx="8"
        cy="8"
        r="6.25"
        stroke="#EF4444"
        strokeWidth="1.4"
        strokeDasharray="2.6 2.2"
        strokeLinecap="round"
      />
    </svg>
  );
}

interface MappingStatusBadgeProps {
  status: MappingStatus;
  compact?: boolean;
}

export function MappingStatusBadge({ status, compact = false }: MappingStatusBadgeProps) {
  const label = status === 'partially_mapped' ? 'Partial' : STATUS_LABELS[status];
  return (
    <span className="status-inline">
      <StatusRingIcon status={status} size={14} />
      {!compact && <span>{label}</span>}
    </span>
  );
}

interface ReportStatusBadgeProps {
  status: ReportLifecycleStatus;
}

export function ReportStatusBadge({ status }: ReportStatusBadgeProps) {
  if (status === 'Ready') {
    return (
      <span className="status-inline">
        <span className="status-ring--ready" aria-hidden="true" />
        <span>Ready</span>
      </span>
    );
  }
  if (status === 'In review') {
    return (
      <span className="status-inline">
        <span className="status-ring--review" aria-hidden="true" />
        <span>In review</span>
      </span>
    );
  }
  return (
    <span className="status-inline">
      <span className="status-ring--draft" aria-hidden="true" />
      <span>Draft</span>
    </span>
  );
}

interface ReviewStateBadgeProps {
  reviewed: boolean;
  issueType: 'no_linked_course' | 'incomplete_hierarchy' | 'needs_review';
}

export function ReviewStateBadge({ reviewed, issueType }: ReviewStateBadgeProps) {
  if (reviewed) {
    return (
      <span className="status-inline">
        <StatusRingIcon status="reviewed" size={14} />
        <span>Reviewed</span>
      </span>
    );
  }
  if (issueType === 'no_linked_course') {
    return (
      <span className="status-inline">
        <StatusRingIcon status="unmapped" size={14} />
        <span>Unmapped</span>
      </span>
    );
  }
  if (issueType === 'incomplete_hierarchy') {
    return (
      <span className="status-inline">
        <StatusRingIcon status="incomplete" size={14} />
        <span>Incomplete link</span>
      </span>
    );
  }
  return (
    <span className="status-inline">
      <StatusRingIcon status="needs_review" size={14} />
      <span>Needs review</span>
    </span>
  );
}

interface VersionStatusDotProps {
  status: 'Current' | 'Previous' | 'Working Draft';
}

export function VersionStatusBadge({ status }: VersionStatusDotProps) {
  const dotClass =
    status === 'Current'
      ? 'status-dot--success'
      : status === 'Working Draft'
        ? 'status-dot--warning'
        : 'status-dot--neutral';
  return (
    <span className="status-inline">
      <span className={`status-dot ${dotClass}`} aria-hidden="true" />
      <span>{status}</span>
    </span>
  );
}
