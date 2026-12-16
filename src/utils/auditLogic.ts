import { AUDIT_DOCUMENTS, FIRM_NAME, FIRM_WHATSAPP_NUMBER } from '../data/auditDocuments';
import { UI_TRANSLATIONS, type Language } from '../i18n/translations';
import type {
  AuditSubmission,
  ClientInfo,
  ClientInfoErrors,
  DocumentDefinition,
  DocumentSlotState,
  ProgressSummary,
  SectionId,
} from '../types/audit';

export function calculateProgress(
  documents: DocumentDefinition[],
  slotStates: Record<string, DocumentSlotState>
): ProgressSummary {
  const coreDocs = documents.filter((d) => !d.optional);
  const totalCoreCount = coreDocs.length;

  let uploadedCoreCount = 0;
  let notApplicableCoreCount = 0;
  let totalFilesCount = 0;

  const bySection: ProgressSummary['bySection'] = {
    A: { completed: 0, total: 0, uploaded: 0, notApplicable: 0 },
    B: { completed: 0, total: 0, uploaded: 0, notApplicable: 0 },
    C: { completed: 0, total: 0, uploaded: 0, notApplicable: 0 },
  };

  for (const doc of documents) {
    const slot = slotStates[doc.id];
    const fileCount = slot?.files?.length ?? 0;
    const isUploaded = fileCount > 0;
    const isNA = Boolean(slot?.notApplicable) && !isUploaded;

    totalFilesCount += fileCount;

    if (!doc.optional) {
      bySection[doc.section].total += 1;
      if (isUploaded) {
        uploadedCoreCount += 1;
        bySection[doc.section].uploaded += 1;
        bySection[doc.section].completed += 1;
      } else if (isNA) {
        notApplicableCoreCount += 1;
        bySection[doc.section].notApplicable += 1;
        bySection[doc.section].completed += 1;
      }
    }
  }

  const completedCoreCount = uploadedCoreCount + notApplicableCoreCount;
  const pendingCoreCount = Math.max(0, totalCoreCount - completedCoreCount);
  const percentage =
    totalCoreCount === 0 ? 0 : Math.round((completedCoreCount / totalCoreCount) * 100);

  return {
    uploadedCoreCount,
    notApplicableCoreCount,
    completedCoreCount,
    pendingCoreCount,
    totalCoreCount,
    totalFilesCount,
    percentage,
    bySection,
  };
}

export function normalizeQatarPhone(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return '+974 ';
  const digits = trimmed.replace(/\D/g, '');
  if (digits.startsWith('974')) {
    const local = digits.slice(3, 11);
    if (!local) return '+974 ';
    if (local.length <= 4) return `+974 ${local}`;
    return `+974 ${local.slice(0, 4)} ${local.slice(4)}`;
  }
  const local = digits.slice(0, 8);
  if (!local) return '+974 ';
  if (local.length <= 4) return `+974 ${local}`;
  return `+974 ${local.slice(0, 4)} ${local.slice(4)}`;
}

export function extractLocalQatarDigits(phone: string): string {
  const digits = phone.replace(/\D/g, '');
  if (digits.startsWith('974')) {
    return digits.slice(3);
  }
  return digits;
}

export function validateClientInfo(
  info: ClientInfo,
  lang: Language = 'en'
): ClientInfoErrors {
  const errors: ClientInfoErrors = {};
  const t = UI_TRANSLATIONS[lang];

  if (!info.companyName.trim() || info.companyName.trim().length < 2) {
    errors.companyName = t.errCompanyName;
  }

  const crClean = info.crNumber.trim();
  if (!crClean || crClean.length < 3) {
    errors.crNumber = t.errCrNumber;
  }

  if (!info.contactPerson.trim() || info.contactPerson.trim().length < 2) {
    errors.contactPerson = t.errContactPerson;
  }

  const localDigits = extractLocalQatarDigits(info.mobileNumber);
  if (localDigits.length > 0 && localDigits.length < 8) {
    errors.mobileNumber = t.errMobileNumber;
  }

  if (!info.financialYear.trim()) {
    errors.financialYear = t.errFinancialYear;
  }

  return errors;
}

export function hasValidationErrors(errors: ClientInfoErrors): boolean {
  return Object.keys(errors).length > 0;
}

export function generateReferenceId(financialYear: string, randomDigits?: number): string {
  const yearMatch = financialYear.match(/\d{4}/);
  const year = yearMatch ? yearMatch[0] : String(new Date().getFullYear());
  const num =
    typeof randomDigits === 'number'
      ? Math.abs(Math.floor(randomDigits)) % 10000
      : Math.floor(1000 + Math.random() * 9000);
  const padded = String(num).padStart(4, '0');
  return `ALS-${year}-${padded}`;
}

export function formatFileSize(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 KB';
  if (bytes < 1024) return `${bytes} B`;
  const kb = bytes / 1024;
  if (kb < 1024) return `${kb.toFixed(kb >= 100 ? 0 : 1)} KB`;
  const mb = kb / 1024;
  return `${mb.toFixed(2)} MB`;
}

