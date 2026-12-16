import test from 'node:test';
import assert from 'node:assert/strict';
import {
  AUDIT_DOCUMENTS,
  FINANCIAL_YEARS,
  createEmptyDocumentMap,
} from '../data/auditDocuments';
import {
  buildClientInviteMessage,
  buildWhatsAppConfirmationUrl,
  calculateProgress,
  formatFileSize,
  generateReferenceId,
  hasValidationErrors,
  normalizeQatarPhone,
  validateClientInfo,
} from './auditLogic';
import type { AuditSubmission } from '../types/audit';

test('calculateProgress counts 10 core documents across Sections A-C', () => {
  const docIds = AUDIT_DOCUMENTS.map((d) => d.id);
  assert.equal(docIds.includes('general-ledger'), false);
  assert.equal(docIds.includes('cash-book'), false);
  assert.equal(docIds.includes('sales-purchase-registers'), false);

  const tenancyDoc = AUDIT_DOCUMENTS.find((d) => d.id === 'tenancy-contracts');
  assert.ok(tenancyDoc);
  assert.equal(tenancyDoc.section, 'A');
  assert.equal(tenancyDoc.number, 6);

  const empty = createEmptyDocumentMap();
  const initial = calculateProgress(AUDIT_DOCUMENTS, empty);
  assert.equal(initial.totalCoreCount, 10);
  assert.equal(initial.bySection.A.total, 6);
  assert.equal(initial.bySection.B.total, 2);
  assert.equal(initial.bySection.C.total, 2);
  assert.equal(initial.completedCoreCount, 0);
  assert.equal(initial.percentage, 0);

  // Upload 5 core documents -> 50%
  const fiveIds = [
    'cr-copy',
    'trade-license',
    'tenancy-contracts',
    'trial-balance',
    'bank-statements',
  ];
  for (const id of fiveIds) {
    empty[id].files.push({
      id: `file-${id}`,
      name: `${id}.pdf`,
      size: 120000,
      type: 'application/pdf',
      uploadedAt: '2026-03-01T10:00:00.000Z',
    });
  }

  const mid = calculateProgress(AUDIT_DOCUMENTS, empty);
  assert.equal(mid.uploadedCoreCount, 5);
  assert.equal(mid.completedCoreCount, 5);
  assert.equal(mid.percentage, 50);
  assert.equal(mid.totalFilesCount, 5);

  // Mark 2 items as N/A -> 7 of 10 = 70%
  empty['previous-audited-financials'].notApplicable = true;
  empty['fixed-asset-register'].notApplicable = true;

  const half = calculateProgress(AUDIT_DOCUMENTS, empty);
  assert.equal(half.uploadedCoreCount, 5);
  assert.equal(half.notApplicableCoreCount, 2);
  assert.equal(half.completedCoreCount, 7);
  assert.equal(half.percentage, 70);
});

test('validateClientInfo enforces required Qatar client fields and treats mobile number as optional', () => {
  const emptyErrors = validateClientInfo({
    companyName: '',
    crNumber: '',
    contactPerson: '',
    mobileNumber: '+974 ',
    financialYear: '',
  });
  assert.equal(hasValidationErrors(emptyErrors), true);
  assert.ok(emptyErrors.companyName);
  assert.ok(emptyErrors.crNumber);
  assert.ok(emptyErrors.contactPerson);
  assert.equal(emptyErrors.mobileNumber, undefined);
  assert.ok(emptyErrors.financialYear);

  const partialPhoneErrors = validateClientInfo({
    companyName: 'Al Shaheen Logistics W.L.L.',
    crNumber: '124578',
    contactPerson: 'Ahmed Al-Thani',
    mobileNumber: '+974 551',
    financialYear: 'FY 2026',
  });
  assert.equal(hasValidationErrors(partialPhoneErrors), true);
  assert.ok(partialPhoneErrors.mobileNumber);

  const validWithoutPhoneErrors = validateClientInfo({
    companyName: 'Al Shaheen Logistics W.L.L.',
    crNumber: '124578',
    contactPerson: 'Ahmed Al-Thani',
    mobileNumber: '',
    financialYear: 'FY 2026',
  });
  assert.equal(hasValidationErrors(validWithoutPhoneErrors), false);

  const validErrors = validateClientInfo({
    companyName: 'Al Shaheen Logistics W.L.L.',
    crNumber: '124578',
    contactPerson: 'Ahmed Al-Thani',
    mobileNumber: '+974 5512 3456',
    financialYear: 'FY 2026',
  });
  assert.equal(hasValidationErrors(validErrors), false);
});

