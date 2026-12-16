import assert from 'node:assert/strict';
import test from 'node:test';
import {
  LoginRateLimiter,
  PortalDatabase,
  PortalError,
  createSessionToken,
  hashPassword,
  resolveDatabasePath,
  verifyPassword,
  verifySessionToken,
} from './authStore.ts';

test('scrypt password hashing and HMAC session tokens verify cleanly', () => {
  const hashed = hashPassword('StrongPass!2026');
  assert.ok(hashed.startsWith('scrypt$'));
  assert.equal(verifyPassword('StrongPass!2026', hashed), true);
  assert.equal(verifyPassword('WrongPass', hashed), false);

  const secret = 'test-signing-secret-32-bytes-long-value';
  const token = createSessionToken(
    { accountId: 'acc-1', role: 'admin', tokenVersion: 1, jti: 'ses-test-1' },
    secret
  );
  const verified = verifySessionToken(token, secret);
  assert.equal(verified?.accountId, 'acc-1');
  assert.equal(verified?.role, 'admin');
  assert.equal(verified?.jti, 'ses-test-1');
  assert.equal(verifySessionToken(`${token}tampered`, secret), null);
});

test('resolveDatabasePath rejects invalid env secrets and defaults safely', () => {
  assert.equal(resolveDatabasePath('789', '/app/applet'), '/app/applet/data/portal.sqlite');
  assert.equal(resolveDatabasePath('randomword', '/app/applet'), '/app/applet/data/portal.sqlite');
  assert.equal(resolveDatabasePath(undefined, '/app/applet'), '/app/applet/data/portal.sqlite');
  assert.equal(resolveDatabasePath(':memory:', '/app/applet'), ':memory:');
  assert.equal(resolveDatabasePath('/var/data/portal.sqlite', '/app/applet'), '/var/data/portal.sqlite');
  assert.equal(resolveDatabasePath('data/custom.db', '/app/applet'), '/app/applet/data/custom.db');
});

