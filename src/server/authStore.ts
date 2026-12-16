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
} from '../types/audit';

export const SESSION_TTL_MS = 1000 * 60 * 60 * 12; // 12 hours

export class PortalError extends Error {
  status: number;
  code: string;

  constructor(status: number, code: string, message: string) {
    super(message);
    this.name = 'PortalError';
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
  jti: string;
  iat: number;
  exp: number;
}

export interface ManagedPasswordResetResult {
  id: string;
  fullName: string;
  username: string;
  role: AccountRole;
  parentName: string | null;
  phone: string;
  newPassword: string;
}

interface AccountRow {
  id: string;
  username: string;
  password_hash: string;
  full_name: string;
  role: AccountRole;
  parent_id: string | null;
  phone: string | null;
  cr_number: string | null;
  active: number;
  token_version: number;
  created_at: string;
  last_login_at: string | null;
  login_count: number | null;
  password_updated_at: string | null;
  parent_name?: string | null;
}

interface SubmissionRow {
  id: string;
  reference_id: string;
  submitted_at: string;
  client_account_id: string | null;
  client_account_name: string | null;
  assigned_user_id: string | null;
  assigned_user_name: string | null;
  client_info_json: string;
  notes: string;
  documents_json: string;
}

// ---------------------------------------------------------------------------
// Path Safety, Validation & Crypto Helpers
// ---------------------------------------------------------------------------

/**
 * Safely resolves the SQLite database path.
 * Rejects accidental non-path strings (e.g., stray numeric secrets like "789")
 * and defaults cleanly to <cwd>/data/portal.sqlite.
 */
export function resolveDatabasePath(
  rawEnvPath: string | undefined,
  cwd: string = process.cwd()
): string {
  const defaultPath = path.resolve(cwd, 'data', 'portal.sqlite');
  const trimmed = (rawEnvPath ?? '').trim();
  if (!trimmed) return defaultPath;
  if (trimmed === ':memory:') return ':memory:';

  const looksLikeDbPath =
    trimmed.includes('/') ||
    trimmed.includes('\\') ||
    /\.(sqlite|sqlite3|db)$/i.test(trimmed);

  if (!looksLikeDbPath) {
    return defaultPath;
  }

  return path.isAbsolute(trimmed) ? trimmed : path.resolve(cwd, trimmed);
}

export function normalizeUsername(raw: string): string {
  return String(raw ?? '').trim().toLowerCase();
}

export function validateUsername(raw: string): string {
  const normalized = normalizeUsername(raw);
  if (!/^[a-z0-9][a-z0-9._-]{2,31}$/.test(normalized)) {
    throw new PortalError(
      400,
      'INVALID_USERNAME',
      'Username must be 3–32 characters using letters, numbers, dots, underscores, or hyphens.'
    );
  }
  return normalized;
}

export function validatePassword(raw: string): string {
  const value = String(raw ?? '');
  if (value.length < 8 || value.length > 128) {
    throw new PortalError(
      400,
      'WEAK_PASSWORD',
      'Password must be at least 8 characters and include both letters and numbers.'
    );
  }
  if (!/[A-Za-z]/.test(value) || !/[0-9]/.test(value)) {
    throw new PortalError(
      400,
      'WEAK_PASSWORD',
      'Password must be at least 8 characters and include both letters and numbers.'
    );
  }
  return value;
}

export function validateFullName(raw: string): string {
  const trimmed = String(raw ?? '').trim();
  if (trimmed.length < 2 || trimmed.length > 100) {
    throw new PortalError(
      400,
      'INVALID_FULL_NAME',
      'Full name must be between 2 and 100 characters.'
    );
  }
  return trimmed;
}

export function generateStrongPassword(): string {
  const upper = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
  const lower = 'abcdefghjkmnpqrstuvwxyz';
  const digits = '23456789';
  const all = upper + lower + digits;

  const pick = (pool: string): string => pool[crypto.randomInt(0, pool.length)];

  // Guarantee uppercase, lowercase, and digits across 12 readable characters
  const chars: string[] = [
    pick(upper),
    pick(upper),
    pick(lower),
    pick(lower),
    pick(digits),
    pick(digits),
  ];
  while (chars.length < 12) {
    chars.push(pick(all));
  }
  for (let i = chars.length - 1; i > 0; i--) {
    const j = crypto.randomInt(0, i + 1);
    const tmp = chars[i];
    chars[i] = chars[j];
    chars[j] = tmp;
  }
  return `${chars.slice(0, 4).join('')}-${chars.slice(4, 8).join('')}-${chars.slice(8, 12).join('')}`;
}

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `scrypt$${salt}$${derived}`;
}

export function verifyPassword(password: string, storedHash: string): boolean {
  if (!storedHash || !storedHash.startsWith('scrypt$')) return false;
  const parts = storedHash.split('$');
  if (parts.length !== 3) return false;
  const [, salt, hexKey] = parts;
  if (!salt || !hexKey) return false;
  try {
    const expected = Buffer.from(hexKey, 'hex');
    const actual = crypto.scryptSync(password, salt, expected.length);
    if (expected.length !== actual.length) return false;
    return crypto.timingSafeEqual(expected, actual);
  } catch {
    return false;
  }
}