test('normalizeQatarPhone preserves +974 prefix and formats 8-digit numbers', () => {
  assert.equal(normalizeQatarPhone('55184290'), '+974 5518 4290');
  assert.equal(normalizeQatarPhone('+974 33409125'), '+974 3340 9125');
  assert.equal(normalizeQatarPhone(''), '+974 ');
});

test('generateReferenceId formats ALS-YYYY-XXXX cleanly', () => {
  assert.equal(generateReferenceId('FY 2026', 8492), 'ALS-2026-8492');
  assert.equal(generateReferenceId('FY 2025', 42), 'ALS-2025-0042');
});

test('buildWhatsAppConfirmationUrl includes company, CR, reference ID, and file count', () => {
  const docs = createEmptyDocumentMap();
  docs['cr-copy'].files.push({
    id: 'f1',
    name: 'cr.pdf',
    size: 102400,
    type: 'application/pdf',
    uploadedAt: '2026-03-01T10:00:00.000Z',
  });

  const submission: AuditSubmission = {
    id: 'sub-1',
    referenceId: 'ALS-2026-8492',
    submittedAt: '2026-03-01T10:00:00.000Z',
    clientInfo: {
      companyName: 'Pearl Ventures W.L.L.',
      crNumber: '198765',
      contactPerson: 'Tariq Mansoor',
      mobileNumber: '+974 5599 1122',
      financialYear: 'FY 2026',
    },
    notes: 'Urgent filing',
    documents: docs,
  };

  const url = buildWhatsAppConfirmationUrl(submission, '97444128890');
  assert.ok(url.startsWith('https://wa.me/97444128890?text='));
  const decoded = decodeURIComponent(url.split('?text=')[1]);
  assert.ok(decoded.includes('Pearl Ventures W.L.L.'));
  assert.ok(decoded.includes('198765'));
  assert.ok(decoded.includes('ALS-2026-8492'));
  assert.ok(decoded.includes('Total Files Uploaded: 1'));
});

test('buildClientInviteMessage embeds portal URL and formatFileSize formats human readable units', () => {
  const invite = buildClientInviteMessage('https://portal.alshaheenaudit.qa');
  assert.ok(invite.includes('https://portal.alshaheenaudit.qa'));
  assert.ok(invite.includes('Al Shaheen Audit & Assurance'));

  assert.equal(formatFileSize(512), '512 B');
  assert.equal(formatFileSize(204800), '200 KB');
  assert.equal(formatFileSize(1572864), '1.50 MB');
});

test('FINANCIAL_YEARS spans from 2008 through future years and custom years validate cleanly', () => {
  const firstYear = Number(FINANCIAL_YEARS[0].replace('FY ', ''));
  assert.ok(firstYear >= 2030);
  assert.equal(FINANCIAL_YEARS[FINANCIAL_YEARS.length - 1], 'FY 2008');
  assert.ok(FINANCIAL_YEARS.includes('FY 2008'));
  assert.ok(FINANCIAL_YEARS.includes('FY 2015'));
  assert.ok(FINANCIAL_YEARS.includes('FY 2026'));
  assert.ok(FINANCIAL_YEARS.includes('FY 2030'));

  const customErrors = validateClientInfo({
    companyName: 'Pearl Logistics W.L.L.',
    crNumber: '125501',
    contactPerson: 'Tariq Al-Kuwari',
    mobileNumber: '+974 5511 2233',
    financialYear: 'FY 2035 (Apr – Mar)',
  });
  assert.deepEqual(customErrors, {});
  assert.equal(generateReferenceId('FY 2035 (Apr – Mar)', 4421), 'ALS-2035-4421');
});
