import { Badge } from './Badge';
import type { ApplicationStatus, DocumentStatus, TicketStatus, TicketPriority } from '@/types';

type BadgeVariant = 'default' | 'success' | 'warning' | 'danger' | 'info' | 'secondary';

const applicationStatusConfig: Record<ApplicationStatus, { label: string; variant: BadgeVariant }> = {
  Draft: { label: 'Draft', variant: 'secondary' },
  Submitted: { label: 'Submitted', variant: 'info' },
  UnderReview: { label: 'Under Review', variant: 'default' },
  ActionRequired: { label: 'Action Required', variant: 'warning' },
  Approved: { label: 'Approved', variant: 'success' },
  Rejected: { label: 'Rejected', variant: 'danger' },
};

const documentStatusConfig: Record<DocumentStatus, { label: string; variant: BadgeVariant }> = {
  NotUploaded: { label: 'Not Uploaded', variant: 'secondary' },
  Uploaded: { label: 'Uploaded', variant: 'info' },
  UnderVerification: { label: 'Under Verification', variant: 'default' },
  Verified: { label: 'Verified', variant: 'success' },
  Rejected: { label: 'Rejected', variant: 'danger' },
  ResubmissionRequired: { label: 'Resubmission Required', variant: 'warning' },
};

const ticketStatusConfig: Record<TicketStatus, { label: string; variant: BadgeVariant }> = {
  Open: { label: 'Open', variant: 'info' },
  InProgress: { label: 'In Progress', variant: 'default' },
  WaitingForCustomer: { label: 'Waiting for Customer', variant: 'warning' },
  Escalated: { label: 'Escalated', variant: 'danger' },
  Resolved: { label: 'Resolved', variant: 'success' },
  Closed: { label: 'Closed', variant: 'secondary' },
};

const priorityConfig: Record<TicketPriority, { label: string; variant: BadgeVariant }> = {
  Low: { label: 'Low', variant: 'secondary' },
  Medium: { label: 'Medium', variant: 'info' },
  High: { label: 'High', variant: 'warning' },
  Critical: { label: 'Critical', variant: 'danger' },
};

export function ApplicationStatusBadge({ status }: { status: ApplicationStatus }) {
  const config = applicationStatusConfig[status];
  return <Badge variant={config.variant}>{config.label}</Badge>;
}

export function DocumentStatusBadge({ status }: { status: DocumentStatus }) {
  const config = documentStatusConfig[status];
  return <Badge variant={config.variant}>{config.label}</Badge>;
}

export function TicketStatusBadge({ status }: { status: TicketStatus }) {
  const config = ticketStatusConfig[status];
  return <Badge variant={config.variant}>{config.label}</Badge>;
}

export function PriorityBadge({ priority }: { priority: TicketPriority }) {
  const config = priorityConfig[priority];
  return <Badge variant={config.variant}>{config.label}</Badge>;
}

