import * as XLSX from 'xlsx';
import type { ClientInfo, TrialBalanceRow, TrialBalanceSheetData } from '../types/audit';

export const DEFAULT_TRIAL_BALANCE_EXPENSES: readonly string[] = [
  'Salary Expense',
  'Office Rent',
  'Electricity Expense',
  'Water Expense',
  'Telephone Expense',
  'Internet Expense',
  'Stationery Expense',
  'Printing Expense',
  'Petrol Expense',
  'Vehicle Maintenance',
  'Office Maintenance',
  'Cleaning Expense',
  'Food & Refreshment',
  'Travelling Expense',
  'Advertisement Expense',
  'Bank Charges',
  'Professional Fees',
  'Government Fees',
  'Repairs & Maintenance',
  'Miscellaneous Expense',
  'Staff Accommodation Expense',
  'Staff Transportation',
  'Medical Expense',
  'Visa & Immigration Expense',
  'Insurance Expense',
  'Audit & Accounting Software',
  'Delivery Expense',
  'Depreciation Expense',
  'Legal Expense',
  'Interest Expense',
] as const;

export function createDefaultTrialBalanceSheet(): TrialBalanceSheetData {
  return {
    qatarId: '',
    rows: DEFAULT_TRIAL_BALANCE_EXPENSES.map((name, index) => ({
      id: `tb-default-${index + 1}`,
      expenseName: name,
      amount: '',
      notes: '',
      isCustom: false,
    })),
  };
}

export function parseExpenseAmount(raw: string): number {
  if (!raw) return 0;
  const cleaned = raw.replace(/,/g, '').trim();
  if (!cleaned) return 0;
  const num = Number(cleaned);
  return Number.isFinite(num) && num >= 0 ? num : 0;
}

export function calculateTrialBalanceTotals(rows: TrialBalanceRow[]): {
  totalAmount: number;
  filledRowCount: number;
  totalRowCount: number;
} {
  let totalAmount = 0;
  let filledRowCount = 0;

  for (const row of rows) {
    const val = parseExpenseAmount(row.amount);
    if (val > 0) {
      totalAmount += val;
      filledRowCount += 1;
    }
  }

  return {
    totalAmount: Math.round(totalAmount * 100) / 100,
    filledRowCount,
    totalRowCount: rows.length,
  };
}

export function formatQarAmount(amount: number): string {
  const safe = Number.isFinite(amount) ? amount : 0;
  return `QAR ${safe.toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

export function buildTrialBalanceFilename(clientInfo: ClientInfo): string {
  const fyClean =
    (clientInfo.financialYear || 'FY2026')
      .trim()
      .replace(/\s+/g, '')
      .replace(/[^a-zA-Z0-9_-]+/g, '_')
      .replace(/^_+|_+$/g, '')
      .slice(0, 24) || 'CustomFY';
  const companySlug = clientInfo.companyName
    .trim()
    .replace(/[^a-zA-Z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 32);

  if (companySlug) {
    return `${companySlug}_Trial_Balance_${fyClean}.xlsx`;
  }
  return `Trial_Balance_Expenses_${fyClean}.xlsx`;
}

export function buildTrialBalanceSummary(
  sheet: TrialBalanceSheetData,
  clientInfo: ClientInfo
): string {
  const totals = calculateTrialBalanceTotals(sheet.rows);
  const activeRows = sheet.rows.filter((r) => parseExpenseAmount(r.amount) > 0);
  const topLines = activeRows
    .slice(0, 6)
    .map((r) => `${r.expenseName}: ${formatQarAmount(parseExpenseAmount(r.amount))}`)
    .join(' | ');

  const parts = [
    `Al Shaheen Expense List – Trial Balance (${clientInfo.financialYear || 'FY 2026'})`,
    clientInfo.companyName.trim() ? `Company: ${clientInfo.companyName.trim()}` : null,
    clientInfo.crNumber.trim() ? `CR #: ${clientInfo.crNumber.trim()}` : null,
    sheet.qatarId.trim() ? `Qatar ID (QID): ${sheet.qatarId.trim()}` : null,
    `Entered Expense Lines: ${totals.filledRowCount} of ${totals.totalRowCount}`,
    `Total Expenses: ${formatQarAmount(totals.totalAmount)}`,
    topLines ? `Breakdown: ${topLines}${activeRows.length > 6 ? ` (+${activeRows.length - 6} more)` : ''}` : null,
  ].filter(Boolean);

  return parts.join(' — ');
}

