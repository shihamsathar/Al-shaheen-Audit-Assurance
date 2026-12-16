import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import dotenv from 'dotenv';
import express, { type NextFunction, type Request, type Response } from 'express';
import {
  LoginRateLimiter,
  PortalDatabase,
  PortalError,
  SESSION_TTL_MS,
  createSessionToken,
  normalizeUsername,
  resolveDatabasePath,
  verifySessionToken,
  type EnvAdminConfig,
} from './src/server/authStore.ts';
import type { AuditorReviewStatus, PortalAccount } from './src/types/audit.ts';

dotenv.config();

interface AuthenticatedRequest extends Request {
  actor?: PortalAccount;
  sessionId?: string;
}

const PORT = Number(process.env.PORT || 3000);
const IS_PRODUCTION = process.env.NODE_ENV === 'production';

// Ephemeral in-memory fallback signing key if SESSION_SECRET is unset
const SESSION_SECRET =
  (process.env.SESSION_SECRET ?? '').trim() || crypto.randomBytes(32).toString('hex');

const ENV_ADMIN_CONFIG: EnvAdminConfig = {
  username: process.env.PORTAL_ENV_ADMIN_USERNAME,
  password: process.env.PORTAL_ENV_ADMIN_PASSWORD,
};

const DB_PATH = resolveDatabasePath(process.env.DB_PATH);
const store = new PortalDatabase(DB_PATH);
store.ensureEnvAdmin(ENV_ADMIN_CONFIG);

const rateLimiter = new LoginRateLimiter(8, 1000 * 60 * 10);

function getClientIp(req: Request): string {
  const forwarded = req.headers['x-forwarded-for'];
  if (typeof forwarded === 'string' && forwarded.trim()) {
    return forwarded.split(',')[0].trim();
  }
  return req.socket.remoteAddress || 'unknown';
}

function issueSignedSession(account: PortalAccount, tokenVersion: number): string {
  const { jti } = store.createSession(account.id, SESSION_TTL_MS);
  return createSessionToken(
    {
      accountId: account.id,
      role: account.role,
      tokenVersion,
      jti,
    },
    SESSION_SECRET,
    SESSION_TTL_MS
  );
}

function sendError(res: Response, err: unknown): void {
  if (err instanceof PortalError) {
    res.status(err.status).json({ error: err.message, code: err.code });
    return;
  }
  console.error('[portal-server]', err);
  res.status(500).json({ error: 'An unexpected server error occurred.', code: 'INTERNAL_ERROR' });
}

function requireAuth(req: AuthenticatedRequest, res: Response, next: NextFunction): void {
  const authHeader = req.headers.authorization || '';
  if (!authHeader.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Authentication required.', code: 'UNAUTHORIZED' });
    return;
  }

  const token = authHeader.slice('Bearer '.length).trim();
  const payload = verifySessionToken(token, SESSION_SECRET);
  if (!payload) {
    res.status(401).json({ error: 'Session expired or invalid.', code: 'INVALID_SESSION' });
    return;
  }

  if (!store.isSessionActive(payload.jti, payload.accountId)) {
    res.status(401).json({ error: 'Session has been signed out.', code: 'SESSION_REVOKED' });
    return;
  }

  const found = store.getAccountWithVersion(payload.accountId);
  if (!found || !found.account.active || found.tokenVersion !== payload.tokenVersion) {
    res.status(401).json({ error: 'Account session is no longer valid.', code: 'SESSION_REVOKED' });
    return;
  }

  req.actor = found.account;
  req.sessionId = payload.jti;
  next();
}

const app = express();
app.disable('x-powered-by');
app.set('trust proxy', 1);
app.use(express.json({ limit: '5mb' }));

// Security headers (no X-Frame-Options so AI Studio preview iframe works seamlessly)
app.use((_req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  next();
});

// ---------------------------------------------------------------------------
// Health & Auth Routes
// ---------------------------------------------------------------------------

app.get('/api/health', (_req, res) => {
  res.json({ ok: true, status: 'healthy', timestamp: new Date().toISOString() });
});