export function timingSafeStringEqual(a: string, b: string): boolean {
  const bufA = Buffer.from(a, 'utf8');
  const bufB = Buffer.from(b, 'utf8');
  if (bufA.length !== bufB.length) {
    crypto.timingSafeEqual(bufA, bufA);
    return false;
  }
  return crypto.timingSafeEqual(bufA, bufB);
}

export function createSessionToken(
  input: {
    accountId: string;
    role: AccountRole;
    tokenVersion: number;
    jti: string;
  },
  secret: string,
  ttlMs: number = SESSION_TTL_MS
): string {
  const now = Date.now();
  const payload: SessionTokenPayload = {
    accountId: input.accountId,
    role: input.role,
    tokenVersion: input.tokenVersion,
    jti: input.jti,
    iat: now,
    exp: now + ttlMs,
  };
  const encoded = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sig = crypto.createHmac('sha256', secret).update(encoded).digest('base64url');
  return `${encoded}.${sig}`;
}

export function verifySessionToken(
  token: string,
  secret: string
): SessionTokenPayload | null {
  if (!token || typeof token !== 'string') return null;
  const dotIdx = token.indexOf('.');
  if (dotIdx <= 0) return null;
  const encoded = token.slice(0, dotIdx);
  const sig = token.slice(dotIdx + 1);
  if (!encoded || !sig || sig.includes('.')) return null;

  const expectedSig = crypto
    .createHmac('sha256', secret)
    .update(encoded)
    .digest('base64url');

  if (!timingSafeStringEqual(sig, expectedSig)) return null;

  try {
    const parsed = JSON.parse(
      Buffer.from(encoded, 'base64url').toString('utf8')
    ) as Partial<SessionTokenPayload>;
    if (
      typeof parsed.accountId !== 'string' ||
      typeof parsed.role !== 'string' ||
      typeof parsed.tokenVersion !== 'number' ||
      typeof parsed.jti !== 'string' ||
      typeof parsed.exp !== 'number'
    ) {
      return null;
    }
    if (Date.now() >= parsed.exp) return null;
    return parsed as SessionTokenPayload;
  } catch {
    return null;
  }
}

// ---------------------------------------------------------------------------
// Login Rate Limiter
// ---------------------------------------------------------------------------

interface RateLimitEntry {
  count: number;
  firstFailureAt: number;
  blockedUntil: number;
}

export class LoginRateLimiter {
  private readonly maxAttempts: number;
  private readonly windowMs: number;
  private readonly entries = new Map<string, RateLimitEntry>();

  constructor(maxAttempts = 8, windowMs = 1000 * 60 * 10) {
    this.maxAttempts = maxAttempts;
    this.windowMs = windowMs;
  }

  check(key: string, now = Date.now()): { allowed: boolean; retryAfterSeconds: number } {
    const entry = this.entries.get(key);
    if (!entry) return { allowed: true, retryAfterSeconds: 0 };

    if (entry.blockedUntil > now) {
      return {
        allowed: false,
        retryAfterSeconds: Math.max(1, Math.ceil((entry.blockedUntil - now) / 1000)),
      };
    }

    if (now - entry.firstFailureAt > this.windowMs) {
      this.entries.delete(key);
    }

    return { allowed: true, retryAfterSeconds: 0 };
  }

  recordFailure(key: string, now = Date.now()): void {
    const existing = this.entries.get(key);
    if (!existing || now - existing.firstFailureAt > this.windowMs) {
      const count = 1;
      this.entries.set(key, {
        count,
        firstFailureAt: now,
        blockedUntil: count >= this.maxAttempts ? now + this.windowMs : 0,
      });
      return;
    }
    const nextCount = existing.count + 1;
    this.entries.set(key, {
      count: nextCount,
      firstFailureAt: existing.firstFailureAt,
      blockedUntil: nextCount >= this.maxAttempts ? now + this.windowMs : 0,
    });
  }

  reset(key: string): void {
    this.entries.delete(key);
  }

  clearForUsername(username: string): void {
    const normalized = normalizeUsername(username);
    if (!normalized) return;
    const suffix = `:${normalized}`;
    for (const key of Array.from(this.entries.keys())) {
      if (key.endsWith(suffix)) {
        this.entries.delete(key);
      }
    }
  }
}

// ---------------------------------------------------------------------------
// SQLite Store
// ---------------------------------------------------------------------------

function mapAccountRow(row: AccountRow): PortalAccount {
  return {
    id: row.id,
    username: row.username,
    fullName: row.full_name,
    role: row.role,
    parentId: row.parent_id ?? null,
    parentName: row.parent_name ?? null,
    phone: row.phone ?? '',
    crNumber: row.cr_number ?? '',
    active: row.active === 1,
    createdAt: row.created_at,
    lastLoginAt: row.last_login_at ?? null,
    loginCount: typeof row.login_count === 'number' ? row.login_count : 0,
    passwordUpdatedAt: row.password_updated_at ?? null,
  };
}

