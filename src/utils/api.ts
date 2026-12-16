import type {
  AccountRole,
  AuditorReviewStatus,
  AuditSubmission,
  ClientInfo,
  DocumentSlotState,
  PortalAccount,
} from '../types/audit';

export interface ApiAuthStatus {
  adminConfigured: boolean;
  envAdminActive: boolean;
}

export interface ApiAuthSession {
  token: string;
  account: PortalAccount;
}

export interface ApiBulkResetItem {
  id: string;
  fullName: string;
  username: string;
  role: AccountRole;
  parentName: string | null;
  phone: string;
  newPassword: string;
}

export class ApiError extends Error {
  status: number;
  code: string;
  retryAfterSeconds?: number;

  constructor(status: number, code: string, message: string, retryAfterSeconds?: number) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
    this.retryAfterSeconds = retryAfterSeconds;
  }
}

async function request<T>(
  url: string,
  options: {
    method?: string;
    token?: string | null;
    body?: unknown;
  } = {}
): Promise<T> {
  const headers: Record<string, string> = {};
  if (options.body !== undefined) {
    headers['Content-Type'] = 'application/json';
  }
  if (options.token) {
    headers['Authorization'] = `Bearer ${options.token}`;
  }

  const res = await fetch(url, {
    method: options.method ?? 'GET',
    headers,
    body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
  });

  const data = (await res.json().catch(() => ({}))) as Record<string, unknown>;
  if (!res.ok) {
    throw new ApiError(
      res.status,
      typeof data.code === 'string' ? data.code : 'REQUEST_FAILED',
      typeof data.error === 'string' ? data.error : `Request failed (${res.status})`,
      typeof data.retryAfterSeconds === 'number' ? data.retryAfterSeconds : undefined
    );
  }
  return data as T;
}

export const portalApi = {
  getAuthStatus(): Promise<ApiAuthStatus> {
    return request<ApiAuthStatus>('/api/auth/status');
  },

  setupAdmin(input: {
    fullName: string;
    username: string;
    password: string;
    phone?: string;
  }): Promise<ApiAuthSession> {
    return request<ApiAuthSession>('/api/auth/setup-admin', {
      method: 'POST',
      body: input,
    });
  },

  login(username: string, password: string): Promise<ApiAuthSession> {
    return request<ApiAuthSession>('/api/auth/login', {
      method: 'POST',
      body: { username, password },
    });
  },

  getMe(token: string): Promise<{ account: PortalAccount }> {
    return request<{ account: PortalAccount }>('/api/auth/me', { token });
  },

  logout(token: string): Promise<{ ok: boolean }> {
    return request<{ ok: boolean }>('/api/auth/logout', {
      method: 'POST',
      token,
    });
  },

  changeOwnPassword(
    token: string,
    currentPassword: string,
    newPassword: string
  ): Promise<ApiAuthSession> {
    return request<ApiAuthSession>('/api/auth/change-password', {
      method: 'POST',
      token,
      body: { currentPassword, newPassword },
    });
  },

  updateOwnProfile(
    token: string,
    input: {
      currentPassword: string;
      fullName: string;
      username: string;
      phone?: string;
    }
  ): Promise<ApiAuthSession> {
    return request<ApiAuthSession>('/api/auth/profile', {
      method: 'PATCH',
      token,
      body: input,
    });
  },

  resetAllManagedPasswords(
    token: string,
    currentPassword: string
  ): Promise<{ accounts: ApiBulkResetItem[] }> {
    return request<{ accounts: ApiBulkResetItem[] }>('/api/auth/reset-all-passwords', {
      method: 'POST',
      token,
      body: { currentPassword },
    });
  },

  listAccounts(token: string): Promise<{ accounts: PortalAccount[] }> {
    return request<{ accounts: PortalAccount[] }>('/api/accounts', { token });
  },

  createAccount(
    token: string,
    input: {
      fullName: string;
      username: string;
      password: string;
      role?: AccountRole;
      parentId?: string | null;
      phone?: string;
      crNumber?: string;
    }
  ): Promise<{ account: PortalAccount }> {
    return request<{ account: PortalAccount }>('/api/accounts', {
      method: 'POST',
      token,
      body: input,
    });
  },

  updateAccount(
    token: string,
    id: string,
    patch: {
      fullName?: string;
      username?: string;
      password?: string;
      phone?: string;
      crNumber?: string;
      active?: boolean;
      parentId?: string | null;
    }
  ): Promise<{ account: PortalAccount }> {
    return request<{ account: PortalAccount }>(`/api/accounts/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      token,
      body: patch,
    });
  },

  deleteAccount(token: string, id: string): Promise<{ ok: boolean; deletedIds: string[] }> {
    return request<{ ok: boolean; deletedIds: string[] }>(
      `/api/accounts/${encodeURIComponent(id)}`,
      {
        method: 'DELETE',
        token,
      }
    );
  },

  listSubmissions(token: string): Promise<{ submissions: AuditSubmission[] }> {
    return request<{ submissions: AuditSubmission[] }>('/api/submissions', { token });
  },

  createSubmission(
    token: string,
    input: {
      referenceId: string;
      clientInfo: ClientInfo;
      notes: string;
      documents: Record<string, DocumentSlotState>;
    }
  ): Promise<{ submission: AuditSubmission }> {
    return request<{ submission: AuditSubmission }>('/api/submissions', {
      method: 'POST',
      token,
      body: input,
    });
  },

  updateDocumentReview(
    token: string,
    submissionId: string,
    docId: string,
    status: AuditorReviewStatus,
    note?: string
  ): Promise<{ submission: AuditSubmission }> {
    return request<{ submission: AuditSubmission }>(
      `/api/submissions/${encodeURIComponent(submissionId)}/documents/${encodeURIComponent(docId)}`,
      {
        method: 'PATCH',
        token,
        body: { status, note },
      }
    );
  },
};