export function formatSubmissionDate(isoString: string, lang: Language = 'en'): string {
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return isoString;
  return date.toLocaleDateString(lang === 'ar' ? 'ar-QA' : 'en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

export function buildWhatsAppConfirmationMessage(
  submission: AuditSubmission,
  documents: DocumentDefinition[] = AUDIT_DOCUMENTS,
  lang: Language = 'en'
): string {
  const progress = calculateProgress(documents, submission.documents);
  if (lang === 'ar') {
    const lines = [
      `مرحباً فريق ${UI_TRANSLATIONS.ar.firmName}،`,
      '',
      'تم إرسال مستندات التدقيق السنوي عبر البوابة الإلكترونية.',
      `الشركة: ${submission.clientInfo.companyName}`,
      `رقم السجل التجاري: ${submission.clientInfo.crNumber}`,
      `السنة المالية: ${submission.clientInfo.financialYear}`,
      `مسؤول التواصل: ${submission.clientInfo.contactPerson}`,
      `الرقم المرجعي: ${submission.referenceId}`,
      `نسبة إكمال القائمة: ${progress.completedCoreCount} من ${progress.totalCoreCount} (${progress.percentage}%)`,
      `إجمالي الملفات المرفوعة: ${progress.totalFilesCount}`,
    ];
    if (submission.notes.trim()) {
      lines.push(`ملاحظات العميل: ${submission.notes.trim()}`);
    }
    lines.push('', 'يرجى تأكيد الاستلام. شكراً لكم.');
    return lines.join('\n');
  }

  const lines = [
    `Hello ${FIRM_NAME} Team,`,
    '',
    'We have submitted our Year-End Audit Documents via the portal.',
    `Company: ${submission.clientInfo.companyName}`,
    `Qatar CR Number: ${submission.clientInfo.crNumber}`,
    `Financial Year: ${submission.clientInfo.financialYear}`,
    `Contact Person: ${submission.clientInfo.contactPerson}`,
    `Reference ID: ${submission.referenceId}`,
    `Checklist Completed: ${progress.completedCoreCount} of ${progress.totalCoreCount} (${progress.percentage}%)`,
    `Total Files Uploaded: ${progress.totalFilesCount}`,
  ];

  if (submission.notes.trim()) {
    lines.push(`Client Notes: ${submission.notes.trim()}`);
  }

  lines.push('', 'Please confirm receipt. Thank you.');
  return lines.join('\n');
}

export function buildWhatsAppConfirmationUrl(
  submission: AuditSubmission,
  firmPhone: string = FIRM_WHATSAPP_NUMBER,
  lang: Language = 'en'
): string {
  const message = buildWhatsAppConfirmationMessage(submission, AUDIT_DOCUMENTS, lang);
  const cleanPhone = firmPhone.replace(/\D/g, '');
  return `https://wa.me/${cleanPhone}?text=${encodeURIComponent(message)}`;
}

export function buildClientInviteMessage(portalUrl: string, lang: Language = 'en'): string {
  if (lang === 'ar') {
    return [
      'عميلنا العزيز،',
      '',
      `تحية طيبة من ${UI_TRANSLATIONS.ar.firmName} (الدوحة، دولة قطر).`,
      '',
      'لتسهيل إجراءات التدقيق السنوي، يرجى رفع مستندات شركتكم المطلوبة مباشرة من الهاتف أو الكمبيوتر عبر رابط البوابة الآمنة أدناه:',
      portalUrl,
      '',
      'لا حاجة لكلمة مرور أو حساب — فقط أدخل اسم الشركة ورقم السجل التجاري وأرفق ملفات PDF أو Excel أو صور واضحة ثم اضغط إرسال.',
      '',
      'مع أطيب التحيات،',
      UI_TRANSLATIONS.ar.firmName,
    ].join('\n');
  }

  return [
    `Dear Valued Client,`,
    '',
    `Greetings from ${FIRM_NAME} (Doha, Qatar).`,
    '',
    `To make your Year-End Audit quick and effortless, please upload your required company documents directly from your phone or computer using our secure portal link below:`,
    portalUrl,
    '',
    `No password or account is needed — simply enter your Company Name & CR Number, attach PDFs, Excel sheets, or clear phone photos, and tap Submit.`,
    '',
    `Kind regards,`,
    `${FIRM_NAME}`,
  ].join('\n');
}

export function buildClientInviteWhatsAppUrl(portalUrl: string, lang: Language = 'en'): string {
  return `https://wa.me/?text=${encodeURIComponent(buildClientInviteMessage(portalUrl, lang))}`;
}

export function getSubmissionReviewCounts(
  submission: AuditSubmission,
  documents: DocumentDefinition[] = AUDIT_DOCUMENTS
): { verified: number; reuploadRequested: number; pending: number } {
  let verified = 0;
  let reuploadRequested = 0;
  let pending = 0;

  for (const doc of documents) {
    const slot = submission.documents[doc.id];
    if (!slot) continue;
    const hasActivity = slot.files.length > 0 || slot.notApplicable;
    if (!hasActivity) continue;

    if (slot.reviewStatus === 'verified') verified += 1;
    else if (slot.reviewStatus === 'reupload_requested') reuploadRequested += 1;
    else pending += 1;
  }

  return { verified, reuploadRequested, pending };
}

export function getSectionDocuments(sectionId: SectionId): DocumentDefinition[] {
  return AUDIT_DOCUMENTS.filter((doc) => doc.section === sectionId);
}