app.get('/api/auth/status', (_req, res) => {
  const envAdminActive = Boolean((ENV_ADMIN_CONFIG.password ?? '').trim());
  res.json({
    adminConfigured: store.hasAdmin(ENV_ADMIN_CONFIG),
    envAdminActive,
  });
});

app.post('/api/auth/setup-admin', (req, res) => {
  try {
    const { fullName, username, password, phone } = req.body ?? {};
    const { account, tokenVersion } = store.claimInitialAdmin(
      { fullName, username, password, phone },
      ENV_ADMIN_CONFIG
    );
    const token = issueSignedSession(account, tokenVersion);
    res.status(201).json({ token, account });
  } catch (err) {
    sendError(res, err);
  }
});

app.post('/api/auth/login', (req, res) => {
  try {
    const rawUsername = String(req.body?.username ?? '');
    const rawPassword = String(req.body?.password ?? '');
    const normalized = normalizeUsername(rawUsername);
    const rateKey = `${getClientIp(req)}:${normalized}`;

    const limit = rateLimiter.check(rateKey);
    if (!limit.allowed) {
      res.status(429).json({
        error: `Too many failed sign-in attempts. Try again in ${limit.retryAfterSeconds} seconds.`,
        code: 'RATE_LIMITED',
        retryAfterSeconds: limit.retryAfterSeconds,
      });
      return;
    }

    const result = store.authenticate(rawUsername, rawPassword, ENV_ADMIN_CONFIG);
    if (!result) {
      rateLimiter.recordFailure(rateKey);
      res.status(401).json({
        error: 'Invalid username or password.',
        code: 'INVALID_CREDENTIALS',
      });
      return;
    }

    rateLimiter.reset(rateKey);
    const token = issueSignedSession(result.account, result.tokenVersion);
    res.json({ token, account: result.account });
  } catch (err) {
    sendError(res, err);
  }
});

app.get('/api/auth/me', requireAuth, (req: AuthenticatedRequest, res) => {
  res.json({ account: req.actor });
});

app.post('/api/auth/logout', requireAuth, (req: AuthenticatedRequest, res) => {
  if (req.sessionId) {
    store.revokeSession(req.sessionId);
  }
  res.json({ ok: true });
});

app.post('/api/auth/change-password', requireAuth, (req: AuthenticatedRequest, res) => {
  try {
    const actor = req.actor!;
    const { currentPassword, newPassword } = req.body ?? {};
    const updated = store.changeOwnPassword(
      actor.id,
      currentPassword,
      newPassword,
      ENV_ADMIN_CONFIG
    );
    rateLimiter.clearForUsername(updated.account.username);
    const token = issueSignedSession(updated.account, updated.tokenVersion);
    res.json({ token, account: updated.account });
  } catch (err) {
    sendError(res, err);
  }
});

app.patch('/api/auth/profile', requireAuth, (req: AuthenticatedRequest, res) => {
  try {
    const actor = req.actor!;
    const { currentPassword, fullName, username, phone } = req.body ?? {};
    const updated = store.updateOwnProfile(
      actor.id,
      { currentPassword, fullName, username, phone },
      ENV_ADMIN_CONFIG
    );
    rateLimiter.clearForUsername(actor.username);
    rateLimiter.clearForUsername(updated.account.username);
    const token = issueSignedSession(updated.account, updated.tokenVersion);
    res.json({ token, account: updated.account });
  } catch (err) {
    sendError(res, err);
  }
});

app.post('/api/auth/reset-all-passwords', requireAuth, (req: AuthenticatedRequest, res) => {
  try {
    const actor = req.actor!;
    const { currentPassword } = req.body ?? {};
    const accounts = store.resetAllManagedPasswords(actor, currentPassword, ENV_ADMIN_CONFIG);
    for (const acc of accounts) {
      rateLimiter.clearForUsername(acc.username);
    }
    res.json({ accounts });
  } catch (err) {
    sendError(res, err);
  }
});

