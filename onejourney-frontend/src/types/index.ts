export interface ApiResponse<T> {
  success: boolean;
  message: string;
  data: T | null;
  errors: string[];
}

export interface User {
  id: string;
  fullName: string;
  email: string;
  role: 'Customer' | 'KycReviewer' | 'KycAgent' | 'SupportAgent' | 'Admin';
  mobileNumber?: string;
}

export interface LoginResponse {
  token: string;
  user: User;
}

export interface BankAccountSummary {
  accountId: string;
  accountReference: string;
  maskedAccountNumber: string;
  debitCardLast4?: string;
  accountType: string;
  branch: string;
  accountStatus: string;
  activatedAt?: string;
}

export interface DiscoveredAccount {
  accountId: string;
  maskedAccountNumber: string;
  debitCardLast4?: string;
  accountType: string;
  branch: string;
  isAlreadyRegistered: boolean;
}

export interface AccountDiscoveryResponse {
  customerName: string;
  accounts: DiscoveredAccount[];
}

export interface ApplicationSummary {
  applicationId: string;
  applicationReference: string;
  accountType: string;
  applicationStatus: string;
  submittedAt?: string;
  lastUpdatedAt: string;
}

export interface TimelineEntry {
  step: string;
  label: string;
  status: 'completed' | 'current' | 'pending';
  completedAt?: string;
  description?: string;
}

export interface ApplicationStatusDetail {
  applicationId: string;
  applicationReference: string;
  accountType: string;
  maskedMobile: string;
  status: string;
  statusLabel: string;
  nextAction?: string;
  staffMessage?: string;
  submittedAt?: string;
  lastUpdatedAt: string;
  appointmentStatus?: string;
  appointmentDate?: string;
  appointmentSlot?: string;
  timeline: TimelineEntry[];
}

export interface NotificationItem {
  notificationId: string;
  title: string;
  message: string;
  notificationType: string;
  isRead: boolean;
  createdAt: string;
}

export interface AppointmentSlot {
  date: string;
  startTime: string;
  endTime: string;
  isAvailable: boolean;
}

export interface StaffAppointment {
  appointmentId: string;
  applicationId: string;
  applicationReference: string;
  accountType: string;
  applicationStatus: string;
  applicantName: string;
  maskedMobile: string;
  appointmentDate: string;
  startTime: string;
  endTime: string;
  timeZone: string;
  appointmentStatus: string;
}
