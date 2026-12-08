import 'dotenv/config';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import express from 'express';
import type { NextFunction, Request, Response } from 'express';
import { createServer as createViteServer } from 'vite';
import type { AccountRole, AuditorReviewStatus, PortalAccount } from './src/types/audit.ts';
import {
  PortalDatabase,
  PortalError,
  createSessionToken,
  verifySessionToken,
} from './src/server/authStore.ts';

interface AuthenticatedRequest extends Request {
  account?: PortalAccount;
  tokenVersion?: number;
}

const PORT = Number(process.env.PORT) || 3000;
const IS_PROD = process.env.NODE_ENV === 'production';
const SESSION_SECRET =
  process.env.SESSION_SECRET?.trim() || crypto.randomBytes(32).toString('hex');

const ENV_ADMIN_CONFIG = {
  username: process.env.ADMIN_USERNAME?.trim() || 'admin',
  password: process.env.ADMIN_PASSWORD?.trim() || '',
};

const DB_PATH = path.resolve(process.cwd(), 'data', 'portal.sqlite');
const store = new PortalDatabase(DB_PATH);

const app = express();
app.disable('x-powered-by');
app.use(express.json({ limit: '15mb' }));

function sendError(res: Response, err: unknown): void {
  if (err instanceof PortalError) {
    res.status(err.status).json({ error: err.message, code: err.code });
    return;
  }
  console.error('[portal-server] Unexpected error:', err);
  res.status(500).json({ error: 'An internal server error occurred.', code: 'INTERNAL_ERROR' });
}

function requireAuth(req: AuthenticatedRequest, res: Response, next: NextFunction): void {
  const header = req.headers.authorization || '';
  if (!header.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Authentication required.', code: 'UNAUTHORIZED' });
    return;
  }
  const token = header.slice('Bearer '.length).trim();
  const payload = verifySessionToken(token, SESSION_SECRET);
  if (!payload) {
    res.status(401).json({ error: 'Session expired or invalid.', code: 'INVALID_SESSION' });
    return;
  }

  const found = store.getAccountWithVersion(payload.accountId);
  if (!found || !found.account.active || found.tokenVersion !== payload.tokenVersion) {
    res.status(401).json({ error: 'Session is no longer valid.', code: 'SESSION_REVOKED' });
    return;
  }

  req.account = found.account;
  req.tokenVersion = found.tokenVersion;
  next();
}

// ---------------------------------------------------------------------------
// Auth Routes
// ---------------------------------------------------------------------------

app.get('/api/auth/status', (_req, res) => {
  try {
    res.json({
      adminConfigured: store.hasAdmin(ENV_ADMIN_CONFIG),
      envAdminActive: Boolean(ENV_ADMIN_CONFIG.password),
    });
  } catch (err) {
    sendError(res, err);
  }
});

app.post('/api/auth/setup-admin', (req, res) => {
  try {
    const { fullName, username, password, phone } = req.body ?? {};
    const { account, tokenVersion } = store.claimInitialAdmin(
      { fullName, username, password, phone },
      ENV_ADMIN_CONFIG
    );
    const token = createSessionToken(
      { accountId: account.id, role: account.role, tokenVersion },
      SESSION_SECRET
    );
    res.status(201).json({ token, account });
  } catch (err) {
    sendError(res, err);
  }
});

app.post('/api/auth/login', (req, res) => {
  try {
    const { username, password } = req.body ?? {};
    const result = store.authenticate(String(username ?? ''), String(password ?? ''), ENV_ADMIN_CONFIG);
    if (!result) {
      res.status(401).json({
        error: 'Invalid username or password.',
        code: 'INVALID_CREDENTIALS',
      });
      return;
    }

    const token = createSessionToken(
      {
        accountId: result.account.id,
        role: result.account.role,
        tokenVersion: result.tokenVersion,
      },
      SESSION_SECRET
    );
    res.json({ token, account: result.account });
  } catch (err) {
    sendError(res, err);
  }
});

app.get('/api/auth/me', requireAuth, (req: AuthenticatedRequest, res) => {
  res.json({ account: req.account });
});

app.post('/api/auth/logout', requireAuth, (_req, res) => {
  res.json({ ok: true });
});

// ---------------------------------------------------------------------------
// Hierarchy Account Management Routes (Admin -> Users -> Clients)
// ---------------------------------------------------------------------------

app.get('/api/accounts', requireAuth, (req: AuthenticatedRequest, res) => {
  try {
    const accounts = store.listAccountsForActor(req.account!);
    res.json({ accounts });
  } catch (err) {
    sendError(res, err);
  }
});

app.post('/api/accounts', requireAuth, (req: AuthenticatedRequest, res) => {
  try {
    const { fullName, username, password, role, parentId, phone, companyName, crNumber } =
      req.body ?? {};
    const created = store.createAccount(req.account!, {
      fullName,
      username,
      password,
      role: role as AccountRole | undefined,
      parentId,
      phone,
      companyName,
      crNumber,
    });
    res.status(201).json({ account: created });
  } catch (err) {
    sendError(res, err);
  }
});

app.patch('/api/accounts/:id', requireAuth, (req: AuthenticatedRequest, res) => {
  try {
    const { fullName, password, phone, companyName, crNumber, active } = req.body ?? {};
    const updated = store.updateAccount(req.account!, req.params.id, {
      fullName,
      password,
      phone,
      companyName,
      crNumber,
      active,
    });
    res.json({ account: updated });
  } catch (err) {
    sendError(res, err);
  }
});

app.delete('/api/accounts/:id', requireAuth, (req: AuthenticatedRequest, res) => {
  try {
    store.deleteAccount(req.account!, req.params.id);
    res.json({ ok: true });
  } catch (err) {
    sendError(res, err);
  }
});

// ---------------------------------------------------------------------------
// Scoped Audit Submissions Routes
// ---------------------------------------------------------------------------

app.get('/api/submissions', requireAuth, (req: AuthenticatedRequest, res) => {
  try {
    const submissions = store.listSubmissionsForActor(req.account!);
    res.json({ submissions });
  } catch (err) {
    sendError(res, err);
  }
});

app.post('/api/submissions', requireAuth, (req: AuthenticatedRequest, res) => {
  try {
    const { id, referenceId, submittedAt, clientInfo, notes, documents } = req.body ?? {};
    const submission = store.createSubmission(req.account!, {
      id,
      referenceId,
      submittedAt,
      clientInfo,
      notes,
      documents,
    });
    res.status(201).json({ submission });
  } catch (err) {
    sendError(res, err);
  }
});

app.patch(
  '/api/submissions/:id/documents/:docId/review',
  requireAuth,
  (req: AuthenticatedRequest, res) => {
    try {
      const { status, note } = req.body ?? {};
      const submission = store.updateDocumentReview(
        req.account!,
        req.params.id,
        req.params.docId,
        status as AuditorReviewStatus,
        note
      );
      res.json({ submission });
    } catch (err) {
      sendError(res, err);
    }
  }
);

// Reject unknown API endpoints cleanly as JSON
app.use('/api', (_req, res) => {
  res.status(404).json({ error: 'API endpoint not found.', code: 'NOT_FOUND' });
});

// ---------------------------------------------------------------------------
// Frontend Serving (Vite Middleware in Dev / Static dist in Prod)
// ---------------------------------------------------------------------------

async function startServer(): Promise<void> {
  if (!IS_PROD) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      const indexFile = path.join(distDir, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(503).send('Application build not found.');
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