test('full 3-tier Admin -> User -> Client hierarchy enforces strict RBAC and scoping', () => {
  const store = new PortalDatabase(':memory:');
  try {
    assert.equal(store.hasAdmin(), false);

    // 1. First-run admin claim succeeds once, then locks permanently
    const { account: admin } = store.claimInitialAdmin({
      fullName: 'Rizwan',
      username: 'rizwan',
      password: 'AdminPassword2026',
    });
    assert.equal(admin.role, 'admin');
    assert.equal(store.hasAdmin(), true);

    assert.throws(
      () =>
        store.claimInitialAdmin({
          fullName: 'Attacker',
          username: 'hacker',
          password: 'Password123',
        }),
      (err: unknown) => err instanceof PortalError && err.code === 'ADMIN_ALREADY_EXISTS'
    );

    // 2. Admin creates Staff Users (Hashan and Wafeq)
    const hashan = store.createAccount(admin, {
      fullName: 'Hashan',
      username: 'hashan',
      password: 'HashanPass123',
      phone: '+974 5511 0001',
    });
    const wafeq = store.createAccount(admin, {
      fullName: 'Wafeq',
      username: 'wafeq',
      password: 'WafeqPass123',
      phone: '+974 5511 0002',
    });
    assert.equal(hashan.role, 'user');
    assert.equal(hashan.parentId, admin.id);

    const hashanAuth = store.authenticate('hashan', 'HashanPass123');
    assert.equal(hashanAuth?.account.id, hashan.id);
    assert.equal(hashanAuth?.account.parentName, 'Rizwan');
    assert.equal(store.authenticate('hashan', 'wrongpass'), null);

    // 3. Hashan creates a Client (Typing Centre) — server forces role='client' & parentId=hashan.id
    const typingCentreA = store.createAccount(hashan, {
      fullName: 'Al Rayyan Typing Centre',
      username: 'alrayyan_tc',
      password: 'ClientPass123',
      role: 'admin',
      parentId: wafeq.id,
    });
    assert.equal(typingCentreA.role, 'client');
    assert.equal(typingCentreA.parentId, hashan.id);

    const tcAuth = store.authenticate('alrayyan_tc', 'ClientPass123');
    assert.equal(tcAuth?.account.parentName, 'Hashan');

    const typingCentreB = store.createAccount(wafeq, {
      fullName: 'Doha Express Typing Centre',
      username: 'doha_tc',
      password: 'ClientPass456',
    });
    assert.equal(typingCentreB.parentId, wafeq.id);

    // Admin can also create a Direct Client under Admin
    const directClient = store.createAccount(admin, {
      fullName: 'Lusail Direct Typing Centre',
      username: 'lusail_direct',
      password: 'DirectPass123',
      role: 'client',
    });
    assert.equal(directClient.role, 'client');
    assert.equal(directClient.parentId, admin.id);

    // 4. Cross-user isolation
    assert.equal(store.listAccountsForActor(hashan).length, 1);
    assert.equal(store.listAccountsForActor(admin).length, 6);

    assert.throws(
      () => store.updateAccount(wafeq, typingCentreA.id, { password: 'NewPassword999' }),
      (err: unknown) => err instanceof PortalError && err.status === 403
    );
    assert.throws(
      () => store.deleteAccount(wafeq, typingCentreA.id),
      (err: unknown) => err instanceof PortalError && err.status === 403
    );
    assert.throws(
      () =>
        store.createAccount(typingCentreA, {
          fullName: 'Sub',
          username: 'sub1',
          password: 'Password123',
        }),
      (err: unknown) => err instanceof PortalError && err.status === 403
    );

    // 5. Client submits audit package -> scoped strictly to Client, Hashan, and Admin (NOT Wafeq)
    const submission = store.createSubmission(typingCentreA, {
      referenceId: 'ALS-2026-4410',
      clientInfo: {
        companyName: 'Aash Trading W.L.L.',
        crNumber: '119822',
        contactPerson: 'Aash Manager',
        mobileNumber: '+974 5518 9922',
        financialYear: 'FY 2026',
      },
      notes: 'Submitted via Al Rayyan Typing Centre',
      documents: {
        'cr-copy': {
          files: [],
          notApplicable: false,
          reviewStatus: 'pending',
        },
      },
    });
    assert.equal(submission.clientAccountId, typingCentreA.id);
    assert.equal(submission.assignedUserId, hashan.id);

    assert.equal(store.listSubmissionsForActor(typingCentreA).length, 1);
    assert.equal(store.listSubmissionsForActor(hashan).length, 1);
    assert.equal(store.listSubmissionsForActor(admin).length, 1);
    assert.equal(store.listSubmissionsForActor(wafeq).length, 0);

    const reviewed = store.updateDocumentReview(hashan, submission.id, 'cr-copy', 'verified');
    assert.equal(reviewed.documents['cr-copy'].reviewStatus, 'verified');

    assert.throws(
      () => store.updateDocumentReview(wafeq, submission.id, 'cr-copy', 'pending'),
      (err: unknown) => err instanceof PortalError && err.status === 403
    );

    // 6. Password reset bumps tokenVersion
    const beforeVersion = store.getAccountWithVersion(typingCentreA.id)!.tokenVersion;
    store.updateAccount(hashan, typingCentreA.id, { password: 'UpdatedClientPass789' });
    assert.equal(store.getAccountWithVersion(typingCentreA.id)!.tokenVersion, beforeVersion + 1);
    assert.equal(store.authenticate('alrayyan_tc', 'ClientPass123'), null);
    assert.ok(store.authenticate('alrayyan_tc', 'UpdatedClientPass789'));

    // 7. Admin deleting Staff User cascades to Clients while preserving archived submissions
    store.deleteAccount(admin, hashan.id);
    assert.equal(store.getAccountWithVersion(hashan.id), null);
    assert.equal(store.getAccountWithVersion(typingCentreA.id), null);
    const archived = store.listSubmissionsForActor(admin);
    assert.equal(archived.length, 1);
    assert.equal(archived[0].referenceId, 'ALS-2026-4410');
  } finally {
    store.close();
  }
});

