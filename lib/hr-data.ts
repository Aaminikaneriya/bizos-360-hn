export const HR_STATUSES = ['Active', 'Remote', 'On Leave', 'Invited', 'Inactive', 'Resigned'] as const
export type HrEmployeeStatus = (typeof HR_STATUSES)[number]

export const EMPLOYMENT_TYPES = ['Full-time', 'Part-time', 'Contract', 'Intern', 'Freelance'] as const
export type EmploymentType = (typeof EMPLOYMENT_TYPES)[number]

export const WORK_MODES = ['In Office', 'Remote', 'Hybrid'] as const
export type WorkMode = (typeof WORK_MODES)[number]

export const HR_DOCUMENT_CATEGORIES = [
  'Contract',
  'Offer Letter',
  'ID Proof',
  'Resume',
  'Certificate',
  'Policy',
  'Other',
] as const
export type HrDocumentCategory = (typeof HR_DOCUMENT_CATEGORIES)[number]

export const HR_GENDERS = ['', 'Male', 'Female', 'Non-binary', 'Prefer not to say'] as const
export type HrGender = (typeof HR_GENDERS)[number]

export const HR_DEPARTMENTS = [
  'Executive',
  'Human Resources',
  'Engineering',
  'Design',
  'Strategy & Data',
  'Client Success',
  'Finance',
  'Marketing',
  'Sales',
  'Operations',
  'QA',
] as const

export const REVIEW_STATUSES = ['Draft', 'Submitted', 'Acknowledged'] as const
export type ReviewStatus = (typeof REVIEW_STATUSES)[number]

export type HrPermissions = {
  tier: 'ceo' | 'hr' | 'manager' | 'employee'
  canViewAll: boolean
  canManageHr: boolean
  canManageComp: boolean
  canDelete: boolean
  canApproveLeave: boolean
  canReviewPerformance: boolean
  canManageRoles: boolean
}

export type LeaveAllowance = {
  annual: number
  sick: number
  personal: number
  parental: number
}

export type LeaveBalanceRow = {
  type: 'Annual' | 'Sick' | 'Personal' | 'Parental'
  allocated: number
  used: number
  pending: number
  remaining: number
}

export type EmployeeDocumentItem = {
  id: string
  title: string
  category: HrDocumentCategory
  filename: string
  url: string
  mimeType: string
  size: number
  uploadedByName: string
  uploadedAt: string
  expiryDate: string
}

export type ChecklistItem = {
  id: string
  title: string
  category: string
  dueDate: string
  completed: boolean
  completedAt: string
  completedByName: string
}

export type PerformanceReviewItem = {
  id: string
  period: string
  reviewerId: string
  reviewerName: string
  rating: number
  goals: string
  strengths: string
  improvements: string
  status: ReviewStatus
  reviewDate: string
}

export type HrDirectoryItem = {
  membershipId: string
  userId: string
  employeeCode: string
  name: string
  email: string
  initials: string
  workspaceRole: 'Owner' | 'Admin' | 'Manager' | 'Employee'
  hrAccess: boolean
  designation: string
  department: string
  employmentType: EmploymentType
  workMode: WorkMode
  status: HrEmployeeStatus
  joiningDate: string
  location: string
  phone: string
  onboardingCompleted: number
  onboardingTotal: number
  onboardingPct: number
  annualLeaveRemaining: number
  avgRating: number | null
  reviewCount: number
  salaryConfigured: boolean
  basicSalary: number | null
  salaryCurrency: string | null
  payFrequency: string | null
}

export type HrSummaryPayload = {
  permissions: HrPermissions
  counts: {
    total: number
    active: number
    remote: number
    onLeave: number
    inactive: number
    resigned: number
    invited: number
    pendingLeaves: number
    onboardingAvgPct: number
    avgPerformanceRating: number | null
    monthlyPayrollCommitment: number | null
  }
  byDepartment: { department: string; count: number; onLeave: number }[]
  byEmploymentType: { type: string; count: number }[]
  pendingLeaveList: {
    id: string
    memberId: string
    memberName: string
    memberInitials: string
    type: string
    startDate: string
    endDate: string
    days: number
    reason: string
  }[]
}

