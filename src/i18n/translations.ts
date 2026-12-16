import type { SectionId } from '../types/audit';

export type Language = 'en' | 'ar';

export interface DocumentTranslation {
  title: string;
  description: string;
  acceptedHint: string;
}

export interface SectionTranslation {
  code: string;
  title: string;
  subtitle: string;
  shortLabel: string;
}

export const DOCUMENT_TRANSLATIONS: Record<Language, Record<string, DocumentTranslation>> = {
  en: {
    'cr-copy': {
      title: 'Commercial Registration (CR)',
      description: 'Valid Qatar Commercial Registration (MOCI) PDF or clear photo.',
      acceptedHint: 'PDF or photo',
    },
    'trade-license': {
      title: 'Trade License (Municipality / Baladiya)',
      description: 'Current valid Commercial Permit issued by the Municipality.',
      acceptedHint: 'PDF or photo',
    },
    'computer-card': {
      title: 'Computer Card (Establishment ID)',
      description: 'Valid Qatar Establishment ID (QID Establishment Card) copy.',
      acceptedHint: 'PDF or photo',
    },
    'articles-of-association': {
      title: 'Articles of Association (AOA)',
      description: 'Company Memorandum of Association and any registered amendments.',
      acceptedHint: 'PDF or Word',
    },
    'partners-qids': {
      title: "Partners' / Signatories' QIDs",
      description: 'Clear front and back copies of Qatar IDs for all partners and authorized signatories.',
      acceptedHint: 'PDF or photos',
    },
    'tenancy-contracts': {
      title: 'Tenancy / Lease Contracts',
      description: 'Active office, showroom, warehouse, or accommodation lease agreements.',
      acceptedHint: 'PDF or photos',
    },
    'trial-balance': {
      title: 'Trial Balance',
      description: 'Year-end Trial Balance showing opening, movement, and closing figures.',
      acceptedHint: 'Excel or PDF',
    },
    'previous-audited-financials': {
      title: 'Previous Year Audited Financials',
      description: "Last year's signed audit report (mark N/A if this is your first audit).",
      acceptedHint: 'PDF copy',
    },
    'bank-statements': {
      title: 'Bank Statements (Full 12 Months)',
      description: 'All company bank account statements plus year-end balance confirmation letter.',
      acceptedHint: 'PDF or Excel',
    },
    'fixed-asset-register': {
      title: 'Fixed Asset Register',
      description: 'List of company vehicles, machinery, equipment & furniture plus new purchase invoices.',
      acceptedHint: 'Excel, PDF, or photos',
    },
  },
  ar: {
    'cr-copy': {
      title: 'السجل التجاري (CR)',
      description: 'نسخة سارية من السجل التجاري القطري (وزارة التجارة والصناعة) بصيغة PDF أو صورة واضحة.',
      acceptedHint: 'PDF أو صورة',
    },
    'trade-license': {
      title: 'الرخصة التجارية (البلدية)',
      description: 'تصريح تجاري ساري المفعول صادر عن البلدية.',
      acceptedHint: 'PDF أو صورة',
    },
    'computer-card': {
      title: 'قيد المنشأة (بطاقة الكمبيوتر)',
      description: 'نسخة سارية من بطاقة قيد المنشأة القطرية.',
      acceptedHint: 'PDF أو صورة',
    },
    'articles-of-association': {
      title: 'عقد التأسيس والنظام الأساسي',
      description: 'عقد تأسيس الشركة وأي تعديلات رسمية مسجلة.',
      acceptedHint: 'PDF أو Word',
    },
    'partners-qids': {
      title: 'البطاقات الشخصية للشركاء والمفوضين',
      description: 'صور واضحة للوجهين للبطاقة الشخصية القطرية لجميع الشركاء والمفوضين بالتوقيع.',
      acceptedHint: 'PDF أو صور',
    },
    'tenancy-contracts': {
      title: 'عقود الإيجار',
      description: 'عقود الإيجار السارية للمكتب أو المعرض أو المستودع أو سكن الموظفين.',
      acceptedHint: 'PDF أو صور',
    },
    'trial-balance': {
      title: 'ميزان المراجعة',
      description: 'ميزان المراجعة لنهاية السنة المالية يوضح الأرصدة الافتتاحية والحركات والختامية.',
      acceptedHint: 'Excel أو PDF',
    },
    'previous-audited-financials': {
      title: 'القوائم المالية المدققة للسنة السابقة',
      description: 'تقرير التدقيق المعتمد للعام الماضي (اختر غير منطبق إذا كان هذا أول تدقيق للشركة).',
      acceptedHint: 'نسخة PDF',
    },
    'bank-statements': {
      title: 'كشوف الحسابات البنكية (12 شهراً كاملاً)',
      description: 'كشوف الحسابات لجميع البنوك بالإضافة إلى شهادة رصيد نهاية السنة.',
      acceptedHint: 'PDF أو Excel',
    },
    'fixed-asset-register': {
      title: 'سجل الأصول الثابتة',
      description: 'كشف السيارات والآلات والمعدات والأثاث مع فواتير المشتريات الجديدة.',
      acceptedHint: 'Excel أو PDF أو صور',
    },
  },
};

export const SECTION_TRANSLATIONS: Record<Language, Record<SectionId, SectionTranslation>> = {
  en: {
    A: {
      code: 'Section A',
      title: 'Company Legal & Qatar Registration Documents',
      subtitle: 'Valid MOCI, Baladiya, AOA, partner QIDs, and tenancy/lease contracts',
      shortLabel: 'A. Legal',
    },
    B: {
      code: 'Section B',
      title: 'Core Accounting & Financial Records',
      subtitle: 'IFRS & ISA compliant trial balance and prior year audited financial reports',
      shortLabel: 'B. Accounting',
    },
    C: {
      code: 'Section C',
      title: 'Banking & Fixed Assets',
      subtitle: 'Full 12-month bank statements, balance confirmations, and fixed asset schedules',
      shortLabel: 'C. Banking',
    },
  },
  ar: {
    A: {
      code: 'القسم أ',
      title: 'المستندات القانونية والتسجيل في قطر',
      subtitle: 'السجل التجاري، الرخصة التجارية، قيد المنشأة، عقد التأسيس، بطاقات الشركاء، وعقود الإيجار',
      shortLabel: 'أ. القانونية',
    },
    B: {
      code: 'القسم ب',
      title: 'السجلات المحاسبية والمالية الأساسية',
      subtitle: 'ميزان المراجعة والتقارير المالية المدققة للعام السابق وفق المعايير الدولية (IFRS و ISA)',
      shortLabel: 'ب. المحاسبة',
    },
    C: {
      code: 'القسم ج',
      title: 'البنوك والأصول الثابتة',
      subtitle: 'كشوف الحسابات البنكية لمدة 12 شهراً، شهادات الأرصدة، وجدول الأصول الثابتة',
      shortLabel: 'ج. البنوك',
    },
  },
};

