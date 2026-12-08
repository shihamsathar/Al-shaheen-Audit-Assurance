import type {
  AccountRole,
  AuditorReviewStatus,
  AuditSubmission,
  ClientInfo,
  DocumentSlotState,
  PortalAccount,
} from '../types/audit';

export interface AuthStatusResponse {
  adminConfigured: boolean;
  envAdminActive: boolean;
}

export interface AuthSessionResponse {
  token: string;
  account: PortalAccount;
}

export class ApiClientError extends Error {
  status: number;
  code: string;

  constructor(status: number, code: string, message: string) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

async function requestJson<T>(
  url: string,
  options: {
    method?: string;
    token?: string | null;
    body?: unknown;
  } = {}
): Promise<T> {
  const headers: Record<string, string> = {};
  if (options.token) {
    headers.Authorization = `Bearer ${options.token}`;
  }
  if (options.body !== undefined) {
    headers['Content-Type'] = 'application/json';
  }

  const res = await fetch(url, {
    method: options.method || 'GET',
    headers,
    body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
  });

  const data = (await res.json().catch(() => ({}))) as Record<string, unknown>;
  if (!res.ok) {
    throw new ApiClientError(
      res.status,
      typeof data.code === 'string' ? data.code : 'REQUEST_FAILED',
      typeof data.error === 'string' ? data.error : 'Request failed.'
    );
  }
  return data as T;
}

export const portalApi = {
  getAuthStatus: () => requestJson<AuthStatusResponse>('/api/auth/status'),

  setupInitialAdmin: (payload: {
    fullName: string;
    username: string;
    password: string;
    phone?: string;
  }) =>
    requestJson<AuthSessionResponse>('/api/auth/setup-admin', {
      method: 'POST',
      body: payload,
    }),

  login: (username: string, password: string) =>
    requestJson<AuthSessionResponse>('/api/auth/login', {
      method: 'POST',
      body: { username, password },
    }),

  getMe: (token: string) =>
    requestJson<{ account: PortalAccount }>('/api/auth/me', { token }),

  logout: (token: string) =>
    requestJson<{ ok: boolean }>('/api/auth/logout', {
      method: 'POST',
      token,
    }),

  listAccounts: (token: string) =>
    requestJson<{ accounts: PortalAccount[] }>('/api/accounts', { token }),

  createAccount: (
    token: string,
    payload: {
      fullName: string;
      username: string;
      password: string;
      role?: AccountRole;
      parentId?: string;
      phone?: string;
      companyName?: string;
      crNumber?: string;
    }
  ) =>
    requestJson<{ account: PortalAccount }>('/api/accounts', {
      method: 'POST',
      token,
      body: payload,
    }),

  updateAccount: (
    token: string,
    id: string,
    patch: {
      fullName?: string;
      password?: string;
      phone?: string;
      companyName?: string;
      crNumber?: string;
      active?: boolean;
    }
  ) =>
    requestJson<{ account: PortalAccount }>(`/api/accounts/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      token,
      body: patch,
    }),

  deleteAccount: (token: string, id: string) =>
    requestJson<{ ok: boolean }>(`/api/accounts/${encodeURIComponent(id)}`, {
      method: 'DELETE',
      token,
    }),

  listSubmissions: (token: string) =>
    requestJson<{ submissions: AuditSubmission[] }>('/api/submissions', { token }),

  createSubmission: (
    token: string,
    payload: {
      id?: string;
      referenceId: string;
      submittedAt?: string;
      clientInfo: ClientInfo;
      notes?: string;
      documents: Record<string, DocumentSlotState>;
    }
  ) =>
    requestJson<{ submission: AuditSubmission }>('/api/submissions', {
      method: 'POST',
      token,
      body: payload,
    }),

  updateDocumentReview: (
    token: string,
    submissionId: string,
    docId: string,
    status: AuditorReviewStatus,
    note?: string
  ) =>
    requestJson<{ submission: AuditSubmission }>(
      `/api/submissions/${encodeURIComponent(submissionId)}/documents/${encodeURIComponent(docId)}/review`,
      {
        method: 'PATCH',
        token,
        body: { status, note },
      }
    ),
};