// ---------------------------------------------------------------------------
// Account Management Routes (Admin -> Staff Users -> Clients)
// ---------------------------------------------------------------------------

app.get('/api/accounts', requireAuth, (req: AuthenticatedRequest, res) => {
  try {
    const accounts = store.listAccountsForActor(req.actor!);
    res.json({ accounts });
  } catch (err) {
    sendError(res, err);
  }
});

app.post('/api/accounts', requireAuth, (req: AuthenticatedRequest, res) => {
  try {
    const { fullName, username, password, role, parentId, phone, crNumber } = req.body ?? {};
    const account = store.createAccount(req.actor!, {
      fullName,
      username,
      password,
      role,
      parentId,
      phone,
      crNumber,
    });
    rateLimiter.clearForUsername(account.username);
    res.status(201).json({ account });
  } catch (err) {
    sendError(res, err);
  }
});

app.patch('/api/accounts/:id', requireAuth, (req: AuthenticatedRequest, res) => {
  try {
    const targetId = String(req.params.id ?? '');
    const before = store.getAccountById(targetId);
    const { fullName, username, password, phone, crNumber, active, parentId } = req.body ?? {};
    const account = store.updateAccount(req.actor!, targetId, {
      fullName,
      username,
      password,
      phone,
      crNumber,
      active,
      parentId,
    });
    if (before) rateLimiter.clearForUsername(before.username);
    rateLimiter.clearForUsername(account.username);
    res.json({ account });
  } catch (err) {
    sendError(res, err);
  }
});

app.delete('/api/accounts/:id', requireAuth, (req: AuthenticatedRequest, res) => {
  try {
    const targetId = String(req.params.id ?? '');
    const result = store.deleteAccount(req.actor!, targetId);
    res.json({ ok: true, deletedIds: result.deletedIds });
  } catch (err) {
    sendError(res, err);
  }
});

// ---------------------------------------------------------------------------
// Audit Submissions Routes (Scoped by Hierarchy)
// ---------------------------------------------------------------------------

app.get('/api/submissions', requireAuth, (req: AuthenticatedRequest, res) => {
  try {
    const submissions = store.listSubmissionsForActor(req.actor!);
    res.json({ submissions });
  } catch (err) {
    sendError(res, err);
  }
});

app.post('/api/submissions', requireAuth, (req: AuthenticatedRequest, res) => {
  try {
    const { referenceId, clientInfo, notes, documents } = req.body ?? {};
    if (!referenceId || !clientInfo?.companyName) {
      throw new PortalError(400, 'INVALID_SUBMISSION', 'Company name and reference ID are required.');
    }
    const submission = store.createSubmission(req.actor!, {
      referenceId,
      clientInfo,
      notes: notes ?? '',
      documents: documents ?? {},
    });
    res.status(201).json({ submission });
  } catch (err) {
    sendError(res, err);
  }
});

app.patch('/api/submissions/:id/documents/:docId', requireAuth, (req: AuthenticatedRequest, res) => {
  try {
    const submissionId = String(req.params.id ?? '');
    const docId = String(req.params.docId ?? '');
    const status = String(req.body?.status ?? '') as AuditorReviewStatus;
    if (!['pending', 'verified', 'reupload_requested'].includes(status)) {
      throw new PortalError(400, 'INVALID_STATUS', 'Invalid document review status.');
    }
    const note = typeof req.body?.note === 'string' ? req.body.note : undefined;
    const submission = store.updateDocumentReview(req.actor!, submissionId, docId, status, note);
    res.json({ submission });
  } catch (err) {
    sendError(res, err);
  }
});

// ---------------------------------------------------------------------------
// Frontend Serving (Vite Dev Middleware or Static Production Dist)
// ---------------------------------------------------------------------------

async function startServer(): Promise<void> {
  if (!IS_PRODUCTION) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true, hmr: false },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      const indexHtml = path.join(distDir, 'index.html');
      if (fs.existsSync(indexHtml)) {
        res.sendFile(indexHtml);
      } else {
        res.status(404).send('Production build not found.');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Al Shaheen Audit Portal running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