export const EXPENSE_ARABIC_LABELS: Record<string, string> = {
  'Salary Expense': 'مصروف الرواتب والأجور',
  'Office Rent': 'إيجار المكتب',
  'Electricity Expense': 'مصروف الكهرباء',
  'Water Expense': 'مصروف المياه',
  'Telephone Expense': 'مصروف الهاتف',
  'Internet Expense': 'مصروف الإنترنت',
  'Stationery Expense': 'مصروف القرطاسية',
  'Printing Expense': 'مصروف الطباعة',
  'Petrol Expense': 'مصروف الوقود والبترول',
  'Vehicle Maintenance': 'صيانة المركبات',
  'Office Maintenance': 'صيانة المكتب',
  'Cleaning Expense': 'مصروف التنظيف',
  'Food & Refreshment': 'الضيافة والأغذية والمشروبات',
  'Travelling Expense': 'مصروف السفر والتنقلات',
  'Advertisement Expense': 'مصروف الدعاية والإعلان',
  'Bank Charges': 'العمولات والمصاريف البنكية',
  'Professional Fees': 'الأتعاب المهنية والاستشارية',
  'Government Fees': 'الرسوم الحكومية',
  'Repairs & Maintenance': 'الإصلاحات والصيانة',
  'Miscellaneous Expense': 'مصروفات متنوعة ونثرية',
  'Staff Accommodation Expense': 'مصروف سكن الموظفين',
  'Staff Transportation': 'مواصلات الموظفين',
  'Medical Expense': 'المصاريف الطبية',
  'Visa & Immigration Expense': 'رسوم التأشيرات والجوازات',
  'Insurance Expense': 'مصروف التأمين',
  'Audit & Accounting Software': 'برامج المحاسبة والتدقيق',
  'Delivery Expense': 'مصروف التوصيل والشحن',
  'Depreciation Expense': 'مصروف الإهلاك',
  'Legal Expense': 'المصاريف القانونية',
  'Interest Expense': 'مصروف الفوائد التمويلية',
};

