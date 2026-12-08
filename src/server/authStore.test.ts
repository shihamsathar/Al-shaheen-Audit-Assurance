import assert from 'node:assert/strict';
import test from 'node:test';
import {
  PortalDatabase,
  PortalError,
  createSessionToken,
  hashPassword,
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
    { accountId: 'acc-1', role: 'admin', tokenVersion: 1 },
    secret
  );
  const verified = verifySessionToken(token, secret);
  assert.equal(verified?.accountId, 'acc-1');
  assert.equal(verified?.role, 'admin');
  assert.equal(verifySessionToken(`${token}tampered`, secret), null);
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

    // 2. Admin creates two Users (Hashan and Wafeq)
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

    // Verify User login works
    const hashanAuth = store.authenticate('hashan', 'HashanPass123');
    assert.equal(hashanAuth?.account.id, hashan.id);
    assert.equal(store.authenticate('hashan', 'wrongpass'), null);

    // 3. Hashan creates a Client (Typing Centre) — server forces role='client' & parentId=hashan.id
    const typingCentreA = store.createAccount(hashan, {
      fullName: 'Al Rayyan Typing Centre',
      username: 'alrayyan_tc',
      password: 'ClientPass123',
      role: 'admin', // Attempted privilege escalation MUST be ignored
      parentId: wafeq.id, // Attempted cross-parent assignment MUST be ignored
    });
    assert.equal(typingCentreA.role, 'client');
    assert.equal(typingCentreA.parentId, hashan.id);

    const typingCentreB = store.createAccount(wafeq, {
      fullName: 'Doha Express Typing Centre',
      username: 'doha_tc',
      password: 'ClientPass456',
    });
    assert.equal(typingCentreB.parentId, wafeq.id);

    // 4. Cross-user isolation: Hashan only sees Typing Centre A; Wafeq only sees Typing Centre B; Admin sees all 4
    const hashanClients = store.listAccountsForActor(hashan);
    assert.equal(hashanClients.length, 1);
    assert.equal(hashanClients[0].id, typingCentreA.id);

    const adminTree = store.listAccountsForActor(admin);
    assert.equal(adminTree.length, 4);

    // Wafeq CANNOT edit or delete Hashan's client
    assert.throws(
      () => store.updateAccount(wafeq, typingCentreA.id, { password: 'NewPassword999' }),
      (err: unknown) => err instanceof PortalError && err.status === 403
    );
    assert.throws(
      () => store.deleteAccount(wafeq, typingCentreA.id),
      (err: unknown) => err instanceof PortalError && err.status === 403
    );

    // Client CANNOT create accounts or list accounts
    assert.throws(
      () =>
        store.createAccount(typingCentreA, {
          fullName: 'Sub',
          username: 'sub1',
          password: 'Password123',
        }),
      (err: unknown) => err instanceof PortalError && err.status === 403
    );

    // 5. Client submits an audit package -> scoped strictly to Client, Hashan, and Admin (NOT Wafeq!)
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

    // Hashan can review own client's submission; Wafeq CANNOT
    const reviewed = store.updateDocumentReview(hashan, submission.id, 'cr-copy', 'verified');
    assert.equal(reviewed.documents['cr-copy'].reviewStatus, 'verified');

    assert.throws(
      () => store.updateDocumentReview(wafeq, submission.id, 'cr-copy', 'pending'),
      (err: unknown) => err instanceof PortalError && err.status === 403
    );

    // 6. Password reset bumps tokenVersion so existing sessions become invalid
    const beforeVersion = store.getAccountWithVersion(typingCentreA.id)!.tokenVersion;
    store.updateAccount(hashan, typingCentreA.id, { password: 'UpdatedClientPass789' });
    const afterVersion = store.getAccountWithVersion(typingCentreA.id)!.tokenVersion;
    assert.equal(afterVersion, beforeVersion + 1);
    assert.equal(store.authenticate('alrayyan_tc', 'ClientPass123'), null);
    assert.ok(store.authenticate('alrayyan_tc', 'UpdatedClientPass789'));

    // 7. Environment ADMIN_PASSWORD always overrides claimed fallback admin password
    assert.equal(
      store.authenticate('rizwan', 'AdminPassword2026', {
        username: 'rizwan',
        password: 'EnvOverridePassword99',
      }),
      null
    );
    assert.ok(
      store.authenticate('rizwan', 'EnvOverridePassword99', {
        username: 'rizwan',
        password: 'EnvOverridePassword99',
      })
    );
  } finally {
    store.close();
  }
});
