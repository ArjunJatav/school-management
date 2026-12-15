import React, { useMemo, useState } from 'react';
import type { ColumnDef } from '@tanstack/react-table';
import dayjs from 'dayjs';
import { toast } from 'sonner';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  Bell,
  Check,
  Download,
  IndianRupee,
  Plus,
  Printer,
  Receipt,
  RotateCcw,
} from 'lucide-react';
import { useErpShallow } from '../../hooks/useErpSelectors';
import { FeeService } from '../../services/erpService';
import type {
  ErpRoute,
  ExpenseRecord,
  FeeStructure,
  FeeTransaction,
  ScholarshipDiscount,
} from '../../types';
import {
  Button,
  Card,
  DemoNotice,
  FieldLabel,
  Input,
  Modal,
  PageHeader,
  SegmentedTabs,
  Select,
  StatCard,
  StatusText,
} from '../../components/ui';
import { DataTable } from '../../components/ui/DataTable';
import { exportToCsv, formatDate, formatINR } from '../../lib/utils';
import { matchesSchoolScope } from '../../lib/schoolScope';

type FinanceTab =
  | 'overview'
  | 'collection'
  | 'structures'
  | 'payments'
  | 'pending'
  | 'receipts'
  | 'discounts'
  | 'expenses'
  | 'refunds'
  | 'reports';

function routeToInitialTab(route: ErpRoute): FinanceTab {
  switch (route) {
    case 'acc-structures':
      return 'structures';
    case 'acc-collection':
      return 'collection';
    case 'acc-payments':
      return 'payments';
    case 'acc-pending':
      return 'pending';
    case 'acc-receipts':
      return 'receipts';
    case 'acc-discounts':
    case 'acc-scholarships':
      return 'discounts';
    case 'acc-expenses':
      return 'expenses';
    case 'acc-refunds':
      return 'refunds';
    case 'acc-reports':
      return 'reports';
    default:
      return 'overview';
  }
}

