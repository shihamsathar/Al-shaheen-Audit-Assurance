import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import type {
  AccountRole,
  AuditorReviewStatus,
  AuditSubmission,
  ClientInfo,
  DocumentSlotState,
  PortalAccount,
} from '../types/audit.ts';

export class PortalError extends Error {
  status: number;
  code: string;

  constructor(status: number, code: string, message: string) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

export interface EnvAdminConfig {
  username?: string;
  password?: string;
}

export interface SessionTokenPayload {
  accountId: string;
  role: AccountRole;
  tokenVersion: number;
  exp: number;
}

const USERNAME_PATTERN = /^[a-z0-9._-]{3,32}$/;
const SESSION_TTL_MS = 12 * 60 * 60 * 1000; // 12 hours

export function normalizeUsername(raw: string): string {
  return String(raw ?? '').trim().toLowerCase();
}

export function validateUsername(raw: string): string {
  const normalized = normalizeUsername(raw);
  if (!USERNAME_PATTERN.test(normalized)) {
    throw new PortalError(
      400,
      'INVALID_USERNAME',
      'Username must be 3–32 characters using only letters, numbers, dots, underscores, or hyphens.'
    );
  }
  return normalized;
}

export function validatePassword(raw: string): string {
  const value = String(raw ?? '');
  if (value.length < 6 || value.length > 128) {
    throw new PortalError(
      400,
      'INVALID_PASSWORD',
      'Password must be between 6 and 128 characters.'
    );
  }
  return value;
}

export function validateFullName(raw: string): string {
  const trimmed = String(raw ?? '').trim();
  if (trimmed.length < 2 || trimmed.length > 100) {
    throw new PortalError(
      400,
      'INVALID_NAME',
      'Name must be between 2 and 100 characters.'
    );
  }
  return trimmed;
}

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `scrypt$${salt}$${derived}`;
}

export function verifyPassword(password: string, storedHash: string): boolean {
  const parts = storedHash.split('$');
  if (parts.length !== 3 || parts[0] !== 'scrypt') {
    return false;
  }
  const [, salt, expectedHex] = parts;
  if (!salt || !expectedHex) {
    return false;
  }
  try {
    const derivedBuf = crypto.scryptSync(password, salt, 64);
    const expectedBuf = Buffer.from(expectedHex, 'hex');
    if (derivedBuf.length !== expectedBuf.length) {
      return false;
    }
    return crypto.timingSafeEqual(derivedBuf, expectedBuf);
  } catch {
    return false;
  }
}

export function createSessionToken(
  payload: Omit<SessionTokenPayload, 'exp'>,
  secret: string
): string {
  const body: SessionTokenPayload = {
    ...payload,
    exp: Date.now() + SESSION_TTL_MS,
  };
  const encoded = Buffer.from(JSON.stringify(body), 'utf8').toString('base64url');
  const sig = crypto
    .createHmac('sha256', secret)
    .update(encoded)
    .digest('base64url');
  return `${encoded}.${sig}`;
}

