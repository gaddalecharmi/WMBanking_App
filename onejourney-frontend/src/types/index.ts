// === Auth Types ===
export interface LoginRequest {
  email: string;
  password: string;
}

export interface RegisterRequest {
  fullName: string;
  email: string;
  phoneNumber: string;
  password: string;
  confirmPassword: string;
  acceptTerms: boolean;
}

export interface AuthResponse {
  token: string;
  user: User;
}

export interface User {
  id: string;
  fullName: string;
  email: string;
  role: 'Customer' | 'SupportAgent' | 'Admin';
}

// === API Response ===
export interface ApiResponse<T> {
  success: boolean;
  message: string;
  data: T | null;
  errors: string[];
}

// === Customer Profile ===
export interface CustomerProfile {
  id: string;
  userId: string;
  fullName: string;
  email: string;
  phoneNumber: string;
  address: string;
  city: string;
  state: string;
  zipCode: string;
  dateOfBirth: string;
  profileCompletionPercentage: number;
}

// === Banking Products ===
export interface BankingProduct {
  id: string;
  name: string;
  description: string;
  category: string;
  benefits: string[];
  eligibility: string[];
  requiredDocuments: string[];
  interestRate?: string;
  imageUrl?: string;
  isActive: boolean;
}

// === Applications ===
export type ApplicationStatus =
  | 'Draft'
  | 'Submitted'
  | 'UnderReview'
  | 'ActionRequired'
  | 'Approved'
  | 'Rejected';

export interface BankingApplication {
  id: string;
  referenceNumber: string;
  productId: string;
  productName: string;
  status: ApplicationStatus;
  submittedAt: string;
  updatedAt: string;
  personalDetails: Record<string, string>;
  productSpecificDetails: Record<string, string>;
  declarations: Record<string, boolean>;
  reviewerNotes?: string;
  decisionReason?: string;
}

// === KYC Documents ===
export type DocumentStatus =
  | 'NotUploaded'
  | 'Uploaded'
  | 'UnderVerification'
  | 'Verified'
  | 'Rejected'
  | 'ResubmissionRequired';

export interface KycDocument {
  id: string;
  applicationId: string;
  documentType: string;
  fileName: string;
  fileSize: number;
  status: DocumentStatus;
  uploadedAt: string;
  verifiedAt?: string;
  rejectionReason?: string;
}

// === Application Status History ===
export interface StatusHistoryEntry {
  id: string;
  applicationId: string;
  fromStatus: ApplicationStatus | null;
  toStatus: ApplicationStatus;
  changedAt: string;
  changedBy: string;
  reason?: string;
}

// === Notifications ===
export type NotificationType =
  | 'ApplicationUpdate'
  | 'DocumentUpdate'
  | 'SupportReply'
  | 'ActionRequired'
  | 'General';

export interface Notification {
  id: string;
  title: string;
  message: string;
  type: NotificationType;
  isRead: boolean;
  createdAt: string;
  linkUrl?: string;
}

// === Support Tickets ===
export type TicketStatus =
  | 'Open'
  | 'InProgress'
  | 'WaitingForCustomer'
  | 'Escalated'
  | 'Resolved'
  | 'Closed';

export type TicketPriority = 'Low' | 'Medium' | 'High' | 'Critical';

export interface SupportTicket {
  id: string;
  ticketNumber: string;
  subject: string;
  description: string;
  status: TicketStatus;
  priority: TicketPriority;
  applicationId?: string;
  applicationReference?: string;
  createdAt: string;
  updatedAt: string;
  assignedAgentId?: string;
  assignedAgentName?: string;
}

export interface TicketMessage {
  id: string;
  ticketId: string;
  senderId: string;
  senderName: string;
  senderRole: 'Customer' | 'SupportAgent' | 'Admin';
  content: string;
  sentAt: string;
}

// === AI Assistance ===
export interface AiAssistanceResult {
  id: string;
  ticketId: string;
  summary: string;
  sentiment: {
    label: 'Positive' | 'Neutral' | 'Negative';
    urgency: 'Low' | 'Medium' | 'High';
    reason: string;
  };
  suggestedResponse: string;
  nextBestActions: {
    action: string;
    reason: string;
  }[];
  generatedAt: string;
  requestedByAgentId: string;
  requestedByAgentName?: string;
}

// === Navigation ===
export interface NavItem {
  label: string;
  path: string;
  icon: string;
  badge?: number;
}