export function FinanceModule({ route }: { route: ErpRoute }) {
  const {
    schools,
    students,
    feeStructures,
    transactions,
    scholarships,
    expenses,
    user,
    activeSchoolId,
    activeBranchId,
    academicSession,
    addFeeStructure,
    recordFeePayment,
    updateTransactionStatus,
    addScholarship,
    addExpense,
    updateExpenseStatus,
  } = useErpShallow((s) => ({
    schools: s.schools,
    students: s.students,
    feeStructures: s.feeStructures,
    transactions: s.transactions,
    scholarships: s.scholarships,
    expenses: s.expenses,
    user: s.user,
    activeSchoolId: s.activeSchoolId,
    activeBranchId: s.activeBranchId,
    academicSession: s.academicSession,
    addFeeStructure: s.addFeeStructure,
    recordFeePayment: s.recordFeePayment,
    updateTransactionStatus: s.updateTransactionStatus,
    addScholarship: s.addScholarship,
    addExpense: s.addExpense,
    updateExpenseStatus: s.updateExpenseStatus,
  }));

  const school = schools.find((s) => s.id === activeSchoolId) || schools[0];
  const [adminTab, setAdminTab] = useState<FinanceTab>('overview');
  const activeTab: FinanceTab = route === 'fees' ? adminTab : routeToInitialTab(route);

  const schoolStudents = useMemo(
    () =>
      students.filter((s) =>
        matchesSchoolScope(s, { schoolId: activeSchoolId, branchId: activeBranchId, academicSession })
      ),
    [students, activeSchoolId, activeBranchId, academicSession]
  );
  const schoolStructures = useMemo(
    () =>
      feeStructures.filter((f) =>
        matchesSchoolScope(f, { schoolId: activeSchoolId, branchId: activeBranchId, academicSession })
      ),
    [feeStructures, activeSchoolId, activeBranchId, academicSession]
  );
  const schoolTxns = useMemo(
    () =>
      transactions.filter((t) =>
        matchesSchoolScope(t, { schoolId: activeSchoolId, branchId: activeBranchId, academicSession })
      ),
    [transactions, activeSchoolId, activeBranchId, academicSession]
  );
  const schoolScholarships = useMemo(
    () =>
      scholarships.filter((sc) =>
        matchesSchoolScope(sc, { schoolId: activeSchoolId, branchId: activeBranchId, academicSession })
      ),
    [scholarships, activeSchoolId, activeBranchId, academicSession]
  );
  const schoolExpenses = useMemo(
    () =>
      expenses.filter((e) =>
        matchesSchoolScope(e, { schoolId: activeSchoolId, branchId: activeBranchId, academicSession })
      ),
    [expenses, activeSchoolId, activeBranchId, academicSession]
  );

  // Modals & Interactive States
  const [receiptModal, setReceiptModal] = useState<FeeTransaction | null>(null);
  const [structureModalOpen, setStructureModalOpen] = useState(false);
  const [scholarshipModalOpen, setScholarshipModalOpen] = useState(false);
  const [expenseModalOpen, setExpenseModalOpen] = useState(false);

  // Collection Form State
  const [colStudentId, setColStudentId] = useState(schoolStudents[0]?.id || '');
  const [colFeeHead, setColFeeHead] = useState('Q3 Tuition Fee');
  const [colAmount, setColAmount] = useState(24500);
  const [colDiscount, setColDiscount] = useState(0);
  const [colLateFee, setColLateFee] = useState(0);
  const [colMode, setColMode] = useState<FeeTransaction['mode']>('UPI (Demo)');

  // New Structure Form
  const [strClass, setStrClass] = useState('Class 10');
  const [strCategory, setStrCategory] = useState<FeeStructure['category']>('Tuition Fee');
  const [strPlan, setStrPlan] = useState<FeeStructure['installmentPlan']>('Quarterly');
  const [strAmount, setStrAmount] = useState(26000);
  const [strDueDate, setStrDueDate] = useState(dayjs().add(20, 'day').format('YYYY-MM-DD'));
  const [strLateFee, setStrLateFee] = useState(50);

  // New Scholarship Form
  const [schTitle, setSchTitle] = useState('');
  const [schType, setSchType] = useState<ScholarshipDiscount['type']>('Scholarship');
  const [schPct, setSchPct] = useState(25);
  const [schBudget, setSchBudget] = useState(250000);

  // New Expense Form
  const [expCategory, setExpCategory] = useState<ExpenseRecord['category']>('Utilities');
  const [expVendor, setExpVendor] = useState('');
  const [expAmount, setExpAmount] = useState(18500);
  const [expMode, setExpMode] = useState<ExpenseRecord['paymentMode']>('Bank Transfer');

  // Aggregates
  const totalCollected = schoolTxns
    .filter((t) => t.status === 'Paid')
    .reduce((sum, t) => sum + t.netPaidInr, 0);
  const totalPending = schoolTxns
    .filter((t) => t.status === 'Pending' || t.status === 'Overdue')
    .reduce((sum, t) => sum + t.amountInr + t.lateFeeInr, 0);
  const totalRefunded = schoolTxns
    .filter((t) => t.status === 'Refunded')
    .reduce((sum, t) => sum + t.netPaidInr, 0);
  const totalExpenses = schoolExpenses.reduce((sum, e) => sum + e.amountInr, 0);

  const handleCollectFee = (e: React.FormEvent) => {
    e.preventDefault();
    const student = schoolStudents.find((s) => s.id === colStudentId) || schoolStudents[0];
    if (!student) {
      toast.error('Select a student to collect fees');
      return;
    }
    const netPaid = Math.max(0, colAmount - colDiscount + colLateFee);
    const created = recordFeePayment({
      schoolId: activeSchoolId,
      studentId: student.id,
      studentName: student.fullName,
      className: `${student.className}-${student.section}`,
      feeHead: colFeeHead,
      amountInr: colAmount,
      discountInr: colDiscount,
      lateFeeInr: colLateFee,
      netPaidInr: netPaid,
      mode: colMode,
      date: dayjs().format('YYYY-MM-DD'),
      status: 'Paid',
      collectedBy: user?.name || 'Accountant',
    });
    toast.success(`Fee collected (${formatINR(netPaid)}) · Receipt ${created.receiptNo} generated`);
    setReceiptModal(created);
  };

  const handleAddStructure = (e: React.FormEvent) => {
    e.preventDefault();
    addFeeStructure({
      schoolId: activeSchoolId,
      className: strClass,
      category: strCategory,
      installmentPlan: strPlan,
      amountInr: strAmount,
      dueDate: strDueDate,
      lateFeePerDayInr: strLateFee,
    });
    toast.success(`Added ${strCategory} for ${strClass}`);
    setStructureModalOpen(false);
  };

  const handleAddScholarship = (e: React.FormEvent) => {
    e.preventDefault();
    if (!schTitle.trim()) return;
    addScholarship({
      schoolId: activeSchoolId,
      title: schTitle.trim(),
      type: schType,
      benefitPercent: schPct,
      beneficiariesCount: 0,
      budgetAllocatedInr: schBudget,
      status: 'Active',
    });
    toast.success(`Created ${schTitle.trim()}`);
    setSchTitle('');
    setScholarshipModalOpen(false);
  };

  const handleAddExpense = (e: React.FormEvent) => {
    e.preventDefault();
    if (!expVendor.trim()) return;
    addExpense({
      schoolId: activeSchoolId,
      category: expCategory,
      vendor: expVendor.trim(),
      amountInr: expAmount,
      date: dayjs().format('YYYY-MM-DD'),
      paymentMode: expMode,
      status: 'Pending',
    });
    toast.success(`Expense voucher logged for ${expVendor.trim()}`);
    setExpVendor('');
    setExpenseModalOpen(false);
  };

  const structureColumns: ColumnDef<FeeStructure, unknown>[] = [
    { accessorKey: 'className', header: 'Class Group' },
    {
      accessorKey: 'category',
      header: 'Fee Head',
      cell: ({ row }) => (
        <span className="font-medium text-slate-900 dark:text-white">{row.original.category}</span>
      ),
    },
    { accessorKey: 'installmentPlan', header: 'Installment Plan' },
    {
      accessorKey: 'amountInr',
      header: 'Amount (INR)',
      cell: ({ row }) => (
        <span className="font-mono font-semibold tabular-nums text-slate-900 dark:text-white">
          {formatINR(row.original.amountInr)}
        </span>
      ),
    },
    {
      accessorKey: 'dueDate',
      header: 'Due Date',
      cell: ({ row }) => (
        <span className="font-mono text-xs tabular-nums">{formatDate(row.original.dueDate)}</span>
      ),
    },
    {
      accessorKey: 'lateFeePerDayInr',
      header: 'Late Fine / Day',
      cell: ({ row }) => (
        <span className="font-mono text-xs tabular-nums text-slate-600 dark:text-slate-400">
          {formatINR(row.original.lateFeePerDayInr)}/day
        </span>
      ),
    },
  ];

  const txnColumns: ColumnDef<FeeTransaction, unknown>[] = [
    {
      accessorKey: 'receiptNo',
      header: 'Receipt No',
      cell: ({ row }) => (
        <span className="font-mono text-xs text-slate-700 dark:text-slate-300">
          {row.original.receiptNo}
        </span>
      ),
    },
    {
      accessorKey: 'studentName',
      header: 'Student',
      cell: ({ row }) => (
        <div>
          <p className="font-medium text-slate-900 dark:text-white">{row.original.studentName}</p>
          <p className="text-xs text-slate-500">
            {row.original.className} · {row.original.feeHead}
          </p>
        </div>
      ),
    },
    {
      accessorKey: 'netPaidInr',
      header: 'Amount',
      cell: ({ row }) => (
        <span className="font-mono text-xs font-semibold tabular-nums text-slate-900 dark:text-white">
          {formatINR(row.original.netPaidInr || row.original.amountInr)}
        </span>
      ),
    },
    {
      accessorKey: 'mode',
      header: 'Payment Mode',
      cell: ({ row }) => <span className="text-xs text-slate-600 dark:text-slate-400">{row.original.mode}</span>,
    },
    {
      accessorKey: 'date',
      header: 'Date',
      cell: ({ row }) => <span className="font-mono text-xs tabular-nums">{formatDate(row.original.date)}</span>,
    },
    {
      accessorKey: 'status',
      header: 'Status',
      cell: ({ row }) => <StatusText status={row.original.status} />,
    },
    {
      id: 'actions',
      header: 'Actions',
      enableSorting: false,
      cell: ({ row }) => (
        <div className="flex items-center gap-1.5">
          <Button variant="outline" size="sm" onClick={() => setReceiptModal(row.original)}>
            <Receipt className="w-3.5 h-3.5" />
            <span>Receipt</span>
          </Button>
          {row.original.status === 'Paid' && (
            <Button
              variant="ghost"
              size="sm"
              onClick={() => {
                updateTransactionStatus(row.original.id, 'Refunded');
                toast.info(`Marked receipt ${row.original.receiptNo} as Refunded`);
              }}
              title="Issue Refund"
            >
              <RotateCcw className="w-3.5 h-3.5 text-slate-500" />
            </Button>
          )}
        </div>
      ),
    },
  ];

  const expenseColumns: ColumnDef<ExpenseRecord, unknown>[] = [
    {
      accessorKey: 'voucherNo',
      header: 'Voucher',
      cell: ({ row }) => <span className="font-mono text-xs">{row.original.voucherNo}</span>,
    },
    {
      accessorKey: 'vendor',
      header: 'Vendor & Category',
      cell: ({ row }) => (
        <div>
          <p className="font-medium text-slate-900 dark:text-white">{row.original.vendor}</p>
          <p className="text-xs text-slate-500">{row.original.category}</p>
        </div>
      ),
    },
    {
      accessorKey: 'amountInr',
      header: 'Amount',
      cell: ({ row }) => (
        <span className="font-mono font-semibold tabular-nums">{formatINR(row.original.amountInr)}</span>
      ),
    },
    { accessorKey: 'paymentMode', header: 'Mode' },
    {
      accessorKey: 'date',
      header: 'Date',
      cell: ({ row }) => <span className="font-mono text-xs">{formatDate(row.original.date)}</span>,
    },
    {
      accessorKey: 'status',
      header: 'Status',
      cell: ({ row }) => <StatusText status={row.original.status} />,
    },
    {
      id: 'actions',
      header: 'Actions',
      enableSorting: false,
      cell: ({ row }) => (
        <div className="flex items-center gap-1">
          {row.original.status === 'Pending' && (
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                updateExpenseStatus(row.original.id, 'Approved');
                toast.success(`Voucher ${row.original.voucherNo} approved`);
              }}
            >
              Approve
            </Button>
          )}
          {row.original.status === 'Approved' && (
            <Button
              variant="success"
              size="sm"
              onClick={() => {
                updateExpenseStatus(row.original.id, 'Paid');
                toast.success(`Voucher ${row.original.voucherNo} marked Paid`);
              }}
            >
              <Check className="w-3.5 h-3.5" />
              <span>Mark Paid</span>
            </Button>
          )}
        </div>
      ),
    },
  ];

  const pageTitleMap: Record<FinanceTab, string> = {
    overview: 'Fee Management & Financial Overview',
    collection: 'Fee Collection Counter & Receipt Desk',
    structures: 'Fee Structures & Installment Plans',
    payments: 'Online, UPI, Cash & Bank Payment History',
    pending: 'Pending & Overdue Fee Balances',
    receipts: 'Official Fee Receipts Ledger',
    discounts: 'Scholarships, Concessions & RTE Quotas',
    expenses: 'School Expenses & Vouchers',
    refunds: 'Fee Refunds & Adjustments',
    reports: 'Financial Collection & Outstanding Reports',
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title={pageTitleMap[activeTab]}
        subtitle={`${school.name} · All figures denominated in Indian Rupees (INR)`}
        actions={
          <>
            <Button
              variant="outline"
              onClick={() =>
                exportToCsv(
                  `finance_ledger_${dayjs().format('YYYYMMDD')}.csv`,
                  ['Receipt', 'Student', 'Class', 'Fee Head', 'Net Paid INR', 'Mode', 'Date', 'Status'],
                  schoolTxns.map((t) => [
                    t.receiptNo,
                    t.studentName,
                    t.className,
                    t.feeHead,
                    t.netPaidInr,
                    t.mode,
                    t.date,
                    t.status,
                  ])
                )
              }
            >
              <Download className="w-3.5 h-3.5" />
              <span>Export Ledger CSV</span>
            </Button>
            {activeTab === 'structures' && (
              <Button onClick={() => setStructureModalOpen(true)}>
                <Plus className="w-3.5 h-3.5" />
                <span>Add Fee Structure</span>
              </Button>
            )}
            {activeTab === 'discounts' && (
              <Button onClick={() => setScholarshipModalOpen(true)}>
                <Plus className="w-3.5 h-3.5" />
                <span>Add Scholarship / Concession</span>
              </Button>
            )}
            {activeTab === 'expenses' && (
              <Button onClick={() => setExpenseModalOpen(true)}>
                <Plus className="w-3.5 h-3.5" />
                <span>Log Expense Voucher</span>
              </Button>
            )}
          </>
        }
      />

      {route === 'fees' && (
        <SegmentedTabs
          value={adminTab}
          onChange={setAdminTab}
          tabs={[
            { id: 'overview', label: 'Overview' },
            { id: 'collection', label: 'Collect Fee' },
            { id: 'structures', label: 'Fee Structures' },
            { id: 'pending', label: 'Pending / Overdue' },
            { id: 'discounts', label: 'Scholarships' },
            { id: 'expenses', label: 'Expenses' },
            { id: 'reports', label: 'Reports' },
          ]}
        />
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          label="Total Fee Collected"
          value={formatINR(totalCollected)}
          trend={{ text: `${schoolTxns.filter((t) => t.status === 'Paid').length} receipts`, positive: true }}
        />
        <StatCard
          label="Pending & Overdue Dues"
          value={formatINR(totalPending)}
          subtext={`${schoolTxns.filter((t) => t.status === 'Pending' || t.status === 'Overdue').length} invoices open`}
        />
        <StatCard label="Operational Expenses" value={formatINR(totalExpenses)} subtext={`${schoolExpenses.length} vouchers`} />
        <StatCard
          label="Refunds Processed"
          value={formatINR(totalRefunded)}
          subtext={`${schoolScholarships.length} active concession schemes`}
        />
      </div>

      {/* OVERVIEW OR REPORTS CHART */}
      {(activeTab === 'overview' || activeTab === 'reports') && (
        <div className="space-y-6">
          <Card className="p-5">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
              <div>
                <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-white">
                  Monthly Fee Collection vs Operational Expenses (INR Lakhs)
                </h3>
                <p className="text-xs text-slate-500">
                  Real-time session treasury performance across Tuition, Lab, and Transport heads
                </p>
              </div>
              <Button variant="outline" size="sm" onClick={() => window.print()}>
                <Printer className="w-3.5 h-3.5" />
                <span>Print Summary PDF</span>
              </Button>
            </div>
            <div className="h-72">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={FeeService.getMonthlyCollectionSeries()}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                  <XAxis dataKey="month" tick={{ fontSize: 12 }} />
                  <YAxis tick={{ fontSize: 12 }} />
                  <Tooltip
                    formatter={(value) => {
                      const num = Number(value ?? 0);
                      return [`₹${num.toFixed(1)} L`, 'Amount'];
                    }}
                  />
                  <Bar dataKey="collected" name="Collected (₹L)" fill="#4F46E5" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="expenses" name="Expenses (₹L)" fill="#94A3B8" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </Card>

          <DataTable
            data={schoolTxns}
            columns={txnColumns}
            searchPlaceholder="Search receipts, students, or payment modes…"
          />
        </div>
      )}

      {/* FEE COLLECTION COUNTER */}
      {activeTab === 'collection' && (
        <div className="space-y-4">
          <DemoNotice>
            <strong>Demo Payment Mode:</strong> UPI and Online Payment Gateway options simulate local transaction capture for frontend ERP evaluation. No live bank or Razorpay/Cashfree charge is initiated.
          </DemoNotice>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <Card className="lg:col-span-2 p-6">
              <h3 className="font-display text-base font-semibold text-slate-900 dark:text-white mb-4 flex items-center gap-2">
                <IndianRupee className="w-4 h-4 text-[#4F46E5]" />
                <span>Record Student Fee Payment</span>
              </h3>
              <form onSubmit={handleCollectFee} className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <FieldLabel required>Select Student</FieldLabel>
                    <Select value={colStudentId} onChange={(e) => setColStudentId(e.target.value)}>
                      {schoolStudents.map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.fullName} ({s.className}-{s.section}) — Due {formatINR(s.feeBalanceInr)}
                        </option>
                      ))}
                    </Select>
                  </div>
                  <div>
                    <FieldLabel required>Fee Head / Installment</FieldLabel>
                    <Input value={colFeeHead} onChange={(e) => setColFeeHead(e.target.value)} required />
                  </div>
                  <div>
                    <FieldLabel required>Base Fee Amount (INR)</FieldLabel>
                    <Input
                      type="number"
                      min={0}
                      value={colAmount}
                      onChange={(e) => setColAmount(Number(e.target.value))}
                      required
                    />
                  </div>
                  <div>
                    <FieldLabel>Concession / Scholarship Discount (INR)</FieldLabel>
                    <Input
                      type="number"
                      min={0}
                      value={colDiscount}
                      onChange={(e) => setColDiscount(Number(e.target.value))}
                    />
                  </div>
                  <div>
                    <FieldLabel>Late Payment Penalty (INR)</FieldLabel>
                    <Input
                      type="number"
                      min={0}
                      value={colLateFee}
                      onChange={(e) => setColLateFee(Number(e.target.value))}
                    />
                  </div>
                  <div>
                    <FieldLabel required>Payment Mode</FieldLabel>
                    <Select
                      value={colMode}
                      onChange={(e) => setColMode(e.target.value as FeeTransaction['mode'])}
                    >
                      <option value="UPI (Demo)">UPI (Demo)</option>
                      <option value="Online Gateway (Demo)">Online Gateway (Demo)</option>
                      <option value="Cash">Cash</option>
                      <option value="Bank Transfer / NEFT">Bank Transfer / NEFT</option>
                      <option value="Cheque">Cheque</option>
                    </Select>
                  </div>
                </div>

                <div className="p-4 rounded-md bg-slate-50 dark:bg-slate-800/60 flex items-center justify-between">
                  <span className="text-xs font-medium text-slate-600 dark:text-slate-300">
                    Net Payable Amount (Auto-Computed)
                  </span>
                  <span className="font-mono text-lg font-bold text-[#4F46E5] dark:text-indigo-400 tabular-nums">
                    {formatINR(Math.max(0, colAmount - colDiscount + colLateFee))}
                  </span>
                </div>

                <div className="flex justify-end">
                  <Button type="submit">
                    <Receipt className="w-3.5 h-3.5" />
                    <span>Collect & Generate Receipt</span>
                  </Button>
                </div>
              </form>
            </Card>

            <Card className="p-5 space-y-3">
              <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-white">
                Recent Receipts Today
              </h3>
              <div className="divide-y divide-slate-100 dark:divide-slate-800">
                {schoolTxns.slice(0, 5).map((t) => (
                  <div key={t.id} className="py-3 flex items-center justify-between gap-2 text-xs">
                    <div className="min-w-0">
                      <p className="font-medium text-slate-900 dark:text-white truncate">
                        {t.studentName}
                      </p>
                      <p className="text-slate-500 font-mono">
                        {t.receiptNo} · {t.mode}
                      </p>
                    </div>
                    <div className="text-right shrink-0">
                      <p className="font-mono font-semibold text-slate-900 dark:text-white tabular-nums">
                        {formatINR(t.netPaidInr || t.amountInr)}
                      </p>
                      <button
                        type="button"
                        onClick={() => setReceiptModal(t)}
                        className="text-[#4F46E5] dark:text-indigo-400 hover:underline cursor-pointer"
                      >
                        View Receipt
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </Card>
          </div>
        </div>
      )}

      {/* FEE STRUCTURES */}
      {activeTab === 'structures' && (
        <DataTable
          data={schoolStructures}
          columns={structureColumns}
          searchPlaceholder="Search class group, fee head, or installment plan…"
        />
      )}

      {/* PAYMENT HISTORY & RECEIPTS */}
      {(activeTab === 'payments' || activeTab === 'receipts') && (
        <DataTable
          data={schoolTxns}
          columns={txnColumns}
          searchPlaceholder="Search by receipt number, student name, or payment channel…"
        />
      )}

      {/* PENDING & OVERDUE */}
      {activeTab === 'pending' && (
        <div className="space-y-4">
          <DemoNotice>
            Reminder notifications simulate WhatsApp / SMS / Email fee reminders in frontend demo mode.
          </DemoNotice>
          <DataTable
            data={schoolTxns.filter((t) => t.status === 'Pending' || t.status === 'Overdue')}
            columns={[
              ...txnColumns.slice(0, 6),
              {
                id: 'followup',
                header: 'Follow-Up',
                enableSorting: false,
                cell: ({ row }) => (
                  <div className="flex items-center gap-1.5">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() =>
                        toast.info(`Demo fee reminder queued for ${row.original.studentName}'s guardian`)
                      }
                    >
                      <Bell className="w-3.5 h-3.5" />
                      <span>Remind</span>
                    </Button>
                    <Button
                      variant="success"
                      size="sm"
                      onClick={() => {
                        updateTransactionStatus(row.original.id, 'Paid');
                        toast.success(`Marked ${row.original.receiptNo} as Paid`);
                      }}
                    >
                      Mark Paid
                    </Button>
                  </div>
                ),
              },
            ]}
            searchPlaceholder="Search overdue students or fee heads…"
          />
        </div>
      )}

      {/* DISCOUNTS & SCHOLARSHIPS */}
      {activeTab === 'discounts' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {schoolScholarships.map((sc) => (
            <Card key={sc.id} className="p-5 flex flex-col justify-between gap-4">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="font-display text-base font-semibold text-slate-900 dark:text-white">
                    {sc.title}
                  </p>
                  <p className="text-xs text-slate-500 mt-0.5">{sc.type}</p>
                </div>
                <StatusText status={sc.status} />
              </div>
              <div className="grid grid-cols-3 gap-3 text-xs pt-3 border-t border-slate-100 dark:border-slate-800">
                <div>
                  <p className="text-slate-500">Waiver</p>
                  <p className="font-mono font-semibold text-[#4F46E5] dark:text-indigo-400 mt-0.5">
                    {sc.benefitPercent}%
                  </p>
                </div>
                <div>
                  <p className="text-slate-500">Beneficiaries</p>
                  <p className="font-mono font-semibold text-slate-900 dark:text-white mt-0.5 tabular-nums">
                    {sc.beneficiariesCount} students
                  </p>
                </div>
                <div>
                  <p className="text-slate-500">Budget</p>
                  <p className="font-mono font-semibold text-slate-900 dark:text-white mt-0.5 tabular-nums">
                    {formatINR(sc.budgetAllocatedInr)}
                  </p>
                </div>
              </div>
            </Card>
          ))}
        </div>
      )}

      {/* EXPENSES */}
      {activeTab === 'expenses' && (
        <DataTable
          data={schoolExpenses}
          columns={expenseColumns}
          searchPlaceholder="Search voucher no, vendor, or expense head…"
        />
      )}

      {/* REFUNDS */}
      {activeTab === 'refunds' && (
        <DataTable
          data={schoolTxns.filter((t) => t.status === 'Refunded' || t.status === 'Paid')}
          columns={txnColumns}
          searchPlaceholder="Search refunded or paid receipts to initiate refund…"
        />
      )}

      {/* PRINTABLE FEE RECEIPT MODAL */}
      <Modal
        open={Boolean(receiptModal)}
        onClose={() => setReceiptModal(null)}
        title="Official Fee Payment Receipt"
        description="Print-ready school fee acknowledgement"
        size="md"
      >
        {receiptModal && (
          <div className="space-y-4">
            <div className="border border-slate-300 dark:border-slate-700 rounded-md p-5 space-y-4 bg-white dark:bg-slate-950 text-xs">
              <div className="text-center border-b border-slate-200 dark:border-slate-800 pb-3">
                <p className="font-display text-base font-bold text-slate-900 dark:text-white">
                  {school.name}
                </p>
                <p className="text-slate-500">
                  {school.city}, {school.state} · {school.boardName} Affiliation {school.affiliationNumber}
                </p>
              </div>
              <div className="flex items-center justify-between font-mono">
                <span>Receipt: {receiptModal.receiptNo}</span>
                <span>Date: {formatDate(receiptModal.date)}</span>
              </div>
              <dl className="grid grid-cols-2 gap-2.5 pt-2 border-t border-slate-100 dark:border-slate-800">
                <div>
                  <dt className="text-slate-500">Student</dt>
                  <dd className="font-medium text-slate-900 dark:text-white">
                    {receiptModal.studentName}
                  </dd>
                </div>
                <div>
                  <dt className="text-slate-500">Class</dt>
                  <dd className="font-medium text-slate-900 dark:text-white">{receiptModal.className}</dd>
                </div>
                <div>
                  <dt className="text-slate-500">Fee Head</dt>
                  <dd className="font-medium text-slate-900 dark:text-white">{receiptModal.feeHead}</dd>
                </div>
                <div>
                  <dt className="text-slate-500">Payment Mode</dt>
                  <dd className="font-medium text-slate-900 dark:text-white">{receiptModal.mode}</dd>
                </div>
              </dl>
              <div className="space-y-1.5 pt-3 border-t border-slate-200 dark:border-slate-800 font-mono tabular-nums">
                <div className="flex justify-between">
                  <span className="text-slate-500">Base Amount</span>
                  <span>{formatINR(receiptModal.amountInr)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Discount / Concession</span>
                  <span>-{formatINR(receiptModal.discountInr)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Late Fee</span>
                  <span>+{formatINR(receiptModal.lateFeeInr)}</span>
                </div>
                <div className="flex justify-between pt-2 border-t border-slate-300 dark:border-slate-700 text-sm font-bold text-slate-900 dark:text-white">
                  <span>Net Paid</span>
                  <span>{formatINR(receiptModal.netPaidInr)}</span>
                </div>
              </div>
              <div className="flex items-center justify-between pt-3 text-[11px] text-slate-500">
                <span>Collected By: {receiptModal.collectedBy}</span>
                <StatusText status={receiptModal.status} />
              </div>
            </div>
            <div className="flex justify-end gap-2">
              <Button variant="outline" onClick={() => setReceiptModal(null)}>
                Close
              </Button>
              <Button onClick={() => window.print()}>
                <Printer className="w-3.5 h-3.5" />
                <span>Print Receipt</span>
              </Button>
            </div>
          </div>
        )}
      </Modal>

      {/* ADD FEE STRUCTURE MODAL */}
      <Modal open={structureModalOpen} onClose={() => setStructureModalOpen(false)} title="Create Fee Structure" size="md">
        <form onSubmit={handleAddStructure} className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <FieldLabel>Class Group</FieldLabel>
              <Input value={strClass} onChange={(e) => setStrClass(e.target.value)} required />
            </div>
            <div>
              <FieldLabel>Fee Category</FieldLabel>
              <Select
                value={strCategory}
                onChange={(e) => setStrCategory(e.target.value as FeeStructure['category'])}
              >
                <option value="Tuition Fee">Tuition Fee</option>
                <option value="Annual Development">Annual Development</option>
                <option value="Lab & Computer">Lab & Computer</option>
                <option value="Transport Fee">Transport Fee</option>
                <option value="Examination Fee">Examination Fee</option>
              </Select>
            </div>
            <div>
              <FieldLabel>Installment Plan</FieldLabel>
              <Select
                value={strPlan}
                onChange={(e) => setStrPlan(e.target.value as FeeStructure['installmentPlan'])}
              >
                <option value="Quarterly">Quarterly</option>
                <option value="Half-Yearly">Half-Yearly</option>
                <option value="Annual">Annual</option>
                <option value="Monthly">Monthly</option>
              </Select>
            </div>
            <div>
              <FieldLabel>Amount (INR)</FieldLabel>
              <Input type="number" value={strAmount} onChange={(e) => setStrAmount(Number(e.target.value))} required />
            </div>
            <div>
              <FieldLabel>Due Date</FieldLabel>
              <Input type="date" value={strDueDate} onChange={(e) => setStrDueDate(e.target.value)} required />
            </div>
            <div>
              <FieldLabel>Late Fee / Day (INR)</FieldLabel>
              <Input type="number" value={strLateFee} onChange={(e) => setStrLateFee(Number(e.target.value))} />
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-3 border-t border-slate-200 dark:border-slate-800">
            <Button variant="outline" onClick={() => setStructureModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit">Save Fee Structure</Button>
          </div>
        </form>
      </Modal>

      {/* ADD SCHOLARSHIP MODAL */}
      <Modal open={scholarshipModalOpen} onClose={() => setScholarshipModalOpen(false)} title="Create Scholarship / Concession" size="md">
        <form onSubmit={handleAddScholarship} className="space-y-4">
          <div>
            <FieldLabel required>Scheme Title</FieldLabel>
            <Input value={schTitle} onChange={(e) => setSchTitle(e.target.value)} placeholder="e.g. National Sports Merit Waiver" required />
          </div>
          <div className="grid grid-cols-3 gap-3">
            <div className="col-span-3 sm:col-span-1">
              <FieldLabel>Category</FieldLabel>
              <Select
                value={schType}
                onChange={(e) => setSchType(e.target.value as ScholarshipDiscount['type'])}
              >
                <option value="Scholarship">Scholarship</option>
                <option value="Merit Discount">Merit Discount</option>
                <option value="Sibling Concession">Sibling Concession</option>
                <option value="EWS / RTE Quota">EWS / RTE Quota</option>
              </Select>
            </div>
            <div>
              <FieldLabel>Waiver %</FieldLabel>
              <Input type="number" min={5} max={100} value={schPct} onChange={(e) => setSchPct(Number(e.target.value))} />
            </div>
            <div>
              <FieldLabel>Annual Budget (INR)</FieldLabel>
              <Input type="number" value={schBudget} onChange={(e) => setSchBudget(Number(e.target.value))} />
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-3 border-t border-slate-200 dark:border-slate-800">
            <Button variant="outline" onClick={() => setScholarshipModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit">Create Scheme</Button>
          </div>
        </form>
      </Modal>

      {/* LOG EXPENSE MODAL */}
      <Modal open={expenseModalOpen} onClose={() => setExpenseModalOpen(false)} title="Log Expense Voucher" size="md">
        <form onSubmit={handleAddExpense} className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <FieldLabel>Expense Head</FieldLabel>
              <Select
                value={expCategory}
                onChange={(e) => setExpCategory(e.target.value as ExpenseRecord['category'])}
              >
                <option value="Salary & Payroll">Salary & Payroll</option>
                <option value="Utilities">Utilities</option>
                <option value="Transport Fuel">Transport Fuel</option>
                <option value="Lab & Library">Lab & Library</option>
                <option value="Maintenance">Maintenance</option>
                <option value="Events">Events</option>
              </Select>
            </div>
            <div>
              <FieldLabel>Payment Mode</FieldLabel>
              <Select
                value={expMode}
                onChange={(e) => setExpMode(e.target.value as ExpenseRecord['paymentMode'])}
              >
                <option value="Bank Transfer">Bank Transfer</option>
                <option value="Cash">Cash</option>
                <option value="Cheque">Cheque</option>
              </Select>
            </div>
          </div>
          <div>
            <FieldLabel required>Vendor / Payee</FieldLabel>
            <Input value={expVendor} onChange={(e) => setExpVendor(e.target.value)} placeholder="e.g. BSES Rajdhani Power Ltd" required />
          </div>
          <div>
            <FieldLabel required>Amount (INR)</FieldLabel>
            <Input type="number" min={100} value={expAmount} onChange={(e) => setExpAmount(Number(e.target.value))} required />
          </div>
          <div className="flex justify-end gap-2 pt-3 border-t border-slate-200 dark:border-slate-800">
            <Button variant="outline" onClick={() => setExpenseModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit">Log Voucher</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