function mapSubmissionRow(row: SubmissionRow): AuditSubmission {
  let clientInfo: ClientInfo;
  let documents: Record<string, DocumentSlotState>;
  try {
    clientInfo = JSON.parse(row.client_info_json) as ClientInfo;
  } catch {
    clientInfo = {
      companyName: '',
      crNumber: '',
      contactPerson: '',
      mobileNumber: '',
      financialYear: 'FY 2026',
    };
  }
  try {
    documents = JSON.parse(row.documents_json) as Record<string, DocumentSlotState>;
  } catch {
    documents = {};
  }
  return {
    id: row.id,
    referenceId: row.reference_id,
    submittedAt: row.submitted_at,
    clientInfo,
    notes: row.notes ?? '',
    documents,
    clientAccountId: row.client_account_id ?? null,
    clientAccountName: row.client_account_name ?? null,
    assignedUserId: row.assigned_user_id ?? null,
    assignedUserName: row.assigned_user_name ?? null,
  };
}

export class PortalDatabase {
  private readonly db: DatabaseSync;

  constructor(dbPath: string) {
    if (dbPath !== ':memory:') {
      const dir = path.dirname(dbPath);
      if (!fs.existsSync(dir)) {
        fs.mkdirSync(dir, { recursive: true });
      }
    }
    this.db = new DatabaseSync(dbPath);
    // Atomic single-file journal mode so every committed account/password change
    // flushes immediately to disk with zero WAL sidecar loss across restarts.
    this.db.exec(`
      PRAGMA journal_mode = DELETE;
      PRAGMA synchronous = FULL;
      PRAGMA busy_timeout = 5000;
      PRAGMA foreign_keys = ON;
    `);
    this.initSchema();
  }

  private initSchema(): void {
    this.db.exec(`
      CREATE TABLE IF NOT EXISTS accounts (
        id TEXT PRIMARY KEY,
        username TEXT NOT NULL UNIQUE COLLATE NOCASE,
        password_hash TEXT NOT NULL,
        full_name TEXT NOT NULL,
        role TEXT NOT NULL CHECK (role IN ('admin', 'user', 'client')),
        parent_id TEXT REFERENCES accounts(id) ON DELETE SET NULL,
        phone TEXT DEFAULT '',
        cr_number TEXT DEFAULT '',
        active INTEGER NOT NULL DEFAULT 1,
        token_version INTEGER NOT NULL DEFAULT 1,
        created_at TEXT NOT NULL,
        last_login_at TEXT,
        login_count INTEGER NOT NULL DEFAULT 0,
        password_updated_at TEXT
      );

      CREATE TABLE IF NOT EXISTS sessions (
        id TEXT PRIMARY KEY,
        account_id TEXT NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
        created_at TEXT NOT NULL,
        last_seen_at TEXT NOT NULL,
        expires_at TEXT NOT NULL,
        revoked_at TEXT
      );

      CREATE INDEX IF NOT EXISTS idx_sessions_account ON sessions(account_id);
      CREATE INDEX IF NOT EXISTS idx_accounts_parent ON accounts(parent_id);
      CREATE INDEX IF NOT EXISTS idx_accounts_role ON accounts(role);

      CREATE TABLE IF NOT EXISTS submissions (
        id TEXT PRIMARY KEY,
        reference_id TEXT NOT NULL,
        submitted_at TEXT NOT NULL,
        client_account_id TEXT REFERENCES accounts(id) ON DELETE SET NULL,
        client_account_name TEXT,
        assigned_user_id TEXT REFERENCES accounts(id) ON DELETE SET NULL,
        assigned_user_name TEXT,
        client_info_json TEXT NOT NULL,
        notes TEXT NOT NULL DEFAULT '',
        documents_json TEXT NOT NULL
      );

      CREATE INDEX IF NOT EXISTS idx_submissions_client ON submissions(client_account_id);
      CREATE INDEX IF NOT EXISTS idx_submissions_user ON submissions(assigned_user_id);
    `);
    this.ensureAccountAuditColumns();
  }

  private ensureAccountAuditColumns(): void {
    const columns = this.db
      .prepare('PRAGMA table_info(accounts)')
      .all() as Array<{ name: string }>;
    const existing = new Set(columns.map((c) => c.name));
    if (!existing.has('last_login_at')) {
      this.db.exec('ALTER TABLE accounts ADD COLUMN last_login_at TEXT');
    }
    if (!existing.has('login_count')) {
      this.db.exec('ALTER TABLE accounts ADD COLUMN login_count INTEGER NOT NULL DEFAULT 0');
    }
    if (!existing.has('password_updated_at')) {
      this.db.exec('ALTER TABLE accounts ADD COLUMN password_updated_at TEXT');
    }
  }

  close(): void {
    this.db.close();
  }

  // -------------------------------------------------------------------------
  // Per-Session Lifecycle
  // -------------------------------------------------------------------------

  createSession(
    accountId: string,
    ttlMs: number = SESSION_TTL_MS
  ): { jti: string; exp: number } {
    const nowMs = Date.now();
    const nowIso = new Date(nowMs).toISOString();
    const exp = nowMs + ttlMs;
    const expIso = new Date(exp).toISOString();
    const jti = `ses-${crypto.randomUUID()}`;

    this.db
      .prepare(
        'DELETE FROM sessions WHERE account_id = ? AND (revoked_at IS NOT NULL OR expires_at <= ?)'
      )
      .run(accountId, nowIso);

    this.db
      .prepare(
        `INSERT INTO sessions (id, account_id, created_at, last_seen_at, expires_at, revoked_at)
         VALUES (?, ?, ?, ?, ?, NULL)`
      )
      .run(jti, accountId, nowIso, nowIso, expIso);

    return { jti, exp };
  }