export const UI_TRANSLATIONS = {
  en: {
    pageTitle: 'Al Shaheen Audit & Assurance — Year-End Document Portal',
    firmName: 'Al Shaheen Audit & Assurance',
    firmSubtitleReceipt: 'Certified Public Accountants & Auditors · Doha, State of Qatar',
    firmLocation: 'Doha, State of Qatar',
    navCompanyDetails: 'Company Details',
    navLegal: 'Legal',
    navAccounting: 'Accounting',
    navBanking: 'Banking',
    navAria: 'Portal sections',
    whatsappHelp: 'WhatsApp Help',
    helpShort: 'Help',
    whatsappHelpPrefill:
      'Hello Al Shaheen Audit & Assurance, I need assistance uploading our Year-End Audit documents.',
    heroEyebrow: 'Year-End Audit Document Collection Portal · Doha, State of Qatar',
    heroTitle: 'Upload Your Year-End Audit Documents',
    heroDescBefore:
      'Enter your company details and attach PDFs, Excel files, Word documents, or phone photos. Any item that does not apply to your business can be marked ',
    heroDescNA: 'Not Applicable (N/A)',
    heroDescAfter: '.',
    // Sticky progress
    progressRegionAria: 'Document upload progress',
    progressBarAria: 'Audit document checklist completion percentage',
    jumpNavAria: 'Jump to document section',
    docsUploadedOf: (uploaded: number, total: number) =>
      `${uploaded} of ${total} Documents Uploaded`,
    naCount: (count: number) => `${count} N/A`,
    percentComplete: (pct: number) => `${pct}% Complete`,
    filesAttached: (count: number) =>
      `${count} ${count === 1 ? 'file' : 'files'} attached`,
    // Step 1
    step1Eyebrow: 'Step 1 of 3',
    step1Title: 'Company & Contact Information',
    step1HintBefore: 'Signed-in Client Portal · All fields marked ',
    step1HintAfter: ' are required',
    companyNameLabel: 'Company Name',
    companyNamePlaceholder: 'e.g., Al Rayyan Trading W.L.L.',
    crNumberLabel: 'Qatar CR Number',
    crNumberPlaceholder: 'e.g., 114892',
    financialYearLabel: 'Audit Financial Year',
    financialYearPlaceholder: 'e.g., FY 2026 or type any year',
    financialYearToggleLabel: 'Show financial year list',
    financialYearUseCustom: (value: string) => `Use "${value}"`,
    financialYearOption: (fy: string) => `${fy} (Jan – Dec)`,
    contactPersonLabel: 'Contact Person Name',
    contactPersonPlaceholder: 'e.g., Khalid Al-Mansoori',
    mobileNumberLabel: 'WhatsApp / Mobile Number',
    mobileNumberPlaceholder: '+974 5512 3456',
    // Validation errors
    errCompanyName: 'Please enter your registered company name.',
    errCrNumber: 'Please enter a valid Qatar CR Number (e.g., 114892).',
    errContactPerson: 'Please enter the contact person name.',
    errMobileNumber: 'Please enter a valid 8-digit Qatar mobile number.',
    errFinancialYear: 'Please enter or select the audit financial year.',
    errStep1Banner:
      'Please complete the required company and contact fields in Step 1 before submitting.',
    errNoFilesBanner:
      'Please upload at least one audit document (or mark non-applicable items as N/A) before submitting.',
    // Section & Card
    sectionCompleted: (done: number, total: number) => `${done} of ${total} completed`,
    statusUploaded: 'Uploaded',
    statusMarkedNA: 'Marked N/A',
    statusPending: 'Pending',
    statusOptional: 'Optional',
    btnUploadDoc: 'Upload Document',
    btnAddMoreFiles: 'Add More Files',
    btnAddFile: 'Add File',
    btnEditExcelSheet: 'Edit Excel Sheet',
    btnOpenTrialBalance: 'Open Trial Balance Sheet',
    btnOrUploadExisting: 'Or Upload Existing Excel / PDF',
    checkboxNA: 'Not Applicable (N/A)',
    hintExcelOrPdf: 'Excel Sheet or PDF',
    hintAllFormats: 'PDF, Excel, Word, Photo',
    // Step 3
    step3Eyebrow: 'Step 3 of 3',
    step3Title: 'General Notes & Submit Audit Package',
    step3Subtitle:
      'Add any comments for your assigned auditor (for example, missing pages that will follow later).',
    notesLabel: 'General Notes / Remarks (Optional)',
    notesPlaceholder:
      'Example: Bank balance confirmation letter will be issued by QNB next week. We have no warehouse inventory.',
    readyToSubmit: (files: number, completed: number, total: number, pct: number) =>
      `Ready to submit: ${files} ${files === 1 ? 'file' : 'files'} attached · ${completed} of ${total} checklist items addressed (${pct}%)`,
    receiptAssurance:
      'You will receive an official Submission Reference ID and WhatsApp confirmation receipt.',
    btnSubmitAll: 'Submit All Audit Documents',
    // Footer
    footerSubline:
      'IFRS & ISA Compliant Year-End Document Collection · Confidential Client Portal',
    btnAuditorLogin: 'Auditor Login',
    // Trial Balance Modal
    tbModalTitle: 'Expense List – Trial Balance (Excel Sheet)',
    tbModalSubtitleDefault: 'Year-End Expense Schedule',
    tbModalSubtitleHint: 'Edit rows, add new items, then upload',
    tbBtnDownload: 'Download Excel (.xlsx)',
    tbBtnDownloaded: 'Excel Downloaded',
    tbBtnUploadOwn: 'Upload Own File',
    tbQidLabel: 'Qatar ID (QID) — Signatory / Owner',
    tbQidPlaceholder: 'e.g., 28463401234',
    tbSearchLabel: 'Quick Find Expense Item',
    tbSearchPlaceholder: 'Search e.g., Salary, Rent, Visa...',
    tbBtnAddRow: 'Add Row',
    tbColExpense: 'Expense Account / Head',
    tbColAmount: 'Amount (QAR)',
    tbColRemarks: 'Remarks (Optional)',
    tbColAction: 'Action',
    tbNoMatch: (q: string) => `No expense rows match "${q}"`,
    tbBtnAddNewMatch: 'Add as New Expense Row',
    tbPlaceholderExpense: 'Enter expense name...',
    tbPlaceholderNote: 'Optional note',
    tbBtnAddCustom: 'Add Expense Row (Custom Item)',
    tbTotalLabel: (filled: number, total: number) =>
      `Total Expenses (${filled} of ${total} rows entered)`,
    tbBtnCancel: 'Cancel',
    tbBtnSaveUpload: 'Save & Upload Trial Balance',
    // Submission Receipt
    receiptRefLabel: 'Submission Reference ID',
    receiptTitle: 'Audit Documents Submitted',
    receiptThankYou: (contact: string, company: string) =>
      `Thank you, ${contact}. Your year-end audit package for ${company} has been received and logged for our audit team in Doha.`,
    receiptBtnWhatsApp: 'Send Confirmation via WhatsApp',
    receiptBtnPrint: 'Print Receipt',
    receiptWhatsAppNote:
      'Tapping WhatsApp opens a pre-filled confirmation message with your Company Name, CR Number, Reference ID, and file count so our audit desk is notified immediately.',
    receiptSummaryHeading: 'Submission Summary',
    receiptContactWhatsApp: 'Contact Person & WhatsApp',
    receiptFyDate: 'Audit Financial Year & Date',
    receiptCompletion: 'Checklist Completion',
    receiptItemsAddressed: (completed: number, total: number, pct: number) =>
      `${completed} of ${total} items addressed (${pct}%)`,
    receiptTotalFiles: 'Total Files Uploaded',
    receiptFileCount: (count: number) => `${count} ${count === 1 ? 'file' : 'files'}`,
    receiptClientNotes: 'Client Notes / Remarks',
    receiptUploadedHeading: (cats: number, files: number) =>
      `Uploaded Documents (${cats} categories · ${files} files)`,
    receiptNoFiles:
      'No files were attached in this submission. You may start a new upload whenever your documents are ready.',
    receiptMarkedNA: (count: number) => `Marked Not Applicable (${count})`,
    receiptKeepRefBefore: 'Keep your Reference ID ',
    receiptKeepRefAfter: ' for your records.',
    receiptBtnSubmitAnother: 'Submit Another Company',
    // Auditor PIN Modal
    pinTitle: 'Auditor Access',
    pinLabel: 'Enter 4-Digit Auditor PIN',
    pinDemoHint: 'Demo PIN:',
    pinError: 'Incorrect PIN. Please enter the 4-digit auditor access PIN.',
    pinBtnCancel: 'Cancel',
    pinBtnOpen: 'Open Dashboard',
    // File Preview Modal
    previewUploadedPrefix: 'Uploaded',
    previewExtractTitle: 'Document Extract Summary',
    previewReadyText:
      'This file is attached and ready for audit review. Download or open it directly to inspect the full document contents.',
    previewBtnDownload: 'Download File',
    previewBtnClose: 'Close',
    // Admin Dashboard
    adminTitleBreadcrumb: 'Auditor Dashboard',
    adminBtnPortalShort: 'Portal',
    adminBtnPortal: 'Client Portal',
    adminBackAll: 'Back to All Client Submissions',
    adminMsgClient: 'Message Client on WhatsApp',
    adminSubmittedPrefix: 'Submitted',
    adminContactPrefix: 'Contact:',
    adminKpiCompletion: 'Completion',
    adminKpiVerified: 'Verified',
    adminKpiReupload: 'Re-upload',
    adminClientRemarks: 'Client Remarks',
    adminClientMarkedNA: '· Client marked N/A',
    adminNoFileYet: 'No file uploaded yet.',
    adminReuploadReasonLabel: 'Reason / instruction for client re-upload',
    adminReuploadPlaceholder: 'e.g., Please upload clear full-page PDF...',
    adminBtnVerified: 'Verified',
    adminBtnReupload: 'Re-upload Requested',
    adminHeroEyebrow: 'Al Shaheen Audit & Assurance · Doha',
    adminHeroTitle: 'Client Audit Submissions',
    adminHeroSubtitle:
      'Inspect uploaded IFRS / Qatar compliance files, verify documents, or share a client upload link.',
    adminBtnCopyInvite: 'Copy Client WhatsApp Invite Link',
    adminBtnInviteCopied: 'Invite Message Copied',
    adminBtnSendWhatsApp: 'Send via WhatsApp',
    adminInvitePreviewTitle: 'Ready-to-Send Client WhatsApp Invite',
    adminDismiss: 'Dismiss',
    adminStatClients: 'Submitted Clients',
    adminStatFiles: 'Total Files Received',
    adminStatVerified: 'Documents Verified',
    adminStatReupload: 'Re-upload Requested',
    adminSearchPlaceholder: 'Search company, CR number, or Reference ID...',
    adminYearFilterLabel: 'Financial Year',
    adminAllYears: 'All Years (2008 – 2026)',
    adminNoMatchesTitle: 'No matching client submissions',
    adminNoMatchesSubtitle:
      'Try clearing your search or selecting a different financial year.',
    adminThCompany: 'Company & Reference',
    adminThCr: 'CR Number',
    adminThFy: 'Financial Year',
    adminThProgress: 'Upload Progress',
    adminThReview: 'Audit Review',
    adminThSubmitted: 'Submitted',
    adminThAction: 'Action',
    adminItemsCount: (done: number, total: number) => `${done}/${total} items`,
    adminBtnInspect: 'Inspect Files',
    // Login & Role Hierarchy
    roleAdmin: 'Admin',
    roleUser: 'Staff User',
    roleClient: 'Client',
    loginPageHeading: 'Sign In to Audit Portal',
    loginPageSubheading:
      'One secure portal for Administrators, Staff Users, and Typing Centre Clients.',
    loginRoleHintAdmin: 'Administrator access — manage Staff Users, Clients, and all firm audits.',
    loginRoleHintUser: 'Staff User access — create Client logins and review your assigned audits.',
    loginRoleHintClient: 'Client / Typing Centre access — upload year-end audit documents securely.',
    loginUsernameLabel: 'Username',
    loginUsernamePlaceholder: 'Enter your username (e.g., rizwan)',
    loginPasswordLabel: 'Password',
    loginPasswordPlaceholder: 'Enter your password',
    loginBtnSignIn: 'Sign In',
    loginBtnSigningIn: 'Signing In...',
    loginShowPassword: 'Show password',
    loginHidePassword: 'Hide password',
    loginHierarchyTitle: 'Portal Access Structure',
    loginHierarchySubtitle:
      'Every account is strictly scoped to its tier so credentials and client files stay private.',
    loginTier1Title: '1. Administrator',
    loginTier1Desc: 'Creates Staff User usernames & passwords and oversees all teams and audits.',
    loginTier2Title: '2. Staff Users',
    loginTier2Desc: 'Creates Client / Typing Centre logins and reviews only their assigned clients.',
    loginTier3Title: '3. Typing Centre / Clients',
    loginTier3Desc: 'Submits company audit packages directly to their assigned Staff User.',
    loginNeedCredentialsNote:
      'Need login credentials? Contact your assigned Staff User or Al Shaheen Audit Administration.',
    // First-run Admin Setup
    setupHeading: 'Initial Administrator Setup',
    setupSubheading:
      'Create the primary Admin account to unlock Staff User and Client account management.',
    setupFullNameLabel: 'Administrator Full Name',
    setupFullNamePlaceholder: 'e.g., Rizwan',
    setupUsernameLabel: 'Admin Username',
    setupUsernamePlaceholder: 'e.g., rizwan',
    setupPhoneLabel: 'Mobile / WhatsApp (Optional)',
    setupPhonePlaceholder: '+974 5512 3456',
    setupPasswordLabel: 'Create Strong Password',
    setupConfirmPasswordLabel: 'Confirm Password',
    setupBtnCreate: 'Create Admin Account & Enter',
    setupBtnCreating: 'Creating Admin Account...',
    // Auth & Validation Errors
    authErrInvalidCredentials: 'Invalid username or password. Please check and try again.',
    authErrWeakPassword:
      'Password must be at least 8 characters and include both letters and numbers.',
    authErrPasswordMismatch: 'Passwords do not match.',
    authErrUsernameTaken: 'This username is already taken. Choose another one.',
    authErrInvalidUsername:
      'Username must be 3–32 characters (letters, numbers, dots, underscores, or hyphens).',
    authErrCurrentPasswordInvalid: 'Current password is incorrect.',
    authErrEnvAdminLocked:
      'Administrator credentials are managed by server environment settings.',
    authErrRateLimited: (seconds: number) =>
      `Too many sign-in attempts. Please wait ${seconds} seconds and try again.`,
    authErrGeneric: 'Unable to complete request. Please try again.',
    // Password Strength Meter
    strengthLabelWeak: 'Weak',
    strengthLabelFair: 'Fair',
    strengthLabelStrong: 'Strong',
    strengthLabelVeryStrong: 'Very Strong',
    strengthRuleLength: 'At least 8 characters',
    strengthRuleAlphaNum: 'Letters and numbers',
    strengthRuleMixed: 'Upper & lowercase or symbols',
    // Management Workspace Navigation & Header
    mgmtAdminWorkspace: 'Admin Management Console',
    mgmtUserWorkspace: 'Staff User Workspace',
    mgmtSignedInAs: 'Signed in as',
    mgmtAssignedAuditor: 'Assigned Auditor',
    mgmtBtnSignOut: 'Sign Out',
    mgmtBtnSigningOut: 'Signing Out...',
    mgmtBtnChangePassword: 'Change Password',
    mgmtBtnAdminProfile: 'Admin Profile',
    mgmtBtnBulkReset: 'Reset All Passwords',
    mgmtTabHierarchy: 'Hierarchy & Users',
    mgmtTabClients: 'Clients',
    mgmtTabMyClients: 'My Clients',
    mgmtTabSubmissions: 'Audit Submissions',
    // KPI & Stats
    mgmtStatUsers: 'Staff Users',
    mgmtStatClients: 'Clients (Typing Centres)',
    mgmtStatDirectClients: 'Direct Admin Clients',
    mgmtStatSubmissions: 'Audit Submissions',
    mgmtStatActiveAccounts: 'Active Accounts',
    // Actions & Account Modals
    mgmtBtnAddUser: 'Add Staff User',
    mgmtBtnAddClient: 'Add Client',
    mgmtBtnEdit: 'Edit',
    mgmtBtnResetPass: 'Reset Password',
    mgmtBtnSuspend: 'Suspend',
    mgmtBtnActivate: 'Activate',
    mgmtBtnDelete: 'Remove',
    mgmtStatusActive: 'Active',
    mgmtStatusSuspended: 'Suspended',
    mgmtDirectAdminLabel: 'Direct Admin',
    mgmtAssignedTo: 'Assigned to',
    mgmtClientsCount: (count: number) => `${count} ${count === 1 ? 'Client' : 'Clients'}`,
    mgmtLastSignIn: 'Last Sign-In',
    mgmtNeverSignedIn: 'Never signed in',
    mgmtSignInsCount: (count: number) => `${count} ${count === 1 ? 'sign-in' : 'sign-ins'}`,
    mgmtCopyUsername: 'Copy username',
    mgmtUsernameCopied: 'Copied',
    mgmtSearchAccounts: 'Search name, @username, or CR number...',
    mgmtFilterAllUsers: 'All Staff Users',
    mgmtNoUsersTitle: 'No Staff Users Created Yet',
    mgmtNoUsersSubtitle:
      'Add your first Staff User (for example, Hashan or Wafeq) so they can log in and create their own Clients.',
    mgmtNoClientsTitle: 'No Clients Created Yet',
    mgmtNoClientsSubtitle:
      'Create a Client / Typing Centre login with username and password so they can submit audit documents.',
    // Create / Edit / Reset / Delete Modals
    modalCreateUserTitle: 'Create Staff User Login',
    modalCreateUserSubtitle:
      'Set a username and strong password. The Staff User can log in and create their own Client accounts.',
    modalCreateClientTitle: 'Create Client (Typing Centre) Login',
    modalCreateClientSubtitle:
      'Set a username and strong password so this Client can sign in and submit company audit packages.',
    modalFullNameLabelUser: 'Staff User Name',
    modalFullNamePlaceholderUser: 'e.g., Hashan',
    modalFullNameLabelClient: 'Client / Typing Centre Name',
    modalFullNamePlaceholderClient: 'e.g., Al Rayyan Typing Centre',
    modalUsernameLabel: 'Login Username',
    modalUsernamePlaceholderUser: 'e.g., hashan',
    modalUsernamePlaceholderClient: 'e.g., alrayyan_tc',
    modalPasswordLabel: 'Login Password',
    modalNewPasswordOptionalLabel: 'New Password (leave blank to keep current)',
    modalBtnGenerate: 'Generate Strong',
    modalPhoneLabel: 'WhatsApp / Mobile (Optional)',
    modalPhonePlaceholder: '+974 5512 3456',
    modalCrLabel: 'Qatar CR Number (Optional)',
    modalCrPlaceholder: 'e.g., 114892',
    modalAssignUserLabel: 'Assign Under Staff User',
    modalBtnCreateAccount: 'Create Account',
    modalBtnCreating: 'Creating...',
    modalEditAccountTitle: 'Edit Account Details',
    modalEditAccountSubtitle:
      'Update details, rename username, reassign Staff User, or set a new password.',
    modalBtnSaveChanges: 'Save Changes',
    modalBtnSaving: 'Saving...',
    modalResetPassTitle: 'Reset Account Password',
    modalResetPassSubtitle: (name: string, username: string) =>
      `Set a new strong password for ${name} (@${username}). Any older sessions will be signed out immediately.`,
    modalBtnApplyReset: 'Save New Password',
    modalChangeOwnPassTitle: 'Change My Password',
    modalChangeOwnPassSubtitle:
      'Enter your current password and choose a new strong password.',
    modalCurrentPassLabel: 'Current Password',
    modalNewPassLabel: 'New Strong Password',
    modalConfirmNewPassLabel: 'Confirm New Password',
    modalBtnUpdatePass: 'Update Password',
    modalAdminProfileTitle: 'Administrator Profile',
    modalAdminProfileSubtitle:
      'Update your administrator display name, login username, or contact phone.',
    modalBulkResetTitle: 'Reset All User & Client Passwords',
    modalBulkResetWarning:
      'This will immediately generate fresh strong passwords for every Staff User and Client account and sign out all active sessions.',
    modalBulkResetBtn: 'Reset All Passwords Now',
    modalBulkResetDoneTitle: 'All Passwords Reset Successfully',
    modalBulkResetDoneSubtitle:
      'Download or copy these new credentials now. Passwords are stored securely hashed and cannot be viewed again after closing.',
    modalBtnDownloadAllTxt: 'Download All (.txt)',
    modalDeleteTitle: 'Remove Account',
    modalDeleteUserWarning: (name: string, clientCount: number) =>
      `Are you sure you want to remove Staff User "${name}"? ${
        clientCount > 0
          ? `Their ${clientCount} assigned Client login(s) will also be removed, while past audit submissions remain archived for Admin review.`
          : 'Past audit submissions will remain archived.'
      }`,
    modalDeleteClientWarning: (name: string) =>
      `Are you sure you want to remove Client "${name}"? They will no longer be able to sign in, while past audit submissions remain archived.`,
    modalBtnConfirmDelete: 'Remove Permanently',
    // Credentials Handover Banner / Modal
    credReadyTitle: 'Login Credentials Ready',
    credReadySubtitle:
      'Share or download this login card now. Passwords are stored securely encrypted and cannot be retrieved later.',
    credPortalLinkLabel: 'Portal Link',
    credBtnCopy: 'Copy Login Details',
    credBtnCopied: 'Copied to Clipboard',
    credBtnWhatsApp: 'Share via WhatsApp',
    credBtnDownloadCard: 'Download Login Card (.txt)',
    credBtnDone: 'Done',
    // Client Portal signed-in additions
    clientTabUpload: 'New Submission',
    clientTabHistory: 'My Submissions',
    clientNoHistoryTitle: 'No Audit Submissions Yet',
    clientNoHistorySubtitle:
      'Once you submit your company documents, your submission history and auditor verification updates will appear here.',
    clientSubmittingBtn: 'Submitting Documents...',
    clientSubmittedByLabel: 'Submitted by Client',
    clientAssignedToLabel: 'Assigned Staff User',
  },
  ar: {
    pageTitle: 'الشاهين للتدقيق والاستشارات — بوابة مستندات التدقيق السنوي',
    firmName: 'الشاهين للتدقيق والاستشارات',
    firmSubtitleReceipt: 'محاسبون قانونيون ومدققو حسابات معتمدون · الدوحة، دولة قطر',
    firmLocation: 'الدوحة، دولة قطر',
    navCompanyDetails: 'بيانات الشركة',
    navLegal: 'القانونية',
    navAccounting: 'المحاسبة',
    navBanking: 'البنوك',
    navAria: 'أقسام البوابة',
    whatsappHelp: 'مساعدة واتساب',
    helpShort: 'مساعدة',
    whatsappHelpPrefill:
      'مرحباً فريق الشاهين للتدقيق والاستشارات، أحتاج إلى مساعدة في رفع مستندات التدقيق السنوي.',
    heroEyebrow: 'بوابة استلام مستندات التدقيق السنوي · الدوحة، دولة قطر',
    heroTitle: 'ارفع مستندات التدقيق السنوي بسهولة',
    heroDescBefore:
      'أدخل بيانات شركتك وأرفق ملفات PDF أو Excel أو Word أو صوراً واضحة من هاتفك. أي مستند لا ينطبق على نشاطك يمكنك تحديده كـ ',
    heroDescNA: 'غير منطبق (N/A)',
    heroDescAfter: '.',
    // Sticky progress
    progressRegionAria: 'تقدم رفع المستندات',
    progressBarAria: 'نسبة إكمال قائمة مستندات التدقيق',
    jumpNavAria: 'الانتقال إلى قسم المستندات',
    docsUploadedOf: (uploaded: number, total: number) =>
      `تم رفع ${uploaded} من ${total} مستندات`,
    naCount: (count: number) => `${count} غير منطبق`,
    percentComplete: (pct: number) => `مكتمل ${pct}%`,
    filesAttached: (count: number) =>
      count === 1 ? 'ملف واحد مرفق' : `${count} ملفات مرفقة`,
    // Step 1
    step1Eyebrow: 'الخطوة 1 من 3',
    step1Title: 'بيانات الشركة والتواصل',
    step1HintBefore: 'بوابة العميل المسجلة · جميع الحقول المميزة بـ ',
    step1HintAfter: ' مطلوبة',
    companyNameLabel: 'اسم الشركة',
    companyNamePlaceholder: 'مثال: شركة الريان للتجارة ذ.م.م.',
    crNumberLabel: 'رقم السجل التجاري القطري',
    crNumberPlaceholder: 'مثال: 114892',
    financialYearLabel: 'السنة المالية للتدقيق',
    financialYearPlaceholder: 'مثال: FY 2026 أو اكتب أي سنة',
    financialYearToggleLabel: 'عرض قائمة السنوات المالية',
    financialYearUseCustom: (value: string) => `استخدام "${value}"`,
    financialYearOption: (fy: string) =>
      `${fy.replace('FY ', 'السنة المالية ')} (يناير – ديسمبر)`,
    contactPersonLabel: 'اسم مسؤول التواصل',
    contactPersonPlaceholder: 'مثال: خالد المنصوري',
    mobileNumberLabel: 'رقم الواتساب / الجوال',
    mobileNumberPlaceholder: '+974 5512 3456',
    // Validation errors
    errCompanyName: 'يرجى إدخال اسم الشركة المسجل.',
    errCrNumber: 'يرجى إدخال رقم سجل تجاري قطري صحيح (مثال: 114892).',
    errContactPerson: 'يرجى إدخال اسم الشخص المسؤول عن التواصل.',
    errMobileNumber: 'يرجى إدخال رقم جوال قطري صحيح مكون من 8 أرقام.',
    errFinancialYear: 'يرجى إدخال أو اختيار السنة المالية للتدقيق.',
    errStep1Banner:
      'يرجى استكمال بيانات الشركة والتواصل المطلوبة في الخطوة 1 قبل الإرسال.',
    errNoFilesBanner:
      'يرجى رفع مستند واحد على الأقل (أو تحديد المستندات غير المنطبقة كـ N/A) قبل الإرسال.',
    // Section & Card
    sectionCompleted: (done: number, total: number) => `مكتمل ${done} من ${total}`,
    statusUploaded: 'تم الرفع',
    statusMarkedNA: 'غير منطبق',
    statusPending: 'قيد الانتظار',
    statusOptional: 'اختياري',
    btnUploadDoc: 'رفع المستند',
    btnAddMoreFiles: 'إضافة ملفات أخرى',
    btnAddFile: 'إضافة ملف',
    btnEditExcelSheet: 'تعديل جدول Excel',
    btnOpenTrialBalance: 'فتح جدول ميزان المراجعة',
    btnOrUploadExisting: 'أو رفع ملف Excel / PDF جاهز',
    checkboxNA: 'غير منطبق (N/A)',
    hintExcelOrPdf: 'جدول Excel أو PDF',
    hintAllFormats: 'PDF، Excel، Word، صورة',
    // Step 3
    step3Eyebrow: 'الخطوة 3 من 3',
    step3Title: 'ملاحظات عامة وإرسال ملفات التدقيق',
    step3Subtitle:
      'أضف أي ملاحظات لفريق التدقيق (مثل الصفحات الناقصة التي سيتم إرسالها لاحقاً).',
    notesLabel: 'ملاحظات عامة (اختياري)',
    notesPlaceholder:
      'مثال: شهادة الرصيد البنكي ستصدر من بنك QNB الأسبوع القادم، ولا يوجد مخزون بضاعة.',
    readyToSubmit: (files: number, completed: number, total: number, pct: number) =>
      `جاهز للإرسال: ${files} ${files === 1 ? 'ملف مرفق' : 'ملفات مرفقة'} · تم إنجاز ${completed} من ${total} بنود (${pct}%)`,
    receiptAssurance:
      'ستحصل فور الإرسال على رقم مرجعي رسمي وإيصال تأكيد جاهز للإرسال عبر واتساب.',
    btnSubmitAll: 'إرسال جميع مستندات التدقيق',
    // Footer
    footerSubline:
      'استلام مستندات التدقيق السنوي وفق المعايير الدولية IFRS و ISA · بوابة عملاء سرية',
    btnAuditorLogin: 'دخول المدقق',
    // Trial Balance Modal
    tbModalTitle: 'قائمة المصروفات – ميزان المراجعة (جدول Excel)',
    tbModalSubtitleDefault: 'جدول مصروفات نهاية السنة',
    tbModalSubtitleHint: 'عدّل البنود أو أضف مصروفات جديدة ثم اضغط حفظ ورفع',
    tbBtnDownload: 'تحميل Excel (.xlsx)',
    tbBtnDownloaded: 'تم تحميل ملف Excel',
    tbBtnUploadOwn: 'رفع ملفك الخاص',
    tbQidLabel: 'رقم البطاقة الشخصية القطرية (QID) — المالك / المفوض',
    tbQidPlaceholder: 'مثال: 28463401234',
    tbSearchLabel: 'بحث سريع في بنود المصروفات',
    tbSearchPlaceholder: 'ابحث مثل: رواتب، إيجار، تأشيرات...',
    tbBtnAddRow: 'إضافة صف',
    tbColExpense: 'بند المصروف / الحساب',
    tbColAmount: 'المبلغ (ر.ق)',
    tbColRemarks: 'ملاحظات (اختياري)',
    tbColAction: 'حذف',
    tbNoMatch: (q: string) => `لا توجد بنود مصروفات تطابق "${q}"`,
    tbBtnAddNewMatch: 'إضافته كبند مصروف جديد',
    tbPlaceholderExpense: 'أدخل اسم المصروف...',
    tbPlaceholderNote: 'ملاحظة اختيارية',
    tbBtnAddCustom: 'إضافة بند مصروف جديد',
    tbTotalLabel: (filled: number, total: number) =>
      `إجمالي المصروفات (تم إدخال ${filled} من ${total} بنداً)`,
    tbBtnCancel: 'إلغاء',
    tbBtnSaveUpload: 'حفظ ورفع ميزان المراجعة',
    // Submission Receipt
    receiptRefLabel: 'الرقم المرجعي للتقديم',
    receiptTitle: 'تم إرسال مستندات التدقيق بنجاح',
    receiptThankYou: (contact: string, company: string) =>
      `شكراً لك يا ${contact}. تم استلام ملفات التدقيق السنوي الخاصة بشركة ${company} وتسجيلها لدى فريق التدقيق في الدوحة.`,
    receiptBtnWhatsApp: 'إرسال التأكيد عبر واتساب',
    receiptBtnPrint: 'طباعة الإيصال',
    receiptWhatsAppNote:
      'الضغط على واتساب يفتح رسالة تأكيد جاهزة تحتوي على اسم الشركة ورقم السجل التجاري والرقم المرجعي وعدد الملفات لإشعار مكتب التدقيق فوراً.',
    receiptSummaryHeading: 'ملخص التقديم',
    receiptContactWhatsApp: 'مسؤول التواصل والواتساب',
    receiptFyDate: 'السنة المالية وتاريخ التقديم',
    receiptCompletion: 'نسبة إكمال القائمة',
    receiptItemsAddressed: (completed: number, total: number, pct: number) =>
      `تم إنجاز ${completed} من ${total} بنود (${pct}%)`,
    receiptTotalFiles: 'إجمالي الملفات المرفوعة',
    receiptFileCount: (count: number) =>
      count === 1 ? 'ملف واحد' : `${count} ملفات`,
    receiptClientNotes: 'ملاحظات العميل',
    receiptUploadedHeading: (cats: number, files: number) =>
      `المستندات المرفوعة (${cats} فئات · ${files} ملفات)`,
    receiptNoFiles:
      'لم يتم إرفاق ملفات في هذا التقديم. يمكنك بدء رفع جديد في أي وقت تكون فيه المستندات جاهزة.',
    receiptMarkedNA: (count: number) => `البنود المحددة كـ غير منطبق (${count})`,
    receiptKeepRefBefore: 'احتفظ بالرقم المرجعي ',
    receiptKeepRefAfter: ' لسجلاتك.',
    receiptBtnSubmitAnother: 'تقديم مستندات شركة أخرى',
    // Auditor PIN Modal
    pinTitle: 'دخول المدققين',
    pinLabel: 'أدخل رمز الدخول المكون من 4 أرقام',
    pinDemoHint: 'الرمز التجريبي:',
    pinError: 'رمز الدخول غير صحيح. يرجى إدخال رمز المدقق المكون من 4 أرقام.',
    pinBtnCancel: 'إلغاء',
    pinBtnOpen: 'فتح لوحة التحكم',
    // File Preview Modal
    previewUploadedPrefix: 'تاريخ الرفع',
    previewExtractTitle: 'ملخص محتوى المستند',
    previewReadyText:
      'هذا الملف مرفق وجاهز لمراجعة المدقق. يمكنك تحميله أو فتحه مباشرة للاطلاع على كامل التفاصيل.',
    previewBtnDownload: 'تحميل الملف',
    previewBtnClose: 'إغلاق',
    // Admin Dashboard
    adminTitleBreadcrumb: 'لوحة تحكم المدقق',
    adminBtnPortalShort: 'البوابة',
    adminBtnPortal: 'بوابة العملاء',
    adminBackAll: 'العودة إلى جميع طلبات العملاء',
    adminMsgClient: 'مراسلة العميل عبر واتساب',
    adminSubmittedPrefix: 'تاريخ التقديم',
    adminContactPrefix: 'مسؤول التواصل:',
    adminKpiCompletion: 'الإنجاز',
    adminKpiVerified: 'معتمد',
    adminKpiReupload: 'إعادة رفع',
    adminClientRemarks: 'ملاحظات العميل',
    adminClientMarkedNA: '· حدده العميل غير منطبق',
    adminNoFileYet: 'لم يتم رفع ملف بعد.',
    adminReuploadReasonLabel: 'سبب طلب إعادة الرفع / تعليمات للعميل',
    adminReuploadPlaceholder: 'مثال: يرجى رفع نسخة PDF واضحة وكاملة...',
    adminBtnVerified: 'معتمد',
    adminBtnReupload: 'طلب إعادة رفع',
    adminHeroEyebrow: 'الشاهين للتدقيق والاستشارات · الدوحة',
    adminHeroTitle: 'تقديمات مستندات العملاء',
    adminHeroSubtitle:
      'مراجعة ملفات الامتثال القطري والمعايير الدولية، واعتماد المستندات، ومشاركة رابط الرفع مع العملاء.',
    adminBtnCopyInvite: 'نسخ رسالة دعوة واتساب للعميل',
    adminBtnInviteCopied: 'تم نسخ رسالة الدعوة',
    adminBtnSendWhatsApp: 'إرسال عبر واتساب',
    adminInvitePreviewTitle: 'رسالة دعوة جاهزة للإرسال عبر واتساب',
    adminDismiss: 'إغلاق',
    adminStatClients: 'الشركات المقدمة',
    adminStatFiles: 'إجمالي الملفات المستلمة',
    adminStatVerified: 'المستندات المعتمدة',
    adminStatReupload: 'طلبات إعادة الرفع',
    adminSearchPlaceholder: 'ابحث باسم الشركة، رقم السجل، أو الرقم المرجعي...',
    adminYearFilterLabel: 'السنة المالية',
    adminAllYears: 'جميع السنوات (2008 – 2026)',
    adminNoMatchesTitle: 'لا توجد نتائج مطابقة',
    adminNoMatchesSubtitle: 'جرّب مسح البحث أو اختيار سنة مالية أخرى.',
    adminThCompany: 'الشركة والرقم المرجعي',
    adminThCr: 'السجل التجاري',
    adminThFy: 'السنة المالية',
    adminThProgress: 'تقدم الرفع',
    adminThReview: 'حالة المراجعة',
    adminThSubmitted: 'تاريخ التقديم',
    adminThAction: 'إجراء',
    adminItemsCount: (done: number, total: number) => `${done}/${total} بنود`,
    adminBtnInspect: 'مراجعة الملفات',
    // Login & Role Hierarchy
    roleAdmin: 'المدير',
    roleUser: 'موظف / مستخدم',
    roleClient: 'عميل / مركز طباعة',
    loginPageHeading: 'تسجيل الدخول إلى بوابة التدقيق',
    loginPageSubheading:
      'بوابة واحدة آمنة للمدير، وموظفي التدقيق، وعملاء مراكز الطباعة.',
    loginRoleHintAdmin: 'دخول المدير — إدارة الموظفين والعملاء وجميع ملفات التدقيق.',
    loginRoleHintUser: 'دخول الموظف — إنشاء حسابات العملاء ومراجعة طلبات عملائك فقط.',
    loginRoleHintClient: 'دخول العميل / مركز الطباعة — رفع مستندات التدقيق السنوي بأمان.',
    loginUsernameLabel: 'اسم المستخدم',
    loginUsernamePlaceholder: 'أدخل اسم المستخدم (مثال: rizwan)',
    loginPasswordLabel: 'كلمة المرور',
    loginPasswordPlaceholder: 'أدخل كلمة المرور',
    loginBtnSignIn: 'تسجيل الدخول',
    loginBtnSigningIn: 'جاري تسجيل الدخول...',
    loginShowPassword: 'إظهار كلمة المرور',
    loginHidePassword: 'إخفاء كلمة المرور',
    loginHierarchyTitle: 'هيكل صلاحيات البوابة',
    loginHierarchySubtitle:
      'كل حساب معزول بصلاحياته الخاصة للحفاظ على سرية بيانات الدخول وملفات العملاء.',
    loginTier1Title: '1. المدير (Admin)',
    loginTier1Desc: 'ينشئ أسماء المستخدمين وكلمات المرور للموظفين ويشرف على جميع الفرق والتدقيق.',
    loginTier2Title: '2. الموظفون (Users)',
    loginTier2Desc: 'ينشئ بيانات الدخول للعملاء ومراكز الطباعة ويراجع ملفات عملائه فقط.',
    loginTier3Title: '3. العملاء / مراكز الطباعة',
    loginTier3Desc: 'يرسل ملفات التدقيق السنوي مباشرة إلى الموظف المسؤول عنه.',
    loginNeedCredentialsNote:
      'تحتاج إلى اسم مستخدم وكلمة مرور؟ تواصل مع الموظف المسؤول عنك أو إدارة الشاهين للتدقيق.',
    // First-run Admin Setup
    setupHeading: 'إعداد حساب المدير الأولي',
    setupSubheading:
      'أنشئ حساب المدير الرئيسي لبدء إضافة الموظفين وإدارة حسابات العملاء.',
    setupFullNameLabel: 'الاسم الكامل للمدير',
    setupFullNamePlaceholder: 'مثال: رضوان',
    setupUsernameLabel: 'اسم مستخدم المدير',
    setupUsernamePlaceholder: 'مثال: rizwan',
    setupPhoneLabel: 'رقم الجوال / الواتساب (اختياري)',
    setupPhonePlaceholder: '+974 5512 3456',
    setupPasswordLabel: 'إنشاء كلمة مرور قوية',
    setupConfirmPasswordLabel: 'تأكيد كلمة المرور',
    setupBtnCreate: 'إنشاء حساب المدير والدخول',
    setupBtnCreating: 'جاري إنشاء حساب المدير...',
    // Auth & Validation Errors
    authErrInvalidCredentials: 'اسم المستخدم أو كلمة المرور غير صحيحة. يرجى التحقق والمحاولة مرة أخرى.',
    authErrWeakPassword:
      'يجب أن تتكون كلمة المرور من 8 أحرف على الأقل وتحتوي على حروف وأرقام.',
    authErrPasswordMismatch: 'كلمتا المرور غير متطابقتين.',
    authErrUsernameTaken: 'اسم المستخدم هذا مستخدم بالفعل. يرجى اختيار اسم آخر.',
    authErrInvalidUsername:
      'يجب أن يتكون اسم المستخدم من 3 إلى 32 حرفاً (حروف إنجليزية، أرقام، نقطة، شرطة سفلية أو شرطة).',
    authErrCurrentPasswordInvalid: 'كلمة المرور الحالية غير صحيحة.',
    authErrEnvAdminLocked:
      'بيانات المدير مُدارة من إعدادات بيئة الخادم.',
    authErrRateLimited: (seconds: number) =>
      `محاولات دخول فاشلة كثيرة. يرجى الانتظار ${seconds} ثانية ثم المحاولة مجدداً.`,
    authErrGeneric: 'تعذر إتمام الطلب. يرجى المحاولة مرة أخرى.',
    // Password Strength Meter
    strengthLabelWeak: 'ضعيفة',
    strengthLabelFair: 'متوسطة',
    strengthLabelStrong: 'قوية',
    strengthLabelVeryStrong: 'قوية جداً',
    strengthRuleLength: '8 أحرف على الأقل',
    strengthRuleAlphaNum: 'حروف وأرقام معاً',
    strengthRuleMixed: 'حروف كبيرة وصغيرة أو رموز',
    // Management Workspace Navigation & Header
    mgmtAdminWorkspace: 'لوحة إدارة المدير',
    mgmtUserWorkspace: 'مساحة عمل الموظف',
    mgmtSignedInAs: 'مسجل الدخول باسم',
    mgmtAssignedAuditor: 'الموظف المسؤول',
    mgmtBtnSignOut: 'تسجيل الخروج',
    mgmtBtnSigningOut: 'جاري الخروج...',
    mgmtBtnChangePassword: 'تغيير كلمة المرور',
    mgmtBtnAdminProfile: 'ملف المدير',
    mgmtBtnBulkReset: 'إعادة تعيين جميع كلمات المرور',
    mgmtTabHierarchy: 'الهيكل والموظفون',
    mgmtTabClients: 'العملاء',
    mgmtTabMyClients: 'عملائي',
    mgmtTabSubmissions: 'ملفات التدقيق',
    // KPI & Stats
    mgmtStatUsers: 'الموظفون',
    mgmtStatClients: 'العملاء (مراكز الطباعة)',
    mgmtStatDirectClients: 'عملاء المدير المباشرين',
    mgmtStatSubmissions: 'ملفات التدقيق المستلمة',
    mgmtStatActiveAccounts: 'الحسابات النشطة',
    // Actions & Account Modals
    mgmtBtnAddUser: 'إضافة موظف',
    mgmtBtnAddClient: 'إضافة عميل',
    mgmtBtnEdit: 'تعديل',
    mgmtBtnResetPass: 'إعادة تعيين كلمة المرور',
    mgmtBtnSuspend: 'إيقاف',
    mgmtBtnActivate: 'تفعيل',
    mgmtBtnDelete: 'حذف',
    mgmtStatusActive: 'نشط',
    mgmtStatusSuspended: 'موقوف',
    mgmtDirectAdminLabel: 'مباشر تحت المدير',
    mgmtAssignedTo: 'تابع للموظف',
    mgmtClientsCount: (count: number) =>
      count === 1 ? 'عميل واحد' : `${count} عملاء`,
    mgmtLastSignIn: 'آخر تسجيل دخول',
    mgmtNeverSignedIn: 'لم يسجل الدخول بعد',
    mgmtSignInsCount: (count: number) =>
      count === 1 ? 'مرة واحدة' : `${count} مرات دخول`,
    mgmtCopyUsername: 'نسخ اسم المستخدم',
    mgmtUsernameCopied: 'تم النسخ',
    mgmtSearchAccounts: 'ابحث بالاسم أو @اسم_المستخدم أو رقم السجل...',
    mgmtFilterAllUsers: 'جميع الموظفين',
    mgmtNoUsersTitle: 'لا يوجد موظفون مضافون بعد',
    mgmtNoUsersSubtitle:
      'أضف أول موظف (مثل حشان أو وفيق) ليتمكن من تسجيل الدخول وإنشاء حسابات عملائه.',
    mgmtNoClientsTitle: 'لا يوجد عملاء مضافون بعد',
    mgmtNoClientsSubtitle:
      'أنشئ اسم مستخدم وكلمة مرور للعميل أو مركز الطباعة ليتمكن من رفع مستندات التدقيق.',
    // Create / Edit / Reset / Delete Modals
    modalCreateUserTitle: 'إنشاء دخول لموظف جديد',
    modalCreateUserSubtitle:
      'حدد اسم مستخدم وكلمة مرور قوية. سيتمكن الموظف من تسجيل الدخول وإنشاء حسابات لعملائه.',
    modalCreateClientTitle: 'إنشاء دخول لعميل / مركز طباعة',
    modalCreateClientSubtitle:
      'حدد اسم مستخدم وكلمة مرور قوية ليتمكن العميل من تسجيل الدخول وإرسال مستندات التدقيق.',
    modalFullNameLabelUser: 'اسم الموظف',
    modalFullNamePlaceholderUser: 'مثال: حشان',
    modalFullNameLabelClient: 'اسم العميل / مركز الطباعة',
    modalFullNamePlaceholderClient: 'مثال: مركز الريان للطباعة',
    modalUsernameLabel: 'اسم المستخدم للدخول',
    modalUsernamePlaceholderUser: 'مثال: hashan',
    modalUsernamePlaceholderClient: 'مثال: alrayyan_tc',
    modalPasswordLabel: 'كلمة المرور للدخول',
    modalNewPasswordOptionalLabel: 'كلمة مرور جديدة (اتركها فارغة للإبقاء على الحالية)',
    modalBtnGenerate: 'توليد كلمة قوية',
    modalPhoneLabel: 'رقم الواتساب / الجوال (اختياري)',
    modalPhonePlaceholder: '+974 5512 3456',
    modalCrLabel: 'رقم السجل التجاري (اختياري)',
    modalCrPlaceholder: 'مثال: 114892',
    modalAssignUserLabel: 'تعيين تحت الموظف',
    modalBtnCreateAccount: 'إنشاء الحساب',
    modalBtnCreating: 'جاري الإنشاء...',
    modalEditAccountTitle: 'تعديل بيانات الحساب',
    modalEditAccountSubtitle:
      'تحديث الاسم أو اسم المستخدم أو نقل العميل لموظف آخر أو تعيين كلمة مرور جديدة.',
    modalBtnSaveChanges: 'حفظ التغييرات',
    modalBtnSaving: 'جاري الحفظ...',
    modalResetPassTitle: 'إعادة تعيين كلمة المرور',
    modalResetPassSubtitle: (name: string, username: string) =>
      `عيّن كلمة مرور قوية جديدة لحساب ${name} (@${username}). سيتم تسجيل خروج أي جلسات قديمة فوراً.`,
    modalBtnApplyReset: 'حفظ كلمة المرور الجديدة',
    modalChangeOwnPassTitle: 'تغيير كلمة المرور الخاصة بي',
    modalChangeOwnPassSubtitle:
      'أدخل كلمة المرور الحالية ثم اختر كلمة مرور قوية جديدة.',
    modalCurrentPassLabel: 'كلمة المرور الحالية',
    modalNewPassLabel: 'كلمة المرور القوية الجديدة',
    modalConfirmNewPassLabel: 'تأكيد كلمة المرور الجديدة',
    modalBtnUpdatePass: 'تحديث كلمة المرور',
    modalAdminProfileTitle: 'ملف المدير',
    modalAdminProfileSubtitle:
      'تحديث اسم المدير أو اسم المستخدم للدخول أو رقم الهاتف.',
    modalBulkResetTitle: 'إعادة تعيين كلمات مرور جميع الموظفين والعملاء',
    modalBulkResetWarning:
      'سيؤدي هذا الإجراء إلى توليد كلمات مرور قوية جديدة لجميع الموظفين والعملاء وإنهاء جميع جلساتهم النشطة فوراً.',
    modalBulkResetBtn: 'إعادة تعيين جميع كلمات المرور الآن',
    modalBulkResetDoneTitle: 'تمت إعادة تعيين جميع كلمات المرور بنجاح',
    modalBulkResetDoneSubtitle:
      'قم بتحميل أو نسخ بيانات الدخول الجديدة الآن. تُحفظ كلمات المرور مشفرة ولا يمكن عرضها مرة أخرى بعد الإغلاق.',
    modalBtnDownloadAllTxt: 'تحميل الكل (.txt)',
    modalDeleteTitle: 'حذف الحساب',
    modalDeleteUserWarning: (name: string, clientCount: number) =>
      `هل أنت متأكد من حذف الموظف "${name}"؟ ${
        clientCount > 0
          ? `سيتم أيضاً حذف ${clientCount} حساب(ات) عملاء تابعين له، بينما تبقى طلبات التدقيق السابقة محفوظة في الأرشيف.`
          : 'ستبقى طلبات التدقيق السابقة محفوظة في الأرشيف.'
      }`,
    modalDeleteClientWarning: (name: string) =>
      `هل أنت متأكد من حذف العميل "${name}"؟ لن يتمكن من تسجيل الدخول بعد ذلك، بينما تبقى طلبات التدقيق السابقة محفوظة في الأرشيف.`,
    modalBtnConfirmDelete: 'حذف نهائياً',
    // Credentials Handover Banner / Modal
    credReadyTitle: 'بيانات الدخول جاهزة للمشاركة',
    credReadySubtitle:
      'شارك أو حمّل بطاقة الدخول الآن. تُحفظ كلمات المرور مشفرة ولا يمكن استرجاعها لاحقاً.',
    credPortalLinkLabel: 'رابط البوابة',
    credBtnCopy: 'نسخ بيانات الدخول',
    credBtnCopied: 'تم النسخ بنجاح',
    credBtnWhatsApp: 'مشاركة عبر واتساب',
    credBtnDownloadCard: 'تحميل بطاقة الدخول (.txt)',
    credBtnDone: 'تم',
    // Client Portal signed-in additions
    clientTabUpload: 'تقديم جديد',
    clientTabHistory: 'طلباتي السابقة',
    clientNoHistoryTitle: 'لا توجد تقديمات سابقة بعد',
    clientNoHistorySubtitle:
      'بعد إرسال مستندات شركتك ستظهر هنا جميع طلباتك مع حالة المراجعة وملاحظات المدقق.',
    clientSubmittingBtn: 'جاري إرسال المستندات...',
    clientSubmittedByLabel: 'مُرسَل من العميل',
    clientAssignedToLabel: 'الموظف المسؤول',
  },
} as const;

export function getDocumentText(lang: Language, docId: string): DocumentTranslation | undefined {
  return DOCUMENT_TRANSLATIONS[lang][docId];
}

export function getSectionText(lang: Language, sectionId: SectionId): SectionTranslation {
  return SECTION_TRANSLATIONS[lang][sectionId];
}

export function getExpenseDisplayLabel(lang: Language, expenseName: string): string {
  if (lang === 'ar' && EXPENSE_ARABIC_LABELS[expenseName]) {
    return EXPENSE_ARABIC_LABELS[expenseName];
  }
  return expenseName;
}
