export type UserRole = 'SUPER_ADMIN' | 'SCHOOL_ADMIN' | 'PRINCIPAL' | 'ACCOUNTANT';

export type ErpRoute =
  // Super Admin
  | 'sa-dashboard'
  | 'sa-schools'
  | 'sa-approvals'
  | 'sa-plans'
  | 'sa-subscriptions'
  | 'sa-revenue'
  | 'sa-boards'
  | 'sa-states'
  | 'sa-languages'
  | 'sa-modules'
  | 'sa-tickets'
  | 'sa-audit'
  | 'sa-settings'
  // School Admin
  | 'admin-dashboard'
  | 'school-profile'
  | 'admissions'
  | 'students'
  | 'teachers'
  | 'staff'
  | 'academics'
  | 'board-engine'
  | 'attendance'
  | 'timetable'
  | 'examinations'
  | 'results'
  | 'fees'
  | 'transport'
  | 'library'
  | 'inventory'
  | 'communication'
  | 'certificates'
  | 'reports'
  | 'settings'
  // Principal
  | 'principal-dashboard'
  | 'principal-academics'
  | 'principal-attendance'
  | 'principal-exams'
  | 'principal-teachers'
  | 'principal-leaves'
  | 'principal-results'
  | 'principal-progress'
  | 'principal-complaints'
  | 'principal-reports'
  // Accountant
  | 'accountant-dashboard'
  | 'acc-overview'
  | 'acc-structures'
  | 'acc-collection'
  | 'acc-payments'
  | 'acc-pending'
  | 'acc-discounts'
  | 'acc-scholarships'
  | 'acc-expenses'
  | 'acc-refunds'
  | 'acc-reports'
  | 'acc-receipts';

export interface AuthUser {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  schoolId: string | null;
  branchId: string | null;
  designation: string;
  avatarUrl?: string;
}

export interface SchoolBranch {
  id: string;
  name: string;
  city: string;
  address: string;
  studentCount: number;
}

export interface SchoolTenant {
  id: string;
  code: string;
  name: string;
  boardId: string;
  boardName: string;
  state: string;
  city: string;
  schoolType: 'Private Unaided' | 'Public / Trust' | 'International' | 'Government Aided';
  mediumOfInstruction: string;
  affiliationNumber: string;
  udiseCode: string;
  principalName: string;
  adminEmail: string;
  phone: string;
  status: 'Active' | 'Pending Approval' | 'Suspended' | 'Rejected';
  subscriptionPlanId: string;
  subscriptionStatus: 'Active' | 'Trial' | 'Expiring Soon' | 'Expired';
  studentCount: number;
  staffCount: number;
  academicSessions: string[];
  workingDays: string[];
  holidays: { date: string; title: string; type: 'National' | 'State' | 'School' }[];
  branches: SchoolBranch[];
  brandColor: string;
  createdAt: string;
}

export interface SchoolDataScope {
  branchId?: string;
  academicSession?: string;
}

export interface EducationBoard {
  id: string;
  code: string;
  name: string;
  scope: 'National' | 'International' | 'State';
  stateCoverage: string;
  defaultGradingType: '9-Point CBSE Grade' | 'Percentage & Division' | 'IB 1-7 Scale' | 'IGCSE A*-G';
  activeSchoolsCount: number;
  status: 'Active' | 'Inactive';
}

export interface IndianStateConfig {
  code: string;
  name: string;
  region: 'North' | 'South' | 'East' | 'West' | 'Central' | 'North-East' | 'UT';
  primaryStateBoard: string;
  officialLanguages: string[];
  schoolsOnboarded: number;
  enabled: boolean;
}

export interface LanguageConfig {
  code: string;
  name: string;
  nativeName: string;
  script: string;
  enabled: boolean;
}

export interface SubscriptionPlan {
  id: string;
  name: string;
  tier: 'Starter' | 'Growth' | 'Enterprise' | 'Multi-Campus';
  monthlyPriceInr: number;
  annualPriceInr: number;
  maxStudents: number;
  maxBranches: number;
  includedModules: string[];
  activeSchools: number;
  status: 'Active' | 'Archived';
}