  isSessionActive(jti: string, accountId: string): boolean {
    if (!jti || !accountId) return false;
    const nowIso = new Date().toISOString();
    const row = this.db
      .prepare(
        `SELECT id FROM sessions
         WHERE id = ? AND account_id = ? AND revoked_at IS NULL AND expires_at > ?
         LIMIT 1`
      )
      .get(jti, accountId, nowIso) as { id: string } | undefined;

    if (!row) return false;

    this.db
      .prepare('UPDATE sessions SET last_seen_at = ? WHERE id = ?')
      .run(nowIso, jti);

    return true;
  }

  revokeSession(jti: string): void {
    if (!jti) return;
    const nowIso = new Date().toISOString();
    this.db
      .prepare('UPDATE sessions SET revoked_at = ? WHERE id = ? AND revoked_at IS NULL')
      .run(nowIso, jti);
  }

  revokeSessions(accountId: string): void {
    this.db
      .prepare('UPDATE accounts SET token_version = token_version + 1 WHERE id = ?')
      .run(accountId);
    this.db.prepare('DELETE FROM sessions WHERE account_id = ?').run(accountId);
  }

  // -------------------------------------------------------------------------
  // Admin Bootstrap & Authentication
  // -------------------------------------------------------------------------

  hasAdmin(envConfig?: EnvAdminConfig): boolean {
    if (envConfig?.password && envConfig.password.trim().length > 0) {
      return true;
    }
    const row = this.db
      .prepare("SELECT id FROM accounts WHERE role = 'admin' LIMIT 1")
      .get() as { id: string } | undefined;
    return Boolean(row);
  }

  ensureEnvAdmin(envConfig?: EnvAdminConfig): PortalAccount | null {
    const envPass = (envConfig?.password ?? '').trim();
    if (!envPass) return null;
    const envUser = normalizeUsername(envConfig?.username || 'admin');

    const existingAdmin = this.db
      .prepare("SELECT * FROM accounts WHERE role = 'admin' LIMIT 1")
      .get() as AccountRow | undefined;

    if (existingAdmin) {
      if (existingAdmin.username !== envUser) {
        const conflict = this.db
          .prepare('SELECT id FROM accounts WHERE username = ? AND id != ?')
          .get(envUser, existingAdmin.id);
        if (!conflict) {
          this.db
            .prepare('UPDATE accounts SET username = ? WHERE id = ?')
            .run(envUser, existingAdmin.id);
          existingAdmin.username = envUser;
        }
      }
      return mapAccountRow(existingAdmin);
    }

    const id = `adm-${crypto.randomUUID()}`;
    const now = new Date().toISOString();
    const hashed = hashPassword(envPass);
    this.db
      .prepare(
        `INSERT INTO accounts (id, username, password_hash, full_name, role, parent_id, phone, cr_number, active, token_version, created_at, password_updated_at)
         VALUES (?, ?, ?, ?, 'admin', NULL, '', '', 1, 1, ?, ?)`
      )
      .run(id, envUser, hashed, 'Portal Administrator', now, now);

    return this.getAccountById(id);
  }