test('per-session lifecycle, repeated login/logout, strong password policy, Admin edit & bulk reset', () => {
  const store = new PortalDatabase(':memory:');
  try {
    assert.throws(
      () =>
        store.claimInitialAdmin({
          fullName: 'Rizwan',
          username: 'rizwan',
          password: 'OnlyLettersPassword',
        }),
      (err: unknown) => err instanceof PortalError && err.code === 'WEAK_PASSWORD'
    );

    const { account: admin } = store.claimInitialAdmin({
      fullName: 'Rizwan',
      username: 'rizwan',
      password: 'AdminStrong2026',
    });
    const userA = store.createAccount(admin, {
      fullName: 'Hashan',
      username: 'hashan',
      password: 'HashanStrong2026',
    });
    const userB = store.createAccount(admin, {
      fullName: 'Wafeq',
      username: 'wafeq',
      password: 'WafeqStrong2026',
    });
    const clientA = store.createAccount(userA, {
      fullName: 'Al Rayyan Typing',
      username: 'rayyan_tc',
      password: 'ClientStrong2026',
    });

    // Independent per-session jti revocation
    const s1 = store.createSession(userA.id);
    const s2 = store.createSession(userA.id);
    assert.equal(store.isSessionActive(s1.jti, userA.id), true);
    assert.equal(store.isSessionActive(s2.jti, userA.id), true);
    store.revokeSession(s1.jti);
    assert.equal(store.isSessionActive(s1.jti, userA.id), false);
    assert.equal(store.isSessionActive(s2.jti, userA.id), true);

    // Login counters increment cleanly
    const l1 = store.authenticate('rayyan_tc', 'ClientStrong2026');
    const l2 = store.authenticate('rayyan_tc', 'ClientStrong2026');
    assert.equal(l1?.account.loginCount, 1);
    assert.equal(l2?.account.loginCount, 2);
    assert.ok(l2?.account.lastLoginAt);

    // Admin can edit username & reassign client to another Staff User
    const clientSession = store.createSession(clientA.id);
    const updatedClient = store.updateAccount(admin, clientA.id, {
      fullName: 'Al Rayyan Pro Typing',
      username: 'rayyan_pro',
      parentId: userB.id,
      phone: '+974 5599 1234',
      crNumber: '223344',
    });
    assert.equal(updatedClient.username, 'rayyan_pro');
    assert.equal(updatedClient.parentId, userB.id);
    assert.equal(store.isSessionActive(clientSession.jti, clientA.id), false);
    assert.ok(store.authenticate('rayyan_pro', 'ClientStrong2026'));

    // Admin updates own profile & username
    const updatedAdmin = store.updateOwnProfile(admin.id, {
      currentPassword: 'AdminStrong2026',
      fullName: 'Rizwan Chief',
      username: 'rizwan_chief',
      phone: '+974 5500 9999',
    });
    assert.equal(updatedAdmin.account.username, 'rizwan_chief');
    assert.ok(store.authenticate('rizwan_chief', 'AdminStrong2026'));

    // Bulk password reset rotates all managed accounts
    const resetList = store.resetAllManagedPasswords(updatedAdmin.account, 'AdminStrong2026');
    assert.equal(resetList.length, 3);
    for (const item of resetList) {
      assert.ok(item.newPassword.length >= 12);
      assert.ok(store.authenticate(item.username, item.newPassword));
    }
  } finally {
    store.close();
  }
});

test('LoginRateLimiter enforces lockout, resets on success, and clears by username', () => {
  const limiter = new LoginRateLimiter(3, 60_000);
  const t0 = 1_000_000;

  limiter.recordFailure('ip1:hashan', t0);
  limiter.recordFailure('ip1:hashan', t0 + 100);
  limiter.recordFailure('ip1:hashan', t0 + 200);
  assert.equal(limiter.check('ip1:hashan', t0 + 300).allowed, false);
  assert.equal(limiter.check('ip2:wafeq', t0 + 300).allowed, true);
  assert.equal(limiter.check('ip1:hashan', t0 + 60_201).allowed, true);

  limiter.recordFailure('ip3:hashan', t0);
  limiter.recordFailure('ip3:hashan', t0);
  limiter.recordFailure('ip3:hashan', t0);
  assert.equal(limiter.check('ip3:hashan', t0 + 10).allowed, false);
  limiter.clearForUsername('hashan');
  assert.equal(limiter.check('ip3:hashan', t0 + 20).allowed, true);
});
