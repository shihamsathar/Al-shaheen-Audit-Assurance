import { SEED_SUBMISSIONS, createEmptyDocumentMap } from '../data/auditDocuments';
import type {
  AuditSubmission,
  ClientInfo,
  DocumentSlotState,
  TrialBalanceSheetData,
} from '../types/audit';
import { createDefaultTrialBalanceSheet } from './trialBalanceExcel';

const SUBMISSIONS_STORAGE_KEY = 'al_shaheen_audit_submissions_v1';
const DRAFT_STORAGE_KEY = 'al_shaheen_audit_draft_v1';

export interface ClientDraftState {
  clientInfo: ClientInfo;
  documents: Record<string, DocumentSlotState>;
  notes: string;
  trialBalanceSheet: TrialBalanceSheetData;
}

export const DEFAULT_CLIENT_INFO: ClientInfo = {
  companyName: '',
  crNumber: '',
  contactPerson: '',
  mobileNumber: '+974 ',
  financialYear: 'FY 2026',
};

export function loadSubmissions(): AuditSubmission[] {
  try {
    const raw = window.localStorage.getItem(SUBMISSIONS_STORAGE_KEY);
    if (!raw) {
      window.localStorage.setItem(
        SUBMISSIONS_STORAGE_KEY,
        JSON.stringify(SEED_SUBMISSIONS)
      );
      return SEED_SUBMISSIONS;
    }
    const parsed = JSON.parse(raw) as AuditSubmission[];
    if (!Array.isArray(parsed) || parsed.length === 0) {
      return SEED_SUBMISSIONS;
    }
    return parsed;
  } catch {
    return SEED_SUBMISSIONS;
  }
}

export function saveSubmissions(submissions: AuditSubmission[]): void {
  try {
    window.localStorage.setItem(
      SUBMISSIONS_STORAGE_KEY,
      JSON.stringify(submissions)
    );
  } catch {
    // Ignore storage quota errors cleanly
  }
}

export function loadDraft(): ClientDraftState {
  try {
    const raw = window.localStorage.getItem(DRAFT_STORAGE_KEY);
    if (!raw) {
      return {
        clientInfo: { ...DEFAULT_CLIENT_INFO },
        documents: createEmptyDocumentMap(),
        notes: '',
        trialBalanceSheet: createDefaultTrialBalanceSheet(),
      };
    }
    const parsed = JSON.parse(raw) as Partial<ClientDraftState>;
    const mergedDocs = createEmptyDocumentMap();
    if (parsed.documents) {
      for (const key of Object.keys(mergedDocs)) {
        if (parsed.documents[key]) {
          mergedDocs[key] = {
            ...mergedDocs[key],
            ...parsed.documents[key],
            files: Array.isArray(parsed.documents[key].files)
              ? parsed.documents[key].files.map((f) => ({
                  ...f,
                  // Blob URLs do not survive full page reloads; clear stale blob URLs
                  previewUrl:
                    f.previewUrl && f.previewUrl.startsWith('blob:')
                      ? undefined
                      : f.previewUrl,
                }))
              : [],
          };
        }
      }
    }
    const savedSheet = parsed.trialBalanceSheet;
    const trialBalanceSheet: TrialBalanceSheetData =
      savedSheet && Array.isArray(savedSheet.rows) && savedSheet.rows.length > 0
        ? {
            qatarId: typeof savedSheet.qatarId === 'string' ? savedSheet.qatarId : '',
            rows: savedSheet.rows,
            updatedAt: savedSheet.updatedAt,
          }
        : createDefaultTrialBalanceSheet();

    return {
      clientInfo: {
        ...DEFAULT_CLIENT_INFO,
        ...(parsed.clientInfo ?? {}),
      },
      documents: mergedDocs,
      notes: typeof parsed.notes === 'string' ? parsed.notes : '',
      trialBalanceSheet,
    };
  } catch {
    return {
      clientInfo: { ...DEFAULT_CLIENT_INFO },
      documents: createEmptyDocumentMap(),
      notes: '',
      trialBalanceSheet: createDefaultTrialBalanceSheet(),
    };
  }
}

export function saveDraft(draft: ClientDraftState): void {
  try {
    // Strip ephemeral blob: URLs before persisting to localStorage
    const sanitizedDocs: Record<string, DocumentSlotState> = {};
    for (const [docId, slot] of Object.entries(draft.documents)) {
      sanitizedDocs[docId] = {
        ...slot,
        files: slot.files.map((file) => ({
          ...file,
          previewUrl:
            file.previewUrl && file.previewUrl.startsWith('blob:')
              ? undefined
              : file.previewUrl,
        })),
      };
    }
    window.localStorage.setItem(
      DRAFT_STORAGE_KEY,
      JSON.stringify({
        ...draft,
        documents: sanitizedDocs,
      })
    );
  } catch {
    // Ignore storage quota errors
  }
}

export function clearDraft(): void {
  try {
    window.localStorage.removeItem(DRAFT_STORAGE_KEY);
  } catch {
    // Ignore
  }
}