  claimInitialAdmin(
    input: { fullName: string; username: string; password: string; phone?: string },
    envConfig?: EnvAdminConfig
  ): { account: PortalAccount; tokenVersion: number } {
    if (this.hasAdmin(envConfig)) {
      throw new PortalError(
        409,
        'ADMIN_ALREADY_EXISTS',
        'An administrator account has already been configured.'
      );
    }

    const fullName = validateFullName(input.fullName);
    const username = validateUsername(input.username);
    const password = validatePassword(input.password);
    const phone = String(input.phone ?? '').trim().slice(0, 40);

    const existing = this.db
      .prepare('SELECT id FROM accounts WHERE username = ?')
      .get(username);
    if (existing) {
      throw new PortalError(409, 'USERNAME_TAKEN', 'This username is already taken.');
    }

    const id = `adm-${crypto.randomUUID()}`;
    const now = new Date().toISOString();
    const hash = hashPassword(password);

    this.db
      .prepare(
        `INSERT INTO accounts (id, username, password_hash, full_name, role, parent_id, phone, cr_number, active, token_version, created_at, password_updated_at)
         VALUES (?, ?, ?, ?, 'admin', NULL, ?, '', 1, 1, ?, ?)`
      )
      .run(id, username, hash, fullName, phone, now, now);

    const created = this.getAccountWithVersion(id);
    if (!created) {
      throw new PortalError(500, 'INTERNAL_ERROR', 'Failed to create admin account.');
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

    const envPass = (envConfig?.password ?? '').trim();
    const envUser = normalizeUsername(envConfig?.username || 'admin');

    if (envPass && username === envUser) {
      this.ensureEnvAdmin(envConfig);
    }

    const row = this.db
      .prepare(
        `SELECT a.*, p.full_name AS parent_name
         FROM accounts a
         LEFT JOIN accounts p ON p.id = a.parent_id
         WHERE a.username = ?
         LIMIT 1`
      )
      .get(username) as AccountRow | undefined;

    if (!row || row.active !== 1) return null;

    let valid = false;
    if (row.role === 'admin' && envPass) {
      // Environment ADMIN_PASSWORD strictly overrides claimed fallback hash
      valid = timingSafeStringEqual(password, envPass);
    } else {
      valid = verifyPassword(password, row.password_hash);
    }

    if (!valid) return null;

    const nowIso = new Date().toISOString();
    this.db
      .prepare(
        `UPDATE accounts
         SET last_login_at = ?, login_count = COALESCE(login_count, 0) + 1
         WHERE id = ?`
      )
      .run(nowIso, row.id);

    const updatedRow: AccountRow = {
      ...row,
      last_login_at: nowIso,
      login_count: (row.login_count ?? 0) + 1,
    };

    return {
      account: mapAccountRow(updatedRow),
      tokenVersion: updatedRow.token_version,
    };
  }

  getAccountById(id: string): PortalAccount | null {
    const row = this.db
      .prepare(
        `SELECT a.*, p.full_name AS parent_name
         FROM accounts a
         LEFT JOIN accounts p ON p.id = a.parent_id
         WHERE a.id = ?
         LIMIT 1`
      )
      .get(id) as AccountRow | undefined;
    return row ? mapAccountRow(row) : null;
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
      .get(id) as AccountRow | undefined;
    if (!row) return null;
    return {
      account: mapAccountRow(row),
      tokenVersion: row.token_version,
    };
  }

  // -------------------------------------------------------------------------
  // Account Hierarchy CRUD (Admin -> Staff User -> Client)
  // -------------------------------------------------------------------------

  listAccountsForActor(actor: PortalAccount): PortalAccount[] {
    if (actor.role === 'admin') {
      const rows = this.db
        .prepare(
          `SELECT a.*, p.full_name AS parent_name
           FROM accounts a
           LEFT JOIN accounts p ON p.id = a.parent_id
           ORDER BY CASE a.role WHEN 'admin' THEN 0 WHEN 'user' THEN 1 ELSE 2 END, a.created_at DESC`
        )
        .all() as unknown as AccountRow[];
      return rows.map(mapAccountRow);
    }

    if (actor.role === 'user') {
      const rows = this.db
        .prepare(
          `SELECT a.*, p.full_name AS parent_name
           FROM accounts a
           LEFT JOIN accounts p ON p.id = a.parent_id
           WHERE a.role = 'client' AND a.parent_id = ?
           ORDER BY a.created_at DESC`
        )
        .all(actor.id) as unknown as AccountRow[];
      return rows.map(mapAccountRow);
    }

    throw new PortalError(403, 'FORBIDDEN', 'Clients cannot list accounts.');
  }

  createAccount(
    actor: PortalAccount,
    input: {
      fullName: string;
      username: string;
      password: string;
      role?: AccountRole;
      parentId?: string | null;
      phone?: string;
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
    const crNumber = String(input.crNumber ?? '').trim().slice(0, 40);

    let targetRole: AccountRole;
    let targetParentId: string;

    if (actor.role === 'admin') {
      targetRole = input.role === 'client' ? 'client' : 'user';
      if (targetRole === 'user') {
        targetParentId = actor.id;
      } else {
        const requestedParent = (input.parentId ?? '').trim();
        if (!requestedParent || requestedParent === actor.id) {
          targetParentId = actor.id;
        } else {
          const parentRow = this.db
            .prepare("SELECT id, role FROM accounts WHERE id = ? AND role IN ('admin', 'user')")
            .get(requestedParent) as { id: string; role: AccountRole } | undefined;
          if (!parentRow) {
            throw new PortalError(400, 'INVALID_PARENT', 'Assigned staff user was not found.');
          }
          targetParentId = parentRow.id;
        }
      }
    } else {
      // Staff User: strictly force role = 'client' and parentId = actor.id
      targetRole = 'client';
      targetParentId = actor.id;
    }

    const existing = this.db
      .prepare('SELECT id FROM accounts WHERE username = ?')
      .get(username);
    if (existing) {
      throw new PortalError(409, 'USERNAME_TAKEN', 'This username is already taken.');
    }

    const prefix = targetRole === 'user' ? 'usr' : 'cli';
    const id = `${prefix}-${crypto.randomUUID()}`;
    const now = new Date().toISOString();
    const hash = hashPassword(password);

    this.db
      .prepare(
        `INSERT INTO accounts (id, username, password_hash, full_name, role, parent_id, phone, cr_number, active, token_version, created_at, password_updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1, 1, ?, ?)`
      )
      .run(id, username, hash, fullName, targetRole, targetParentId, phone, crNumber, now, now);

    const created = this.getAccountById(id);
    if (!created) {
      throw new PortalError(500, 'INTERNAL_ERROR', 'Failed to load created account.');
    }
    return created;
  }

  updateAccount(
    actor: PortalAccount,
    targetId: string,
    patch: {
      fullName?: string;
      username?: string;
      password?: string;
      phone?: string;
      crNumber?: string;
      active?: boolean;
      parentId?: string | null;
    }
  ): PortalAccount {
    if (actor.role === 'client') {
      throw new PortalError(403, 'FORBIDDEN', 'Clients cannot edit accounts.');
    }

    const target = this.db
      .prepare('SELECT * FROM accounts WHERE id = ? LIMIT 1')
      .get(targetId) as AccountRow | undefined;

    if (!target) {
      throw new PortalError(404, 'NOT_FOUND', 'Account not found.');
    }

    if (target.role === 'admin') {
      throw new PortalError(
        403,
        'FORBIDDEN',
        'Use Admin Profile or Change Password to update the administrator account.'
      );
    }

    if (actor.role === 'user') {
      if (target.role !== 'client' || target.parent_id !== actor.id) {
        throw new PortalError(
          403,
          'FORBIDDEN',
          'You can only manage your own clients.'
        );
      }
      if (patch.username !== undefined || patch.parentId !== undefined) {
        throw new PortalError(
          403,
          'FORBIDDEN',
          'Only the administrator can change usernames or reassign clients.'
        );
      }
    }

    const updates: string[] = [];
    const params: Array<string | number | null> = [];
    let shouldRevoke = false;

    if (patch.fullName !== undefined) {
      const fullName = validateFullName(patch.fullName);
      updates.push('full_name = ?');
      params.push(fullName);
    }

    if (patch.username !== undefined) {
      const username = validateUsername(patch.username);
      if (username !== target.username) {
        const conflict = this.db
          .prepare('SELECT id FROM accounts WHERE username = ? AND id != ?')
          .get(username, target.id);
        if (conflict) {
          throw new PortalError(409, 'USERNAME_TAKEN', 'This username is already taken.');
        }
        updates.push('username = ?');
        params.push(username);
        shouldRevoke = true;
      }
    }

    if (patch.password !== undefined && patch.password !== '') {
      const password = validatePassword(patch.password);
      updates.push('password_hash = ?');
      params.push(hashPassword(password));
      updates.push('password_updated_at = ?');
      params.push(new Date().toISOString());
      shouldRevoke = true;
    }

    if (patch.phone !== undefined) {
      updates.push('phone = ?');
      params.push(String(patch.phone).trim().slice(0, 40));
    }

    if (patch.crNumber !== undefined) {
      updates.push('cr_number = ?');
      params.push(String(patch.crNumber).trim().slice(0, 40));
    }

    if (patch.active !== undefined) {
      const activeInt = patch.active ? 1 : 0;
      updates.push('active = ?');
      params.push(activeInt);
      if (!patch.active) {
        shouldRevoke = true;
      }
    }

    if (patch.parentId !== undefined && target.role === 'client') {
      const requestedParent = (patch.parentId ?? '').trim();
      const nextParentId = requestedParent || actor.id;
      const parentRow = this.db
        .prepare("SELECT id FROM accounts WHERE id = ? AND role IN ('admin', 'user')")
        .get(nextParentId) as { id: string } | undefined;
      if (!parentRow) {
        throw new PortalError(400, 'INVALID_PARENT', 'Assigned staff user was not found.');
      }
      updates.push('parent_id = ?');
      params.push(parentRow.id);
    }

    if (shouldRevoke) {
      updates.push('token_version = token_version + 1');
    }

    if (updates.length > 0) {
      params.push(target.id);
      this.db
        .prepare(`UPDATE accounts SET ${updates.join(', ')} WHERE id = ?`)
        .run(...params);
    }

    if (shouldRevoke) {
      this.db.prepare('DELETE FROM sessions WHERE account_id = ?').run(target.id);
    }

    const updated = this.getAccountById(target.id);
    if (!updated) {
      throw new PortalError(404, 'NOT_FOUND', 'Account not found after update.');
    }
    return updated;
  }

  deleteAccount(actor: PortalAccount, targetId: string): { deletedIds: string[] } {
    if (actor.role === 'client') {
      throw new PortalError(403, 'FORBIDDEN', 'Clients cannot remove accounts.');
    }

    const target = this.db
      .prepare('SELECT * FROM accounts WHERE id = ? LIMIT 1')
      .get(targetId) as AccountRow | undefined;

    if (!target) {
      throw new PortalError(404, 'NOT_FOUND', 'Account not found.');
    }

    if (target.role === 'admin' || target.id === actor.id) {
      throw new PortalError(
        403,
        'FORBIDDEN',
        'The primary administrator account cannot be deleted.'
      );
    }

    if (actor.role === 'user') {
      if (target.role !== 'client' || target.parent_id !== actor.id) {
        throw new PortalError(
          403,
          'FORBIDDEN',
          'You can only remove your own clients.'
        );
      }
    }

    const deletedIds: string[] = [target.id];

    if (target.role === 'user') {
      // Remove child clients owned by this Staff User while preserving historical submissions
      const childClients = this.db
        .prepare("SELECT id FROM accounts WHERE role = 'client' AND parent_id = ?")
        .all(target.id) as Array<{ id: string }>;

      for (const child of childClients) {
        deletedIds.push(child.id);
        this.db.prepare('DELETE FROM sessions WHERE account_id = ?').run(child.id);
        this.db.prepare('DELETE FROM accounts WHERE id = ?').run(child.id);
      }
    }

    this.db.prepare('DELETE FROM sessions WHERE account_id = ?').run(target.id);
    this.db.prepare('DELETE FROM accounts WHERE id = ?').run(target.id);

    return { deletedIds };
  }

  // -------------------------------------------------------------------------
  // Self-Service Password, Admin Profile & Bulk Password Rotation
  // -------------------------------------------------------------------------

  changeOwnPassword(
    accountId: string,
    currentPassword: string,
    newPassword: string,
    envConfig?: EnvAdminConfig
  ): { account: PortalAccount; tokenVersion: number } {
    const row = this.db
      .prepare('SELECT * FROM accounts WHERE id = ? LIMIT 1')
      .get(accountId) as AccountRow | undefined;
    if (!row) {
      throw new PortalError(404, 'NOT_FOUND', 'Account not found.');
    }

    const envPass = (envConfig?.password ?? '').trim();
    if (row.role === 'admin' && envPass) {
      throw new PortalError(
        400,
        'ENV_ADMIN_LOCKED',
        'Admin password is managed by the ADMIN_PASSWORD environment variable.'
      );
    }

    if (!verifyPassword(String(currentPassword ?? ''), row.password_hash)) {
      throw new PortalError(
        401,
        'CURRENT_PASSWORD_INVALID',
        'Current password is incorrect.'
      );
    }

    const validatedNew = validatePassword(newPassword);
    const now = new Date().toISOString();
    const nextHash = hashPassword(validatedNew);

    this.db
      .prepare(
        `UPDATE accounts
         SET password_hash = ?, password_updated_at = ?, token_version = token_version + 1
         WHERE id = ?`
      )
      .run(nextHash, now, row.id);
    this.db.prepare('DELETE FROM sessions WHERE account_id = ?').run(row.id);

    const updated = this.getAccountWithVersion(row.id);
    if (!updated) {
      throw new PortalError(500, 'INTERNAL_ERROR', 'Failed to update password.');
    }
    return updated;
  }

  updateOwnProfile(
    accountId: string,
    input: {
      currentPassword: string;
      fullName: string;
      username: string;
      phone?: string;
    },
    envConfig?: EnvAdminConfig
  ): { account: PortalAccount; tokenVersion: number } {
    const row = this.db
      .prepare('SELECT * FROM accounts WHERE id = ? LIMIT 1')
      .get(accountId) as AccountRow | undefined;
    if (!row || row.role !== 'admin') {
      throw new PortalError(403, 'FORBIDDEN', 'Only the administrator can update the admin profile.');
    }

    const envPass = (envConfig?.password ?? '').trim();
    const passValid = envPass
      ? timingSafeStringEqual(String(input.currentPassword ?? ''), envPass)
      : verifyPassword(String(input.currentPassword ?? ''), row.password_hash);

    if (!passValid) {
      throw new PortalError(
        401,
        'CURRENT_PASSWORD_INVALID',
        'Current password is incorrect.'
      );
    }

    const fullName = validateFullName(input.fullName);
    const username = validateUsername(input.username);
    const phone = String(input.phone ?? '').trim().slice(0, 40);

    if (username !== row.username) {
      if (envPass) {
        throw new PortalError(
          400,
          'ENV_ADMIN_LOCKED',
          'Admin username is managed by environment configuration.'
        );
      }
      const conflict = this.db
        .prepare('SELECT id FROM accounts WHERE username = ? AND id != ?')
        .get(username, row.id);
      if (conflict) {
        throw new PortalError(409, 'USERNAME_TAKEN', 'This username is already taken.');
      }
    }

    this.db
      .prepare(
        `UPDATE accounts
         SET full_name = ?, username = ?, phone = ?, token_version = token_version + 1
         WHERE id = ?`
      )
      .run(fullName, username, phone, row.id);
    this.db.prepare('DELETE FROM sessions WHERE account_id = ?').run(row.id);

    const updated = this.getAccountWithVersion(row.id);
    if (!updated) {
      throw new PortalError(500, 'INTERNAL_ERROR', 'Failed to update admin profile.');
    }
    return updated;
  }

  resetAllManagedPasswords(
    actor: PortalAccount,
    currentAdminPassword: string,
    envConfig?: EnvAdminConfig
  ): ManagedPasswordResetResult[] {
    if (actor.role !== 'admin') {
      throw new PortalError(403, 'FORBIDDEN', 'Only the administrator can reset all passwords.');
    }

    const adminRow = this.db
      .prepare('SELECT * FROM accounts WHERE id = ? LIMIT 1')
      .get(actor.id) as AccountRow | undefined;
    if (!adminRow) {
      throw new PortalError(404, 'NOT_FOUND', 'Admin account not found.');
    }

    const envPass = (envConfig?.password ?? '').trim();
    const verified = envPass
      ? timingSafeStringEqual(String(currentAdminPassword ?? ''), envPass)
      : verifyPassword(String(currentAdminPassword ?? ''), adminRow.password_hash);

    if (!verified) {
      throw new PortalError(
        401,
        'CURRENT_PASSWORD_INVALID',
        'Current administrator password is incorrect.'
      );
    }

    const targets = this.db
      .prepare(
        `SELECT a.*, p.full_name AS parent_name
         FROM accounts a
         LEFT JOIN accounts p ON p.id = a.parent_id
         WHERE a.role IN ('user', 'client')
         ORDER BY CASE a.role WHEN 'user' THEN 0 ELSE 1 END, a.created_at ASC`
      )
      .all() as unknown as AccountRow[];

    const now = new Date().toISOString();
    const results: ManagedPasswordResetResult[] = [];
    const updateStmt = this.db.prepare(
      `UPDATE accounts
       SET password_hash = ?, password_updated_at = ?, token_version = token_version + 1
       WHERE id = ?`
    );
    const clearSessionsStmt = this.db.prepare('DELETE FROM sessions WHERE account_id = ?');

    for (const target of targets) {
      const newPassword = generateStrongPassword();
      const hashed = hashPassword(newPassword);
      updateStmt.run(hashed, now, target.id);
      clearSessionsStmt.run(target.id);
      results.push({
        id: target.id,
        fullName: target.full_name,
        username: target.username,
        role: target.role,
        parentName: target.parent_name ?? null,
        phone: target.phone ?? '',
        newPassword,
      });
    }

    return results;
  }

  // -------------------------------------------------------------------------
  // Audit Submissions (Scoped by Client -> Parent Staff User -> Admin)
  // -------------------------------------------------------------------------

  createSubmission(
    actor: PortalAccount,
    input: {
      referenceId: string;
      clientInfo: ClientInfo;
      notes: string;
      documents: Record<string, DocumentSlotState>;
    }
  ): AuditSubmission {
    const id = `sub-${crypto.randomUUID()}`;
    const submittedAt = new Date().toISOString();

    let clientAccountId: string | null = null;
    let clientAccountName: string | null = null;
    let assignedUserId: string | null = null;
    let assignedUserName: string | null = null;

    if (actor.role === 'client') {
      clientAccountId = actor.id;
      clientAccountName = actor.fullName;
      if (actor.parentId) {
        const parent = this.getAccountById(actor.parentId);
        if (parent) {
          assignedUserId = parent.id;
          assignedUserName = parent.fullName;
        }
      }
    } else if (actor.role === 'user') {
      assignedUserId = actor.id;
      assignedUserName = actor.fullName;
    }

    // Strip any ephemeral blob: preview URLs before saving
    const cleanDocs: Record<string, DocumentSlotState> = {};
    for (const [docId, slot] of Object.entries(input.documents ?? {})) {
      cleanDocs[docId] = {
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
        reviewStatus: slot.reviewStatus ?? 'pending',
        auditorNote: slot.auditorNote,
      };
    }

    this.db
      .prepare(
        `INSERT INTO submissions (
          id, reference_id, submitted_at,
          client_account_id, client_account_name,
          assigned_user_id, assigned_user_name,
          client_info_json, notes, documents_json
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(
        id,
        String(input.referenceId).trim(),
        submittedAt,
        clientAccountId,
        clientAccountName,
        assignedUserId,
        assignedUserName,
        JSON.stringify(input.clientInfo),
        String(input.notes ?? ''),
        JSON.stringify(cleanDocs)
      );

    const created = this.db
      .prepare('SELECT * FROM submissions WHERE id = ? LIMIT 1')
      .get(id) as SubmissionRow | undefined;
    if (!created) {
      throw new PortalError(500, 'INTERNAL_ERROR', 'Failed to save audit submission.');
    }
    return mapSubmissionRow(created);
  }

  listSubmissionsForActor(actor: PortalAccount): AuditSubmission[] {
    if (actor.role === 'admin') {
      const rows = this.db
        .prepare('SELECT * FROM submissions ORDER BY submitted_at DESC')
        .all() as unknown as SubmissionRow[];
      return rows.map(mapSubmissionRow);
    }

    if (actor.role === 'user') {
      const rows = this.db
        .prepare(
          `SELECT * FROM submissions
           WHERE assigned_user_id = ?
           ORDER BY submitted_at DESC`
        )
        .all(actor.id) as unknown as SubmissionRow[];
      return rows.map(mapSubmissionRow);
    }

    const rows = this.db
      .prepare(
        `SELECT * FROM submissions
         WHERE client_account_id = ?
         ORDER BY submitted_at DESC`
      )
      .all(actor.id) as unknown as SubmissionRow[];
    return rows.map(mapSubmissionRow);
  }

  updateDocumentReview(
    actor: PortalAccount,
    submissionId: string,
    docId: string,
    status: AuditorReviewStatus,
    note?: string
  ): AuditSubmission {
    if (actor.role === 'client') {
      throw new PortalError(403, 'FORBIDDEN', 'Clients cannot review audit submissions.');
    }

    const row = this.db
      .prepare('SELECT * FROM submissions WHERE id = ? LIMIT 1')
      .get(submissionId) as SubmissionRow | undefined;

    if (!row) {
      throw new PortalError(404, 'NOT_FOUND', 'Submission not found.');
    }

    if (actor.role === 'user' && row.assigned_user_id !== actor.id) {
      throw new PortalError(
        403,
        'FORBIDDEN',
        'You can only review submissions from your own clients.'
      );
    }

    const submission = mapSubmissionRow(row);
    const existingSlot: DocumentSlotState = submission.documents[docId] ?? {
      files: [],
      notApplicable: false,
      reviewStatus: 'pending',
    };

    const nextDocuments: Record<string, DocumentSlotState> = {
      ...submission.documents,
      [docId]: {
        ...existingSlot,
        reviewStatus: status,
        auditorNote:
          status === 'reupload_requested'
            ? String(note ?? existingSlot.auditorNote ?? '').slice(0, 500)
            : undefined,
      },
    };

    this.db
      .prepare('UPDATE submissions SET documents_json = ? WHERE id = ?')
      .run(JSON.stringify(nextDocuments), submissionId);

    return {
      ...submission,
      documents: nextDocuments,
    };
  }
}
