import { Badge } from './Badge';

const statusStyles: Record<string, { label: string; variant: 'default' | 'success' | 'warning' | 'danger' | 'info' | 'secondary' }> = {
  Active: { label: 'Active', variant: 'success' },
  Approved: { label: 'Approved', variant: 'success' },
  AccountActivated: { label: 'Account Activated', variant: 'success' },
  Completed: { label: 'Completed', variant: 'success' },
  Verified: { label: 'Verified', variant: 'success' },
  AiVerified: { label: 'AI Pre-Verified', variant: 'info' },
  AiFlagged: { label: 'AI Flagged', variant: 'warning' },
  Uploaded: { label: 'Uploaded', variant: 'info' },
  Scheduled: { label: 'Scheduled', variant: 'info' },
  AppointmentScheduled: { label: 'Appointment Scheduled', variant: 'info' },
  VideoKycPending: { label: 'Pending Video KYC', variant: 'warning' },
  UnderReview: { label: 'Under Review', variant: 'default' },
  InProgress: { label: 'In Progress', variant: 'default' },
  AdditionalInfoRequired: { label: 'More Info Required', variant: 'warning' },
  ResubmissionRequired: { label: 'Resubmission Required', variant: 'warning' },
  Rejected: { label: 'Rejected', variant: 'danger' },
  VerificationFailed: { label: 'Verification Failed', variant: 'danger' },
  Draft: { label: 'Draft', variant: 'secondary' },
  OtpVerified: { label: 'Mobile Verified', variant: 'info' },
};

export function GenericStatusBadge({ status }: { status: string }) {
  const cfg = statusStyles[status] ?? { label: status, variant: 'secondary' as const };
  return <Badge variant={cfg.variant}>{cfg.label}</Badge>;
}
