import test from 'node:test';
import assert from 'node:assert/strict';
import { AUDIT_DOCUMENTS, DOCUMENT_SECTIONS } from '../data/auditDocuments';
import { DEFAULT_TRIAL_BALANCE_EXPENSES } from '../utils/trialBalanceExcel';
import {
  DOCUMENT_TRANSLATIONS,
  EXPENSE_ARABIC_LABELS,
  SECTION_TRANSLATIONS,
  UI_TRANSLATIONS,
  getExpenseDisplayLabel,
} from './translations';

test('every audit document has complete English and Arabic translations', () => {
  for (const doc of AUDIT_DOCUMENTS) {
    const en = DOCUMENT_TRANSLATIONS.en[doc.id];
    const ar = DOCUMENT_TRANSLATIONS.ar[doc.id];
    assert.ok(en?.title && en.description && en.acceptedHint, `Missing EN translation for ${doc.id}`);
    assert.ok(ar?.title && ar.description && ar.acceptedHint, `Missing AR translation for ${doc.id}`);
  }
});

test('every document section has English and Arabic translations', () => {
  for (const sec of DOCUMENT_SECTIONS) {
    const en = SECTION_TRANSLATIONS.en[sec.id];
    const ar = SECTION_TRANSLATIONS.ar[sec.id];
    assert.ok(en?.title && en.subtitle && en.shortLabel, `Missing EN section ${sec.id}`);
    assert.ok(ar?.title && ar.subtitle && ar.shortLabel, `Missing AR section ${sec.id}`);
  }
});

test('all 30 default Trial Balance expenses have Arabic display labels', () => {
  for (const item of DEFAULT_TRIAL_BALANCE_EXPENSES) {
    assert.ok(EXPENSE_ARABIC_LABELS[item], `Missing Arabic label for expense "${item}"`);
    assert.notEqual(getExpenseDisplayLabel('ar', item), item);
    assert.equal(getExpenseDisplayLabel('en', item), item);
  }
});

test('both English and Arabic UI translation packs expose matching keys', () => {
  const enKeys = Object.keys(UI_TRANSLATIONS.en).sort();
  const arKeys = Object.keys(UI_TRANSLATIONS.ar).sort();
  assert.deepEqual(arKeys, enKeys);
});
