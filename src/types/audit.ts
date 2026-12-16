export type SectionId = 'A' | 'B' | 'C';

export type DocumentIconKey =
  | 'building'
  | 'badge-check'
  | 'id-card'
  | 'scroll-text'
  | 'users'
  | 'landmark'
  | 'table'
  | 'book-open'
  | 'wallet'
  | 'shopping-cart'
  | 'file-check'
  | 'credit-card'
  | 'scale'
  | 'truck'
  | 'package'
  | 'banknote'
  | 'file-signature'
  | 'receipt'
  | 'folder-plus';

export interface DocumentDefinition {
  id: string;
  number: number;
  section: SectionId;
  title: string;
  description: string;
  icon: DocumentIconKey;
  optional?: boolean;
  acceptedHint: string;
}

export interface DocumentSectionMeta {
  id: SectionId;
  code: string;
  title: string;
  subtitle: string;
}

export interface UploadedFileItem {
  id: string;
  name: string;
  size: number;
  type: string;
  uploadedAt: string;
  previewUrl?: string;
  sampleSummary?: string;
}

export type AuditorReviewStatus = 'pending' | 'verified' | 'reupload_requested';

export interface DocumentSlotState {
  files: UploadedFileItem[];
  notApplicable: boolean;
  reviewStatus: AuditorReviewStatus;
  auditorNote?: string;
}

export interface ClientInfo {
  companyName: string;
  crNumber: string;
  contactPerson: string;
  mobileNumber: string;
  financialYear: string;
}

export interface ClientInfoErrors {
  companyName?: string;
  crNumber?: string;
  contactPerson?: string;
  mobileNumber?: string;
  financialYear?: string;
}

export type AccountRole = 'admin' | 'user' | 'client';

export interface PortalAccount {
  id: string;
  username: string;
  fullName: string;
  role: AccountRole;
  parentId: string | null;
  parentName?: string | null;
  phone?: string;
  crNumber?: string;
  active: boolean;
  createdAt: string;
  lastLoginAt?: string | null;
  loginCount?: number;
  passwordUpdatedAt?: string | null;
}

export interface AuditSubmission {
  id: string;
  referenceId: string;
  submittedAt: string;
  clientInfo: ClientInfo;
  notes: string;
  documents: Record<string, DocumentSlotState>;
  clientAccountId?: string | null;
  clientAccountName?: string | null;
  assignedUserId?: string | null;
  assignedUserName?: string | null;
}

export interface ProgressSummary {
  uploadedCoreCount: number;
  notApplicableCoreCount: number;
  completedCoreCount: number;
  pendingCoreCount: number;
  totalCoreCount: number;
  totalFilesCount: number;
  percentage: number;
  bySection: Record<
    SectionId,
    {
      completed: number;
      total: number;
      uploaded: number;
      notApplicable: number;
    }
  >;
}

export interface TrialBalanceRow {
  id: string;
  expenseName: string;
  amount: string;
  notes: string;
  isCustom?: boolean;
}

export interface TrialBalanceSheetData {
  qatarId: string;
  rows: TrialBalanceRow[];
  updatedAt?: string;
}