export interface SubscriptionRecord {
  id: string;
  schoolId: string;
  schoolName: string;
  planName: string;
  billingCycle: 'Monthly' | 'Annual';
  amountInr: number;
  startDate: string;
  renewalDate: string;
  paymentMode: 'NEFT / RTGS' | 'UPI AutoPay' | 'Corporate Card' | 'Cheque';
  status: 'Active' | 'Trial' | 'Overdue' | 'Cancelled';
}

export interface SupportTicket {
  id: string;
  schoolId: string;
  schoolName: string;
  subject: string;
  category: 'Billing' | 'Board Config' | 'Technical' | 'Data Import' | 'Access';
  priority: 'Critical' | 'High' | 'Medium' | 'Low';
  status: 'Open' | 'In Progress' | 'Resolved';
  raisedBy: string;
  createdAt: string;
  lastUpdated: string;
}

export interface SystemModuleFlag {
  id: string;
  name: string;
  category: 'Core' | 'Academic' | 'Finance' | 'Operations' | 'Communication';
  enabledGlobally: boolean;
  allowedRoles: UserRole[];
  description: string;
}

export interface AuditLog {
  id: string;
  timestamp: string;
  actor: string;
  role: UserRole;
  schoolName: string;
  module: string;
  action: string;
  status: 'Completed' | 'Denied' | 'Warning';
  details: string;
}

// Module 5: Configurable Board Configuration Engine
export interface BoardGradeBand {
  grade: string;
  minPercent: number;
  maxPercent: number;
  gradePoint: number;
  remark: string;
}

export interface BoardSchoolConfig {
  id: string;
  schoolId: string;
  academicYear: string;
  version?: string;
  effectiveFrom?: string;
  isLocked?: boolean;
  boardCode: string;
  curriculumName: string;
  academicTerms: { name: string; weightagePercent: number; months: string }[];
  assessmentTypes: { name: string; maxMarks: number; weightagePercent: number }[];
  passingCriteriaPercent: number;
  minAttendanceForPromotion: number;
  gradingScale: BoardGradeBand[];
  reportCardFormat: 'CBSE Holistic Progress Card' | 'ICSE Detailed Marks + Grade' | 'IB Criterion Rubrics' | 'State Board Marks Ledger';
  promotionRuleSummary: string;
  configuredSubjects: { classGroup: string; subjects: string[] }[];
}

// Module 2: Admissions
export interface AdmissionApplication extends SchoolDataScope {
  id: string;
  schoolId: string;
  applicationNo: string;
  studentName: string;
  applyingClass: string;
  stream: string;
  guardianName: string;
  guardianPhone: string;
  guardianEmail: string;
  previousSchool: string;
  appliedDate: string;
  source: 'Online Portal' | 'Walk-In Enquiry' | 'Referral';
  documents: {
    birthCertificate: boolean;
    transferCertificate: boolean;
    aadhaarCopy: boolean;
    previousMarksheet: boolean;
  };
  status: 'Enquiry' | 'Submitted' | 'Document Verification' | 'Approved' | 'Rejected';
  rejectionReason?: string;
}

// Module 3: Students
export interface StudentRecord extends SchoolDataScope {
  id: string;
  schoolId: string;
  branchId: string;
  admissionNo: string;
  rollNo: string;
  fullName: string;
  gender: 'Male' | 'Female' | 'Other';
  dob: string;
  bloodGroup: string;
  nationality?: string;
  motherTongue?: string;
  admissionDate?: string;
  fatherName?: string;
  motherName?: string;
  className: string;
  section: string;
  stream: 'General' | 'Science (PCM)' | 'Science (PCB)' | 'Commerce' | 'Arts / Humanities' | 'Vocational';
  academicSession: string;
  academicHistory?: StudentAcademicHistory[];
  status: 'Active' | 'Promoted' | 'Transferred' | 'Withdrawn' | 'Alumni';
  attendancePercent: number;
  overallPercent: number;
  feeBalanceInr: number;
  guardianName: string;
  guardianRelation: string;
  guardianPhone: string;
  guardianEmail: string;
  emergencyContactName?: string;
  emergencyContactPhone?: string;
  address: string;
  permanentAddress?: string;
  city: string;
  state: string;
  postalCode?: string;
  previousSchool: string;
  previousClass?: string;
  transferCertificateNo?: string;
  medicalInfo: string;
  doctorName?: string;
  doctorPhone?: string;
  transportRouteId?: string;
  documents?: AdmissionApplication['documents'];
  documentsVerified: boolean;
}

