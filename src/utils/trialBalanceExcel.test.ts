import test from 'node:test';
import assert from 'node:assert/strict';
import * as XLSX from 'xlsx';
import {
  DEFAULT_TRIAL_BALANCE_EXPENSES,
  buildTrialBalanceFilename,
  buildTrialBalanceSummary,
  calculateTrialBalanceTotals,
  createDefaultTrialBalanceSheet,
  formatQarAmount,
  generateTrialBalanceExcelBytes,
  parseExpenseAmount,
} from './trialBalanceExcel';
import type { ClientInfo } from '../types/audit';

const SAMPLE_CLIENT: ClientInfo = {
  companyName: 'Al Rayyan Trading W.L.L.',
  crNumber: '114892',
  contactPerson: 'Khalid Al-Mansoori',
  mobileNumber: '+974 5518 4290',
  financialYear: 'FY 2026',
};

test('default Trial Balance sheet includes all 30 requested Qatar expense items', () => {
  const sheet = createDefaultTrialBalanceSheet();
  assert.equal(DEFAULT_TRIAL_BALANCE_EXPENSES.length, 30);
  assert.equal(sheet.rows.length, 30);
  assert.equal(sheet.rows[0].expenseName, 'Salary Expense');
  assert.equal(sheet.rows[1].expenseName, 'Office Rent');
  assert.equal(sheet.rows[20].expenseName, 'Staff Accommodation Expense');
  assert.equal(sheet.rows[29].expenseName, 'Interest Expense');
});

test('parseExpenseAmount and calculateTrialBalanceTotals sum numeric QAR inputs accurately', () => {
  assert.equal(parseExpenseAmount('12,500.50'), 12500.5);
  assert.equal(parseExpenseAmount(''), 0);
  assert.equal(parseExpenseAmount('-100'), 0);

  const sheet = createDefaultTrialBalanceSheet();
  sheet.rows[0].amount = '125000';
  sheet.rows[1].amount = '42000';
  sheet.rows[2].amount = '3500.25';
  sheet.rows.push({
    id: 'tb-custom-1',
    expenseName: 'Customs Clearance Fees',
    amount: '4500',
    notes: 'Hamad Port',
    isCustom: true,
  });

  const totals = calculateTrialBalanceTotals(sheet.rows);
  assert.equal(totals.filledRowCount, 4);
  assert.equal(totals.totalRowCount, 31);
  assert.equal(totals.totalAmount, 175000.25);
  assert.equal(formatQarAmount(totals.totalAmount), 'QAR 175,000.25');
});

test('generateTrialBalanceExcelBytes produces a valid readable .xlsx workbook with QID and custom rows', () => {
  const sheet = createDefaultTrialBalanceSheet();
  sheet.qatarId = '28463401234';
  sheet.rows[0].amount = '120000';
  sheet.rows[0].notes = '12 months WPS payroll';
  sheet.rows.push({
    id: 'custom-extra',
    expenseName: 'Qatar Chamber Renewal',
    amount: '2200',
    notes: 'Annual fee',
    isCustom: true,
  });

  const bytes = generateTrialBalanceExcelBytes(sheet, SAMPLE_CLIENT);
  assert.ok(bytes.byteLength > 1000);

  const workbook = XLSX.read(bytes, { type: 'array' });
  assert.deepEqual(workbook.SheetNames, ['Trial Balance Expenses']);

  const rows = XLSX.utils.sheet_to_json<(string | number)[]>(
    workbook.Sheets['Trial Balance Expenses'],
    { header: 1 }
  );

  // Verify header metadata & Qatar ID
  const flatText = rows.flat().map(String).join(' ');
  assert.ok(flatText.includes('Al Rayyan Trading W.L.L.'));
  assert.ok(flatText.includes('28463401234'));
  assert.ok(flatText.includes('Salary Expense'));
  assert.ok(flatText.includes('Qatar Chamber Renewal'));
  assert.ok(flatText.includes('TOTAL EXPENSES (QAR)'));
  assert.ok(flatText.includes('122200'));

  const summary = buildTrialBalanceSummary(sheet, SAMPLE_CLIENT);
  assert.ok(summary.includes('28463401234'));
  assert.ok(summary.includes('QAR 122,200.00'));
  assert.equal(
    buildTrialBalanceFilename(SAMPLE_CLIENT),
    'Al_Rayyan_Trading_W_L_L_Trial_Balance_FY2026.xlsx'
  );
});