export function buildTrialBalanceWorkbook(
  sheet: TrialBalanceSheetData,
  clientInfo: ClientInfo
): XLSX.WorkBook {
  const totals = calculateTrialBalanceTotals(sheet.rows);
  const today = new Date().toISOString().slice(0, 10);

  const aoa: (string | number)[][] = [
    ['Al Shaheen Audit & Assurance — Expense List (Trial Balance)'],
    ['Doha, State of Qatar · IFRS & ISA Year-End Audit Schedule'],
    [],
    ['Company Name', clientInfo.companyName.trim() || 'Not specified', 'Financial Year', clientInfo.financialYear || 'FY 2026'],
    ['Qatar CR Number', clientInfo.crNumber.trim() || 'Not specified', 'Qatar ID (QID)', sheet.qatarId.trim() || 'Not specified'],
    ['Contact Person', clientInfo.contactPerson.trim() || 'Not specified', 'Prepared Date', today],
    [],
    ['Sr. No.', 'Expense Account / Head', 'Amount (QAR)', 'Remarks / Notes'],
  ];

  sheet.rows.forEach((row, idx) => {
    const label = row.expenseName.trim() || `Custom Expense ${idx + 1}`;
    const amountVal = parseExpenseAmount(row.amount);
    aoa.push([idx + 1, label, amountVal, row.notes.trim()]);
  });

  aoa.push([]);
  aoa.push(['', 'TOTAL EXPENSES (QAR)', totals.totalAmount, `${totals.filledRowCount} active expense heads`]);

  const worksheet = XLSX.utils.aoa_to_sheet(aoa);

  // Clean column widths for immediate readability in Microsoft Excel
  worksheet['!cols'] = [
    { wch: 10 },
    { wch: 36 },
    { wch: 20 },
    { wch: 38 },
  ];

  // Format numeric currency cells cleanly in Excel
  const firstDataRow = 9; // 1-indexed Excel row for first expense item
  const lastDataRow = firstDataRow + sheet.rows.length - 1;
  const totalRowIndex = lastDataRow + 2;

  for (let r = firstDataRow; r <= lastDataRow; r++) {
    const cellRef = `C${r}`;
    if (worksheet[cellRef]) {
      worksheet[cellRef].z = '#,##0.00';
    }
  }
  const totalCellRef = `C${totalRowIndex}`;
  if (worksheet[totalCellRef]) {
    worksheet[totalCellRef].z = '#,##0.00';
  }

  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, 'Trial Balance Expenses');
  return workbook;
}

export function generateTrialBalanceExcelBytes(
  sheet: TrialBalanceSheetData,
  clientInfo: ClientInfo
): Uint8Array {
  const wb = buildTrialBalanceWorkbook(sheet, clientInfo);
  const out = XLSX.write(wb, { bookType: 'xlsx', type: 'array' }) as ArrayBuffer;
  return new Uint8Array(out);
}

export function generateTrialBalanceExcelFile(
  sheet: TrialBalanceSheetData,
  clientInfo: ClientInfo
): { fileName: string; blob: Blob; size: number; previewUrl: string } {
  const bytes = generateTrialBalanceExcelBytes(sheet, clientInfo);
  const fileName = buildTrialBalanceFilename(clientInfo);
  const mime =
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
  const blob = new Blob([bytes.buffer as ArrayBuffer], { type: mime });
  const previewUrl = URL.createObjectURL(blob);
  return {
    fileName,
    blob,
    size: blob.size,
    previewUrl,
  };
}