export interface StudentAcademicHistory {
  academicSession: string;
  className: string;
  section: string;
  stream: StudentRecord['stream'];
  attendancePercent: number;
  overallPercent: number;
  feeBalanceInr: number;
}

// Module 4: Academics
export interface ClassSectionConfig extends SchoolDataScope {
  id: string;
  schoolId: string;
  className: string;
  section: string;
  roomNo: string;
  classTeacher: string;
  capacity: number;
  enrolled: number;
  subjects: string[];
}

export interface AcademicEvent extends SchoolDataScope {
  id: string;
  schoolId: string;
  title: string;
  date: string;
  type: 'Exam' | 'Holiday' | 'PTM' | 'Event' | 'Deadline';
  description: string;
}

// Module 6: Attendance
export interface AttendanceEntry extends SchoolDataScope {
  id: string;
  schoolId: string;
  date: string;
  className: string;
  section: string;
  studentId: string;
  studentName: string;
  status: 'Present' | 'Absent' | 'Late' | 'Half-Day';
  remark?: string;
}

// Module 7: Timetable
export interface TimetableSlot extends SchoolDataScope {
  id: string;
  schoolId: string;
  className: string;
  section: string;
  day: 'Mon' | 'Tue' | 'Wed' | 'Thu' | 'Fri' | 'Sat';
  period: number;
  timeRange: string;
  subject: string;
  teacherId: string;
  teacherName: string;
  roomNo: string;
  isSubstitute?: boolean;
}

// Module 8: Examinations & Results
export interface ExamSchedule extends SchoolDataScope {
  id: string;
  schoolId: string;
  name: string;
  term: string;
  className: string;
  startDate: string;
  endDate: string;
  maxMarks: number;
  status: 'Scheduled' | 'Marks Entry' | 'Pending Principal Approval' | 'Published';
}

export interface ExamResultRecord extends SchoolDataScope {
  id: string;
  schoolId: string;
  examId: string;
  examName: string;
  studentId: string;
  studentName: string;
  className: string;
  section: string;
  subjectMarks: { subject: string; obtained: number; max: number }[];
  totalObtained: number;
  totalMax: number;
  percentage: number;
  grade: string;
  approvalStatus: 'Draft' | 'Pending Approval' | 'Approved';
}

// Module 9: Finance & Fees
export interface FeeStructure extends SchoolDataScope {
  id: string;
  schoolId: string;
  className: string;
  category: 'Tuition Fee' | 'Annual Development' | 'Lab & Computer' | 'Transport Fee' | 'Examination Fee';
  installmentPlan: 'Quarterly' | 'Half-Yearly' | 'Annual' | 'Monthly';
  amountInr: number;
  dueDate: string;
  lateFeePerDayInr: number;
}

export interface FeeTransaction extends SchoolDataScope {
  id: string;
  schoolId: string;
  receiptNo: string;
  studentId: string;
  studentName: string;
  className: string;
  feeHead: string;
  amountInr: number;
  discountInr: number;
  lateFeeInr: number;
  netPaidInr: number;
  mode: 'UPI (Demo)' | 'Online Gateway (Demo)' | 'Cash' | 'Bank Transfer / NEFT' | 'Cheque';
  date: string;
  status: 'Paid' | 'Pending' | 'Overdue' | 'Refunded';
  collectedBy: string;
}

export interface ScholarshipDiscount extends SchoolDataScope {
  id: string;
  schoolId: string;
  title: string;
  type: 'Scholarship' | 'Sibling Concession' | 'Merit Discount' | 'EWS / RTE Quota';
  benefitPercent: number;
  beneficiariesCount: number;
  budgetAllocatedInr: number;
  status: 'Active' | 'Inactive';
}

export interface ExpenseRecord extends SchoolDataScope {
  id: string;
  schoolId: string;
  voucherNo: string;
  category: 'Salary & Payroll' | 'Utilities' | 'Transport Fuel' | 'Lab & Library' | 'Maintenance' | 'Events';
  vendor: string;
  amountInr: number;
  date: string;
  paymentMode: 'Bank Transfer' | 'Cash' | 'Cheque';
  status: 'Approved' | 'Pending' | 'Paid';
}