export function verifySessionToken(
  token: string,
  secret: string
): SessionTokenPayload | null {
  if (!token || typeof token !== 'string') return null;
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [encoded, sig] = parts;
  if (!encoded || !sig) return null;

  const expectedSig = crypto
    .createHmac('sha256', secret)
    .update(encoded)
    .digest('base64url');

  const sigBuf = Buffer.from(sig, 'utf8');
  const expectedBuf = Buffer.from(expectedSig, 'utf8');
  if (sigBuf.length !== expectedBuf.length) return null;
  if (!crypto.timingSafeEqual(sigBuf, expectedBuf)) return null;

  try {
    const parsed = JSON.parse(
      Buffer.from(encoded, 'base64url').toString('utf8')
    ) as SessionTokenPayload;
    if (
      !parsed ||
      typeof parsed.accountId !== 'string' ||
      typeof parsed.role !== 'string' ||
      typeof parsed.tokenVersion !== 'number' ||
      typeof parsed.exp !== 'number'
    ) {
      return null;
    }
    if (Date.now() > parsed.exp) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

interface RawAccountRow {
  id: string;
  username: string;
  full_name: string;
  role: AccountRole;
  password_hash: string;
  parent_id: string | null;
  parent_name?: string | null;
  phone: string;
  company_name: string;
  cr_number: string;
  active: number;
  token_version: number;
  created_at: string;
  client_count?: number;
  submission_count?: number;
}

interface RawSubmissionRow {
  id: string;
  reference_id: string;
  submitted_at: string;
  client_account_id: string | null;
  assigned_user_id: string | null;
  client_account_name?: string | null;
  assigned_user_name?: string | null;
  client_info_json: string;
  notes: string;
  documents_json: string;
}

function mapAccountRow(row: RawAccountRow): PortalAccount {
  return {
    id: row.id,
    username: row.username,
    fullName: row.full_name,
    role: row.role,
    parentId: row.parent_id ?? null,
    parentName: row.parent_name ?? null,
    phone: row.phone ?? '',
    companyName: row.company_name ?? '',
    crNumber: row.cr_number ?? '',
    active: Boolean(row.active),
    createdAt: row.created_at,
    clientCount: typeof row.client_count === 'number' ? row.client_count : undefined,
    submissionCount:
      typeof row.submission_count === 'number' ? row.submission_count : undefined,
  };
}

function mapSubmissionRow(row: RawSubmissionRow): AuditSubmission {
  return {
    id: row.id,
    referenceId: row.reference_id,
    submittedAt: row.submitted_at,
    clientInfo: JSON.parse(row.client_info_json) as ClientInfo,
    notes: row.notes ?? '',
    documents: JSON.parse(row.documents_json) as Record<string, DocumentSlotState>,
    clientAccountId: row.client_account_id ?? null,
    clientAccountName: row.client_account_name ?? null,
    assignedUserId: row.assigned_user_id ?? null,
    assignedUserName: row.assigned_user_name ?? null,
  };
}

export class PortalDatabase {
  private db: DatabaseSync;

  constructor(dbPath: string) {
    if (dbPath !== ':memory:') {
      fs.mkdirSync(path.dirname(dbPath), { recursive: true });
    }
    this.db = new DatabaseSync(dbPath);
    this.db.exec('PRAGMA journal_mode = WAL;');
    this.db.exec('PRAGMA foreign_keys = ON;');
    this.initSchema();
  }

  private initSchema(): void {
    this.db.exec(`
      CREATE TABLE IF NOT EXISTS accounts (
        id TEXT PRIMARY KEY,
        username TEXT NOT NULL UNIQUE,
        full_name TEXT NOT NULL,
        role TEXT NOT NULL CHECK(role IN ('admin', 'user', 'client')),
        password_hash TEXT NOT NULL,
        parent_id TEXT REFERENCES accounts(id) ON DELETE CASCADE,
        phone TEXT NOT NULL DEFAULT '',
        company_name TEXT NOT NULL DEFAULT '',
        cr_number TEXT NOT NULL DEFAULT '',
        active INTEGER NOT NULL DEFAULT 1,
        token_version INTEGER NOT NULL DEFAULT 1,
        created_at TEXT NOT NULL
      );

      CREATE INDEX IF NOT EXISTS idx_accounts_parent_id ON accounts(parent_id);
      CREATE INDEX IF NOT EXISTS idx_accounts_role ON accounts(role);

      CREATE TABLE IF NOT EXISTS submissions (
        id TEXT PRIMARY KEY,
        reference_id TEXT NOT NULL,
        submitted_at TEXT NOT NULL,
        client_account_id TEXT REFERENCES accounts(id) ON DELETE SET NULL,
        assigned_user_id TEXT REFERENCES accounts(id) ON DELETE SET NULL,
        client_info_json TEXT NOT NULL,
        notes TEXT NOT NULL DEFAULT '',
        documents_json TEXT NOT NULL
      );

      CREATE INDEX IF NOT EXISTS idx_submissions_client ON submissions(client_account_id);
      CREATE INDEX IF NOT EXISTS idx_submissions_user ON submissions(assigned_user_id);
    `);
  }

  close(): void {
    this.db.close();
  }

  hasAdmin(envConfig?: EnvAdminConfig): boolean {
    if (envConfig?.password && envConfig.password.trim().length > 0) {
      return true;
    }
    const row = this.db
      .prepare("SELECT id FROM accounts WHERE role = 'admin' LIMIT 1")
      .get() as { id: string } | undefined;
    return Boolean(row);
  }

  claimInitialAdmin(
    input: {
      fullName: string;
      username: string;
      password: string;
      phone?: string;
    },
    envConfig?: EnvAdminConfig
  ): { account: PortalAccount; tokenVersion: number } {
    if (this.hasAdmin(envConfig)) {
      throw new PortalError(
        409,
        'ADMIN_ALREADY_EXISTS',
        'An Admin account is already configured. Please sign in.'
      );
    }

    const fullName = validateFullName(input.fullName);
    const username = validateUsername(input.username);
    const password = validatePassword(input.password);
    const phone = String(input.phone ?? '').trim().slice(0, 40);
    const id = `acc-admin-${crypto.randomUUID()}`;
    const createdAt = new Date().toISOString();
    const passwordHash = hashPassword(password);

    this.db.exec('BEGIN IMMEDIATE');
    try {
      const existing = this.db
        .prepare("SELECT id FROM accounts WHERE role = 'admin' LIMIT 1")
        .get() as { id: string } | undefined;
      if (existing) {
        throw new PortalError(
          409,
          'ADMIN_ALREADY_EXISTS',
          'An Admin account is already configured. Please sign in.'
        );
      }

      this.db
        .prepare(
          `INSERT INTO accounts (
            id, username, full_name, role, password_hash, parent_id,
            phone, company_name, cr_number, active, token_version, created_at
          ) VALUES (?, ?, ?, 'admin', ?, NULL, ?, '', '', 1, 1, ?)`
        )
        .run(id, username, fullName, passwordHash, phone, createdAt);

      this.db.exec('COMMIT');
    } catch (err) {
      this.db.exec('ROLLBACK');
      throw err;
    }

    const created = this.getAccountWithVersion(id);
    if (!created) {
      throw new PortalError(500, 'ADMIN_CREATE_FAILED', 'Could not create admin account.');
    }
    return created;
  }

  authenticate(
    rawUsername: string,
    rawPassword: string,
    envConfig?: EnvAdminConfig
  ): { account: PortalAccount; tokenVersion: number } | null {
    const username = normalizeUsername(rawUsername);
    const password = String(rawPassword ?? '');
    if (!username || !password) return null;

    const envPass = envConfig?.password?.trim();
    if (envPass) {
      const envUser = normalizeUsername(envConfig?.username || 'admin');
      if (username === envUser) {
        const providedBuf = Buffer.from(password, 'utf8');
        const expectedBuf = Buffer.from(envPass, 'utf8');
        const matches =
          providedBuf.length === expectedBuf.length &&
          crypto.timingSafeEqual(providedBuf, expectedBuf);
        if (!matches) {
          return null;
        }
        // Ensure a persistent admin row exists matching envUser so hierarchy parent links stay valid
        const existingAdmin = this.db
          .prepare("SELECT * FROM accounts WHERE role = 'admin' LIMIT 1")
          .get() as RawAccountRow | undefined;
        if (existingAdmin) {
          return {
            account: mapAccountRow(existingAdmin),
            tokenVersion: existingAdmin.token_version,
          };
        }
        const id = `acc-admin-${crypto.randomUUID()}`;
        const createdAt = new Date().toISOString();
        this.db
          .prepare(
            `INSERT INTO accounts (
              id, username, full_name, role, password_hash, parent_id,
              phone, company_name, cr_number, active, token_version, created_at
            ) VALUES (?, ?, 'Administrator', 'admin', ?, NULL, '', '', '', 1, 1, ?)`
          )
          .run(id, envUser, hashPassword(envPass), createdAt);
        return this.getAccountWithVersion(id);
      }
    }

    const row = this.db
      .prepare('SELECT * FROM accounts WHERE username = ? LIMIT 1')
      .get(username) as RawAccountRow | undefined;
    if (!row) return null;

    // If ADMIN_PASSWORD env var is set, block fallback claimed admin password for admin role
    if (envPass && row.role === 'admin') {
      return null;
    }

    if (!row.active) {
      throw new PortalError(
        403,
        'ACCOUNT_SUSPENDED',
        'This account has been suspended. Please contact your administrator.'
      );
    }

    if (!verifyPassword(password, row.password_hash)) {
      return null;
    }

    return {
      account: mapAccountRow(row),
      tokenVersion: row.token_version,
    };
  }

  getAccountWithVersion(
    id: string
  ): { account: PortalAccount; tokenVersion: number } | null {
    const row = this.db
      .prepare(
        `SELECT a.*, p.full_name AS parent_name
         FROM accounts a
         LEFT JOIN accounts p ON p.id = a.parent_id
         WHERE a.id = ?
         LIMIT 1`
      )
      .get(id) as RawAccountRow | undefined;
    if (!row) return null;
    return {
      account: mapAccountRow(row),
      tokenVersion: row.token_version,
    };
  }

  listAccountsForActor(actor: PortalAccount): PortalAccount[] {
    if (actor.role === 'client') {
      throw new PortalError(403, 'FORBIDDEN', 'Clients cannot manage accounts.');
    }

    if (actor.role === 'admin') {
      const rows = this.db
        .prepare(
          `SELECT
             a.*,
             p.full_name AS parent_name,
             (SELECT COUNT(*) FROM accounts c WHERE c.parent_id = a.id AND c.role = 'client') AS client_count,
             CASE
               WHEN a.role = 'user' THEN (SELECT COUNT(*) FROM submissions s WHERE s.assigned_user_id = a.id)
               WHEN a.role = 'client' THEN (SELECT COUNT(*) FROM submissions s WHERE s.client_account_id = a.id)
               ELSE 0
             END AS submission_count
           FROM accounts a
           LEFT JOIN accounts p ON p.id = a.parent_id
           WHERE a.role IN ('user', 'client')
           ORDER BY CASE a.role WHEN 'user' THEN 0 ELSE 1 END, a.created_at DESC`
        )
        .all() as unknown as RawAccountRow[];
      return rows.map(mapAccountRow);
    }

    // actor.role === 'user' -> strictly only clients created under this user
    const rows = this.db
      .prepare(
        `SELECT
           a.*,
           p.full_name AS parent_name,
           0 AS client_count,
           (SELECT COUNT(*) FROM submissions s WHERE s.client_account_id = a.id) AS submission_count
         FROM accounts a
         LEFT JOIN accounts p ON p.id = a.parent_id
         WHERE a.role = 'client' AND a.parent_id = ?
         ORDER BY a.created_at DESC`
      )
      .all(actor.id) as unknown as RawAccountRow[];
    return rows.map(mapAccountRow);
  }

  createAccount(
    actor: PortalAccount,
    input: {
      fullName: string;
      username: string;
      password: string;
      role?: AccountRole;
      parentId?: string;
      phone?: string;
      companyName?: string;
      crNumber?: string;
    }
  ): PortalAccount {
    if (actor.role === 'client') {
      throw new PortalError(403, 'FORBIDDEN', 'Clients cannot create accounts.');
    }

    const fullName = validateFullName(input.fullName);
    const username = validateUsername(input.username);
    const password = validatePassword(input.password);
    const phone = String(input.phone ?? '').trim().slice(0, 40);
    const companyName = String(input.companyName ?? '').trim().slice(0, 120);
    const crNumber = String(input.crNumber ?? '').trim().slice(0, 40);

    let targetRole: AccountRole;
    let targetParentId: string;

    if (actor.role === 'admin') {
      if (input.role === 'client') {
        if (!input.parentId) {
          throw new PortalError(
            400,
            'PARENT_USER_REQUIRED',
            'Please assign a User (staff member) for this client.'
          );
        }
        const parentUser = this.db
          .prepare("SELECT id FROM accounts WHERE id = ? AND role = 'user' LIMIT 1")
          .get(input.parentId) as { id: string } | undefined;
        if (!parentUser) {
          throw new PortalError(404, 'PARENT_NOT_FOUND', 'Assigned user was not found.');
        }
        targetRole = 'client';
        targetParentId = parentUser.id;
      } else {
        targetRole = 'user';
        targetParentId = actor.id;
      }
    } else {
      // actor.role === 'user' -> ALWAYS forced to 'client' under actor.id
      targetRole = 'client';
      targetParentId = actor.id;
    }

    const duplicate = this.db
      .prepare('SELECT id FROM accounts WHERE username = ? LIMIT 1')
      .get(username) as { id: string } | undefined;
    if (duplicate) {
      throw new PortalError(
        409,
        'USERNAME_TAKEN',
        'That username is already in use. Please choose another.'
      );
    }

    const id = `acc-${targetRole}-${crypto.randomUUID()}`;
    const createdAt = new Date().toISOString();
    const passwordHash = hashPassword(password);

    this.db
      .prepare(
        `INSERT INTO accounts (
          id, username, full_name, role, password_hash, parent_id,
          phone, company_name, cr_number, active, token_version, created_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 1, 1, ?)`
      )
      .run(
        id,
        username,
        fullName,
        targetRole,
        passwordHash,
        targetParentId,
        phone,
        companyName,
        crNumber,
        createdAt
      );

    const created = this.getAccountWithVersion(id);
    if (!created) {
      throw new PortalError(500, 'CREATE_FAILED', 'Account could not be created.');
    }
    return {
      ...created.account,
      clientCount: 0,
      submissionCount: 0,
    };
  }

  updateAccount(
    actor: PortalAccount,
    targetId: string,
    patch: {
      fullName?: string;
      password?: string;
      phone?: string;
      companyName?: string;
      crNumber?: string;
      active?: boolean;
    }
  ): PortalAccount {
    if (actor.role === 'client') {
      throw new PortalError(403, 'FORBIDDEN', 'Clients cannot edit accounts.');
    }

    const target = this.db
      .prepare('SELECT * FROM accounts WHERE id = ? LIMIT 1')
      .get(targetId) as RawAccountRow | undefined;

    if (!target) {
      throw new PortalError(404, 'ACCOUNT_NOT_FOUND', 'Account not found.');
    }

    if (target.id === actor.id || target.role === 'admin') {
      throw new PortalError(403, 'FORBIDDEN', 'Cannot modify admin account from this endpoint.');
    }

    if (actor.role === 'user') {
      if (target.role !== 'client' || target.parent_id !== actor.id) {
        throw new PortalError(
          403,
          'FORBIDDEN',
          'You can only manage client accounts created under your user account.'
        );
      }
    }

    const nextFullName =
      patch.fullName !== undefined ? validateFullName(patch.fullName) : target.full_name;
    const nextPhone =
      patch.phone !== undefined ? String(patch.phone).trim().slice(0, 40) : target.phone;
    const nextCompany =
      patch.companyName !== undefined
        ? String(patch.companyName).trim().slice(0, 120)
        : target.company_name;
    const nextCr =
      patch.crNumber !== undefined
        ? String(patch.crNumber).trim().slice(0, 40)
        : target.cr_number;
    const nextActive =
      patch.active !== undefined ? (patch.active ? 1 : 0) : target.active;

    let nextPasswordHash = target.password_hash;
    let nextTokenVersion = target.token_version;

    if (patch.password !== undefined && patch.password !== '') {
      const validPass = validatePassword(patch.password);
      nextPasswordHash = hashPassword(validPass);
      nextTokenVersion += 1;
    }

    if (nextActive === 0 && target.active === 1) {
      nextTokenVersion += 1;
    }

    this.db
      .prepare(
        `UPDATE accounts
         SET full_name = ?, password_hash = ?, phone = ?, company_name = ?,
             cr_number = ?, active = ?, token_version = ?
         WHERE id = ?`
      )
      .run(
        nextFullName,
        nextPasswordHash,
        nextPhone,
        nextCompany,
        nextCr,
        nextActive,
        nextTokenVersion,
        targetId
      );

    const updated = this.getAccountWithVersion(targetId);
    if (!updated) {
      throw new PortalError(500, 'UPDATE_FAILED', 'Account update failed.');
    }
    return updated.account;
  }

  deleteAccount(actor: PortalAccount, targetId: string): void {
    if (actor.role === 'client') {
      throw new PortalError(403, 'FORBIDDEN', 'Clients cannot delete accounts.');
    }

    const target = this.db
      .prepare('SELECT * FROM accounts WHERE id = ? LIMIT 1')
      .get(targetId) as RawAccountRow | undefined;

    if (!target) {
      throw new PortalError(404, 'ACCOUNT_NOT_FOUND', 'Account not found.');
    }

    if (target.id === actor.id || target.role === 'admin') {
      throw new PortalError(403, 'FORBIDDEN', 'Cannot delete admin account.');
    }

    if (actor.role === 'user') {
      if (target.role !== 'client' || target.parent_id !== actor.id) {
        throw new PortalError(
          403,
          'FORBIDDEN',
          'You can only delete client accounts created under your user account.'
        );
      }
    }

    this.db.prepare('DELETE FROM accounts WHERE id = ?').run(targetId);
  }

  listSubmissionsForActor(actor: PortalAccount): AuditSubmission[] {
    if (actor.role === 'admin') {
      const rows = this.db
        .prepare(
          `SELECT s.*,
                  c.full_name AS client_account_name,
                  u.full_name AS assigned_user_name
           FROM submissions s
           LEFT JOIN accounts c ON c.id = s.client_account_id
           LEFT JOIN accounts u ON u.id = s.assigned_user_id
           ORDER BY s.submitted_at DESC`
        )
        .all() as unknown as RawSubmissionRow[];
      return rows.map(mapSubmissionRow);
    }

    if (actor.role === 'user') {
      const rows = this.db
        .prepare(
          `SELECT s.*,
                  c.full_name AS client_account_name,
                  u.full_name AS assigned_user_name
           FROM submissions s
           LEFT JOIN accounts c ON c.id = s.client_account_id
           LEFT JOIN accounts u ON u.id = s.assigned_user_id
           WHERE s.assigned_user_id = ?
           ORDER BY s.submitted_at DESC`
        )
        .all(actor.id) as unknown as RawSubmissionRow[];
      return rows.map(mapSubmissionRow);
    }

    // client -> strictly only their own submissions
    const rows = this.db
      .prepare(
        `SELECT s.*,
                c.full_name AS client_account_name,
                u.full_name AS assigned_user_name
         FROM submissions s
         LEFT JOIN accounts c ON c.id = s.client_account_id
         LEFT JOIN accounts u ON u.id = s.assigned_user_id
         WHERE s.client_account_id = ?
         ORDER BY s.submitted_at DESC`
      )
      .all(actor.id) as unknown as RawSubmissionRow[];
    return rows.map(mapSubmissionRow);
  }

  createSubmission(
    actor: PortalAccount,
    input: {
      id?: string;
      referenceId: string;
      submittedAt?: string;
      clientInfo: ClientInfo;
      notes?: string;
      documents: Record<string, DocumentSlotState>;
    }
  ): AuditSubmission {
    const id = input.id && input.id.trim() ? input.id.trim() : `sub-${crypto.randomUUID()}`;
    const submittedAt = input.submittedAt || new Date().toISOString();
    const referenceId = String(input.referenceId ?? '').trim();
    if (!referenceId) {
      throw new PortalError(400, 'INVALID_SUBMISSION', 'Submission reference ID is required.');
    }

    // Sanitize ephemeral blob: URLs before saving on server
    const sanitizedDocs: Record<string, DocumentSlotState> = {};
    for (const [docId, slot] of Object.entries(input.documents ?? {})) {
      sanitizedDocs[docId] = {
        files: Array.isArray(slot.files)
          ? slot.files.map((f) => ({
              ...f,
              previewUrl:
                f.previewUrl && f.previewUrl.startsWith('blob:')
                  ? undefined
                  : f.previewUrl,
            }))
          : [],
        notApplicable: Boolean(slot.notApplicable),
        reviewStatus: slot.reviewStatus || 'pending',
        auditorNote: slot.auditorNote,
      };
    }

    const clientAccountId = actor.role === 'client' ? actor.id : null;
    const assignedUserId =
      actor.role === 'client'
        ? actor.parentId
        : actor.role === 'user'
          ? actor.id
          : null;

    this.db
      .prepare(
        `INSERT INTO submissions (
          id, reference_id, submitted_at, client_account_id, assigned_user_id,
          client_info_json, notes, documents_json
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(
        id,
        referenceId,
        submittedAt,
        clientAccountId,
        assignedUserId,
        JSON.stringify(input.clientInfo),
        String(input.notes ?? '').trim().slice(0, 4000),
        JSON.stringify(sanitizedDocs)
      );

    const row = this.db
      .prepare(
        `SELECT s.*,
                c.full_name AS client_account_name,
                u.full_name AS assigned_user_name
         FROM submissions s
         LEFT JOIN accounts c ON c.id = s.client_account_id
         LEFT JOIN accounts u ON u.id = s.assigned_user_id
         WHERE s.id = ?
         LIMIT 1`
      )
      .get(id) as RawSubmissionRow | undefined;

    if (!row) {
      throw new PortalError(500, 'SUBMISSION_FAILED', 'Could not save submission.');
    }
    return mapSubmissionRow(row);
  }

  updateDocumentReview(
    actor: PortalAccount,
    submissionId: string,
    docId: string,
    status: AuditorReviewStatus,
    note?: string
  ): AuditSubmission {
    if (actor.role === 'client') {
      throw new PortalError(403, 'FORBIDDEN', 'Clients cannot change auditor review status.');
    }

    if (!['pending', 'verified', 'reupload_requested'].includes(status)) {
      throw new PortalError(400, 'INVALID_STATUS', 'Invalid document review status.');
    }

    const row = this.db
      .prepare('SELECT * FROM submissions WHERE id = ? LIMIT 1')
      .get(submissionId) as RawSubmissionRow | undefined;

    if (!row) {
      throw new PortalError(404, 'SUBMISSION_NOT_FOUND', 'Submission not found.');
    }

    if (actor.role === 'user' && row.assigned_user_id !== actor.id) {
      throw new PortalError(
        403,
        'FORBIDDEN',
        'You can only review submissions from your own clients.'
      );
    }

    const docs = JSON.parse(row.documents_json) as Record<string, DocumentSlotState>;
    const existingSlot = docs[docId] ?? {
      files: [],
      notApplicable: false,
      reviewStatus: 'pending' as AuditorReviewStatus,
    };

    docs[docId] = {
      ...existingSlot,
      reviewStatus: status,
      auditorNote:
        status === 'reupload_requested'
          ? String(note ?? existingSlot.auditorNote ?? '').slice(0, 1000)
          : undefined,
    };

    this.db
      .prepare('UPDATE submissions SET documents_json = ? WHERE id = ?')
      .run(JSON.stringify(docs), submissionId);

    const updated = this.db
      .prepare(
        `SELECT s.*,
                c.full_name AS client_account_name,
                u.full_name AS assigned_user_name
         FROM submissions s
         LEFT JOIN accounts c ON c.id = s.client_account_id
         LEFT JOIN accounts u ON u.id = s.assigned_user_id
         WHERE s.id = ?
         LIMIT 1`
      )
      .get(submissionId) as RawSubmissionRow | undefined;

    if (!updated) {
      throw new PortalError(500, 'UPDATE_FAILED', 'Could not update review status.');
    }
    return mapSubmissionRow(updated);
  }
}