export type EmployeeDetailPayload = {
  permissions: HrPermissions
  isSelf: boolean
  employee: {
    membershipId: string
    userId: string
    employeeCode: string
    name: string
    email: string
    initials: string
    workspaceRole: 'Owner' | 'Admin' | 'Manager' | 'Employee'
    hrAccess: boolean
    designation: string
    department: string
    phone: string
    location: string
    timezone: string
    status: HrEmployeeStatus
    capacityHours: number
    allocatedHours: number
    billableRate: number
    skills: string[]
    joinedAt: string
    employmentType: EmploymentType
    workMode: WorkMode
    joiningDate: string
    resignationDate: string
    probationEndDate: string
    reportingManagerId: string
    reportingManagerName: string
    personalEmail: string
    dateOfBirth: string
    gender: HrGender
    nationality: string
    address: string
    emergencyContactName: string
    emergencyContactPhone: string
    emergencyContactRelation: string
    leaveAllowance: LeaveAllowance
    documents: EmployeeDocumentItem[]
    onboardingChecklist: ChecklistItem[]
    offboardingChecklist: ChecklistItem[]
    performanceReviews: PerformanceReviewItem[]
    hrNotes: string
  }
  leaveBalances: LeaveBalanceRow[]
  leaveHistory: {
    id: string
    type: string
    startDate: string
    endDate: string
    days: number
    reason: string
    status: 'pending' | 'approved' | 'declined'
    submittedAt: string
  }[]
  attendanceSummary: {
    monthPrefix: string
    daysLogged: number
    totalHours: number
    recentShifts: {
      id: string
      date: string
      mode: string
      checkInAt: string
      checkOutAt: string
      workingMinutes: number
      location: string
    }[]
  }
  compensation: {
    visible: boolean
    profile: {
      configured: boolean
      payFrequency: 'monthly' | 'weekly'
      currency: 'USD' | 'EUR' | 'GBP'
      basicSalary: number
      allowances: number
      defaultDeductions: number
      taxRatePct: number
      paymentMethod: string
      bankAccountLast4: string
      effectiveDate: string
      estimatedNet: number
    } | null
    recentPayslips: {
      id: string
      payslipNumber: string
      periodLabel: string
      periodType: string
      currency: string
      grossSalary: number
      netSalary: number
      approvalStatus: string
      paymentStatus: string
      paidDate: string
    }[]
  }
}

export const DEFAULT_LEAVE_ALLOWANCE: LeaveAllowance = {
  annual: 20,
  sick: 10,
  personal: 5,
  parental: 15,
}

export const DEFAULT_ONBOARDING_ITEMS: { title: string; category: string }[] = [
  { title: 'Submit signed offer letter and employment contract', category: 'Documents' },
  { title: 'Upload government-issued ID proof', category: 'Compliance' },
  { title: 'Complete emergency contact & personal details', category: 'HR Profile' },
  { title: 'Configure payroll bank account & tax profile', category: 'Payroll' },
  { title: 'Provision workspace email and tool access', category: 'IT Setup' },
  { title: 'Schedule manager kickoff and 30-60-90 goals', category: 'Orientation' },
]

export const DEFAULT_OFFBOARDING_ITEMS: { title: string; category: string }[] = [
  { title: 'Receive formal resignation or exit confirmation', category: 'Documents' },
  { title: 'Complete project & knowledge handover', category: 'Handover' },
  { title: 'Revoke workspace and third-party tool access', category: 'IT Security' },
  { title: 'Recover company hardware & assets', category: 'Assets' },
  { title: 'Finalize pending leave & final payroll settlement', category: 'Payroll' },
  { title: 'Conduct exit interview', category: 'HR' },
]
