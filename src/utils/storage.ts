import { createEmptyDocumentMap } from '../data/auditDocuments';
import type {
  ClientInfo,
  DocumentSlotState,
  TrialBalanceSheetData,
} from '../types/audit';
import { createDefaultTrialBalanceSheet } from './trialBalanceExcel';

const DRAFT_STORAGE_KEY_PREFIX = 'al_shaheen_audit_draft_v2';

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

function getDraftKey(accountId?: string): string {
  const safeId = accountId ? accountId.replace(/[^a-zA-Z0-9_-]/g, '') : 'anon';
  return `${DRAFT_STORAGE_KEY_PREFIX}:${safeId}`;
}

export function createEmptyDraft(prefill?: Partial<ClientInfo>): ClientDraftState {
  return {
    clientInfo: {
      ...DEFAULT_CLIENT_INFO,
      ...(prefill ?? {}),
    },
    documents: createEmptyDocumentMap(),
    notes: '',
    trialBalanceSheet: createDefaultTrialBalanceSheet(),
  };
}

export function loadDraft(accountId?: string, prefill?: Partial<ClientInfo>): ClientDraftState {
  try {
    const raw = window.localStorage.getItem(getDraftKey(accountId));
    if (!raw) {
      return createEmptyDraft(prefill);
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
        ...(prefill ?? {}),
        ...(parsed.clientInfo ?? {}),
      },
      documents: mergedDocs,
      notes: typeof parsed.notes === 'string' ? parsed.notes : '',
      trialBalanceSheet,
    };
  } catch {
    return createEmptyDraft(prefill);
  }
}

export function saveDraft(draft: ClientDraftState, accountId?: string): void {
  try {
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
      getDraftKey(accountId),
      JSON.stringify({
        ...draft,
        documents: sanitizedDocs,
      })
    );
  } catch {
    // Ignore storage quota errors
  }
}

export function clearDraft(accountId?: string): void {
  try {
    window.localStorage.removeItem(getDraftKey(accountId));
  } catch {
    // Ignore
  }
}