// Module 10: Staff & HR
export interface StaffMember extends SchoolDataScope {
  id: string;
  schoolId: string;
  employeeCode: string;
  fullName: string;
  category: 'Teaching' | 'Non-Teaching';
  designation: string;
  department: string;
  qualification: string;
  experienceYears?: number;
  previousEmployer?: string;
  previousDesignation?: string;
  subjectsTaught?: string;
  certifications?: string;
  email: string;
  phone: string;
  emergencyContactName?: string;
  emergencyContactPhone?: string;
  address?: string;
  joiningDate: string;
  employmentType?: 'Full-time' | 'Part-time' | 'Contract' | 'Visiting';
  monthlySalaryInr: number;
  attendancePercent: number;
  performanceScore: number;
  status: 'Active' | 'On Leave' | 'Inactive';
  academicHistory?: StaffAcademicHistory[];
}

export interface StaffAcademicHistory {
  academicSession: string;
  designation: string;
  department: string;
  experienceYears?: number;
  previousEmployer?: string;
  previousDesignation?: string;
  subjectsTaught?: string;
  certifications?: string;
  employmentType?: StaffMember['employmentType'];
  attendancePercent: number;
  performanceScore: number;
  monthlySalaryInr: number;
  status: StaffMember['status'];
}

export interface LeaveRequest extends SchoolDataScope {
  id: string;
  schoolId: string;
  applicantName: string;
  applicantRole: 'Teacher' | 'Non-Teaching Staff' | 'Student';
  departmentOrClass: string;
  leaveType: 'Casual Leave' | 'Medical Leave' | 'Earned Leave' | 'Duty Leave';
  fromDate: string;
  toDate: string;
  reason: string;
  status: 'Pending' | 'Approved' | 'Rejected';
}

// Module 11: Transport
export interface TransportRoute extends SchoolDataScope {
  id: string;
  schoolId: string;
  routeCode: string;
  routeName: string;
  busNumber: string;
  driverName: string;
  driverPhone: string;
  stops: string[];
  assignedStudents: number;
  capacity: number;
  monthlyFeeInr: number;
  maintenanceStatus: 'Good' | 'Service Due' | 'Maintenance';
  gpsDemoCoords: { lat: number; lng: number; speedKmh: number; nextStop: string };
}

// Module 12: Library
export interface LibraryBook extends SchoolDataScope {
  id: string;
  schoolId: string;
  isbn: string;
  title: string;
  author: string;
  category: 'Textbook' | 'Reference' | 'Science' | 'Literature' | 'Competitive Exam';
  totalCopies: number;
  availableCopies: number;
  issuedTo?: string;
  dueDate?: string;
  fineInr: number;
}

// Module 13: Inventory
export interface InventoryItem extends SchoolDataScope {
  id: string;
  schoolId: string;
  sku: string;
  name: string;
  category: 'IT & Smart Class' | 'Lab Equipment' | 'Stationery' | 'Furniture' | 'Sports';
  quantity: number;
  reorderLevel: number;
  supplier: string;
  unitCostInr: number;
  allocatedTo: string;
  lastPurchased: string;
  condition: 'Good' | 'Low Stock' | 'Maintenance';
}

// Module 14: Communication & Complaints
export interface CommunicationNotice extends SchoolDataScope {
  id: string;
  schoolId: string;
  title: string;
  type: 'Announcement' | 'Circular' | 'Notice' | 'Event';
  audience: 'All Parents & Staff' | 'Teachers Only' | 'Class 10 & 12 Parents' | 'Transport Users';
  channel: 'Portal Notice' | 'SMS (Demo)' | 'WhatsApp (Demo)' | 'Email (Demo)';
  publishedDate: string;
  author: string;
  body: string;
}

export interface ParentComplaint extends SchoolDataScope {
  id: string;
  schoolId: string;
  ticketNo: string;
  parentName: string;
  studentName: string;
  className: string;
  category: 'Transport' | 'Academics' | 'Fees' | 'Discipline' | 'Infrastructure';
  subject: string;
  date: string;
  priority: 'High' | 'Medium' | 'Low';
  status: 'Open' | 'In Progress' | 'Resolved';
  resolutionNote?: string;
}
