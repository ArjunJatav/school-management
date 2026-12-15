import React, { useMemo, useState } from 'react';
import type { ColumnDef } from '@tanstack/react-table';
import dayjs from 'dayjs';
import { toast } from 'sonner';
import {
  AlertTriangle,
  Award,
  BookOpen,
  Calendar,
  Check,
  Download,
  FileSpreadsheet,
  Plus,
  Printer,
  Save,
  Sliders,
  Trash2,
} from 'lucide-react';
import { useErpShallow } from '../../hooks/useErpSelectors';
import type {
  AcademicEvent,
  AttendanceEntry,
  BoardGradeBand,
  BoardSchoolConfig,
  ClassSectionConfig,
  ErpRoute,
  ExamResultRecord,
  ExamSchedule,
  TimetableSlot,
} from '../../types';
import {
  Button,
  Card,
  FieldLabel,
  Input,
  Modal,
  PageHeader,
  SegmentedTabs,
  Select,
  StatCard,
  StatusText,
  Textarea,
} from '../../components/ui';
import { DataTable } from '../../components/ui/DataTable';
import { exportToCsv, formatDate } from '../../lib/utils';
import { matchesSchoolScope } from '../../lib/schoolScope';

export function AcademicsBoardModule({ route }: { route: ErpRoute }) {
  if (route === 'board-engine') return <BoardConfigEngineView />;
  if (route === 'attendance' || route === 'principal-attendance')
    return <AttendanceView isPrincipalView={route === 'principal-attendance'} />;
  if (route === 'timetable') return <TimetableView />;
  if (
    route === 'examinations' ||
    route === 'results' ||
    route === 'principal-exams' ||
    route === 'principal-results'
  ) {
    return (
      <ExamsResultsView
        initialTab={route === 'results' || route === 'principal-results' ? 'results' : 'exams'}
        isPrincipalView={route === 'principal-exams' || route === 'principal-results'}
      />
    );
  }
  return <AcademicsStructureView isPrincipalView={route === 'principal-academics'} />;
}

/* ============================================================================
 * MODULE 4: ACADEMICS, CLASSES, SECTIONS, SUBJECTS & ACADEMIC CALENDAR
 * ========================================================================== */
function AcademicsStructureView({ isPrincipalView }: { isPrincipalView: boolean }) {
  const {
    classSections,
    events,
    staff,
    activeSchoolId,
    activeBranchId,
    academicSession,
    addClassSection,
    addAcademicEvent,
  } = useErpShallow((s) => ({
    classSections: s.classSections,
    events: s.events,
    staff: s.staff,
    activeSchoolId: s.activeSchoolId,
    activeBranchId: s.activeBranchId,
    academicSession: s.academicSession,
    addClassSection: s.addClassSection,
    addAcademicEvent: s.addAcademicEvent,
  }));

  const schoolClasses = useMemo(
    () =>
      classSections.filter((c) =>
        matchesSchoolScope(c, { schoolId: activeSchoolId, branchId: activeBranchId, academicSession })
      ),
    [classSections, activeSchoolId, activeBranchId, academicSession]
  );
  const schoolEvents = useMemo(
    () =>
      events.filter((e) =>
        matchesSchoolScope(e, { schoolId: activeSchoolId, branchId: activeBranchId, academicSession })
      ),
    [events, activeSchoolId, activeBranchId, academicSession]
  );
  const teachers = useMemo(
    () =>
      staff.filter(
        (s) =>
          matchesSchoolScope(s, { schoolId: activeSchoolId, branchId: activeBranchId, academicSession }) &&
          s.category === 'Teaching'
      ),
    [staff, activeSchoolId, activeBranchId, academicSession]
  );

  const [classModalOpen, setClassModalOpen] = useState(false);
  const [eventModalOpen, setEventModalOpen] = useState(false);

  const [clsName, setClsName] = useState('Class 9');
  const [secName, setSecName] = useState('B');
  const [roomNo, setRoomNo] = useState('C-204');
  const [classTeacher, setClassTeacher] = useState(teachers[0]?.fullName || 'Dr. Meenakshi Iyer');
  const [capacity, setCapacity] = useState(40);
  const [subjectsCsv, setSubjectsCsv] = useState(
    'English, Hindi, Mathematics, Science, Social Science, Information Technology'
  );

  const [evtTitle, setEvtTitle] = useState('');
  const [evtDate, setEvtDate] = useState(dayjs().add(10, 'day').format('YYYY-MM-DD'));
  const [evtType, setEvtType] = useState<AcademicEvent['type']>('Event');
  const [evtDesc, setEvtDesc] = useState('');

  const columns: ColumnDef<ClassSectionConfig, unknown>[] = [
    {
      accessorKey: 'className',
      header: 'Class & Section',
      cell: ({ row }) => (
        <span className="font-medium text-slate-900 dark:text-white">
          {row.original.className} — Section {row.original.section}
        </span>
      ),
    },
    {
      accessorKey: 'roomNo',
      header: 'Room',
      cell: ({ row }) => <span className="font-mono text-xs">{row.original.roomNo}</span>,
    },
    {
      accessorKey: 'classTeacher',
      header: 'Class Teacher',
      cell: ({ row }) => <span className="text-xs text-slate-700 dark:text-slate-300">{row.original.classTeacher}</span>,
    },
    {
      accessorKey: 'enrolled',
      header: 'Strength',
      cell: ({ row }) => (
        <span className="font-mono text-xs tabular-nums">
          {row.original.enrolled} / {row.original.capacity}
        </span>
      ),
    },
    {
      id: 'subjects',
      header: 'Curriculum Subjects',
      cell: ({ row }) => (
        <span className="text-xs text-slate-600 dark:text-slate-400">
          {row.original.subjects.join(' · ')}
        </span>
      ),
    },
  ];

  const handleAddClass = (e: React.FormEvent) => {
    e.preventDefault();
    addClassSection({
      schoolId: activeSchoolId,
      className: clsName,
      section: secName,
      roomNo,
      classTeacher,
      capacity,
      enrolled: 0,
      subjects: subjectsCsv
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean),
    });
    toast.success(`Created ${clsName}-${secName}`);
    setClassModalOpen(false);
  };

  const handleAddEvent = (e: React.FormEvent) => {
    e.preventDefault();
    if (!evtTitle.trim()) return;
    addAcademicEvent({
      schoolId: activeSchoolId,
      title: evtTitle.trim(),
      date: evtDate,
      type: evtType,
      description: evtDesc.trim() || 'Institutional academic calendar event',
    });
    toast.success('Academic calendar event scheduled');
    setEvtTitle('');
    setEvtDesc('');
    setEventModalOpen(false);
  };

  const totalSeats = schoolClasses.reduce((sum, c) => sum + c.capacity, 0);
  const totalEnrolled = schoolClasses.reduce((sum, c) => sum + c.enrolled, 0);

  return (
    <div className="space-y-6">
      <PageHeader
        title={isPrincipalView ? 'Academic Overview & Curriculum' : 'Classes, Sections & Curriculum'}
        subtitle={`Session ${academicSession} · Class-section allocations, subject combinations, and academic calendar`}
        actions={
          !isPrincipalView && (
            <>
              <Button variant="outline" onClick={() => setEventModalOpen(true)}>
                <Calendar className="w-3.5 h-3.5" />
                <span>Add Calendar Event</span>
              </Button>
              <Button onClick={() => setClassModalOpen(true)}>
                <Plus className="w-3.5 h-3.5" />
                <span>Add Class Section</span>
              </Button>
            </>
          )
        }
      />

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard label="Active Sections" value={schoolClasses.length} subtext="Allocated rooms & teachers" />
        <StatCard
          label="Seat Utilization"
          value={`${totalSeats ? Math.round((totalEnrolled / totalSeats) * 100) : 0}%`}
          subtext={`${totalEnrolled} / ${totalSeats} seats`}
        />
        <StatCard label="Teaching Faculty" value={teachers.length} subtext="Assigned to sections" />
        <StatCard label="Upcoming Calendar Events" value={schoolEvents.length} subtext={`Session ${academicSession}`} />
      </div>

      <DataTable
        data={schoolClasses}
        columns={columns}
        searchPlaceholder="Search class, section, room, teacher, or subject…"
      />

      <Card className="p-5">
        <div className="flex items-center justify-between mb-4">
          <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-white flex items-center gap-2">
            <Calendar className="w-4 h-4 text-[#4F46E5]" />
            <span>Academic Calendar ({academicSession})</span>
          </h3>
          <span className="text-xs text-slate-500">{schoolEvents.length} scheduled milestones</span>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {schoolEvents.map((ev) => (
            <div
              key={ev.id}
              className="p-4 rounded-md border border-slate-200 dark:border-slate-800 space-y-1.5"
            >
              <div className="flex items-center justify-between text-xs">
                <StatusText status={ev.type} />
                <span className="font-mono text-slate-500 tabular-nums">{formatDate(ev.date)}</span>
              </div>
              <p className="text-sm font-medium text-slate-900 dark:text-white">{ev.title}</p>
              <p className="text-xs text-slate-500 dark:text-slate-400">{ev.description}</p>
            </div>
          ))}
        </div>
      </Card>

      <Modal open={classModalOpen} onClose={() => setClassModalOpen(false)} title="Add Class & Section" size="md">
        <form onSubmit={handleAddClass} className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <FieldLabel required>Class</FieldLabel>
              <Input value={clsName} onChange={(e) => setClsName(e.target.value)} required />
            </div>
            <div>
              <FieldLabel required>Section</FieldLabel>
              <Input value={secName} onChange={(e) => setSecName(e.target.value)} required />
            </div>
            <div>
              <FieldLabel required>Classroom No</FieldLabel>
              <Input value={roomNo} onChange={(e) => setRoomNo(e.target.value)} required />
            </div>
            <div>
              <FieldLabel required>Max Capacity</FieldLabel>
              <Input
                type="number"
                value={capacity}
                onChange={(e) => setCapacity(Number(e.target.value))}
                min={10}
                max={80}
              />
            </div>
          </div>
          <div>
            <FieldLabel required>Class Teacher</FieldLabel>
            <Select value={classTeacher} onChange={(e) => setClassTeacher(e.target.value)}>
              {teachers.map((t) => (
                <option key={t.id} value={t.fullName}>
                  {t.fullName} ({t.department})
                </option>
              ))}
            </Select>
          </div>
          <div>
            <FieldLabel required>Subjects (comma separated)</FieldLabel>
            <Textarea rows={2} value={subjectsCsv} onChange={(e) => setSubjectsCsv(e.target.value)} />
          </div>
          <div className="flex justify-end gap-2 pt-3 border-t border-slate-200 dark:border-slate-800">
            <Button variant="outline" onClick={() => setClassModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit">Create Section</Button>
          </div>
        </form>
      </Modal>

      <Modal open={eventModalOpen} onClose={() => setEventModalOpen(false)} title="Schedule Academic Event" size="md">
        <form onSubmit={handleAddEvent} className="space-y-4">
          <div>
            <FieldLabel required>Event Title</FieldLabel>
            <Input value={evtTitle} onChange={(e) => setEvtTitle(e.target.value)} placeholder="e.g. Science Exhibition" required />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <FieldLabel required>Date</FieldLabel>
              <Input type="date" value={evtDate} onChange={(e) => setEvtDate(e.target.value)} required />
            </div>
            <div>
              <FieldLabel required>Category</FieldLabel>
              <Select value={evtType} onChange={(e) => setEvtType(e.target.value as AcademicEvent['type'])}>
                <option value="Exam">Exam</option>
                <option value="PTM">PTM</option>
                <option value="Event">Event</option>
                <option value="Holiday">Holiday</option>
                <option value="Deadline">Deadline</option>
              </Select>
            </div>
          </div>
          <div>
            <FieldLabel>Description</FieldLabel>
            <Textarea rows={2} value={evtDesc} onChange={(e) => setEvtDesc(e.target.value)} />
          </div>
          <div className="flex justify-end gap-2 pt-3 border-t border-slate-200 dark:border-slate-800">
            <Button variant="outline" onClick={() => setEventModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit">Add to Calendar</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

/* ============================================================================
 * MODULE 5: CONFIGURABLE INDIA-WIDE BOARD CONFIGURATION ENGINE
 * ========================================================================== */
function BoardConfigEngineView() {
  const {
    boardConfigs,
    boards,
    activeSchoolId,
    academicSession,
    saveBoardConfig,
    cloneBoardConfigVersion,
  } = useErpShallow((s) => ({
    boardConfigs: s.boardConfigs,
    boards: s.boards,
    activeSchoolId: s.activeSchoolId,
    academicSession: s.academicSession,
    saveBoardConfig: s.saveBoardConfig,
    cloneBoardConfigVersion: s.cloneBoardConfigVersion,
  }));

  const [selectedYear, setSelectedYear] = useState(academicSession);
  const schoolVersions = useMemo(
    () =>
      boardConfigs.filter(
        (c) => c.schoolId === activeSchoolId || c.boardCode === 'CBSE' || c.boardCode === 'RBSE'
      ),
    [boardConfigs, activeSchoolId]
  );

  const existingConfig =
    boardConfigs.find((c) => c.schoolId === activeSchoolId && c.academicYear === selectedYear) ||
    boardConfigs.find((c) => c.schoolId === activeSchoolId) ||
    boardConfigs[0];

  const [draft, setDraft] = useState<BoardSchoolConfig>(() => ({
    ...existingConfig,
    schoolId: activeSchoolId,
    academicYear: selectedYear,
    version: existingConfig.version || 'v1.0',
    effectiveFrom: existingConfig.effectiveFrom || dayjs().format('YYYY-MM-DD'),
  }));
  const [cloneModalOpen, setCloneModalOpen] = useState(false);
  const [cloneYear, setCloneYear] = useState('2027-28');
  const [cloneVersion, setCloneVersion] = useState('v2.0');

  const handleYearSwitch = (year: string) => {
    setSelectedYear(year);
    const match = boardConfigs.find((c) => c.schoolId === activeSchoolId && c.academicYear === year);
    if (match) {
      setDraft({ ...match });
    } else {
      setDraft((prev) => ({
        ...prev,
        id: `BCFG-${activeSchoolId}-${year}`,
        academicYear: year,
        version: 'v1.0',
        isLocked: false,
      }));
    }
  };

  const handleBoardPreset = (boardCode: string) => {
    const presetMap: Record<string, Partial<BoardSchoolConfig>> = {
      CBSE: {
        curriculumName: 'CBSE NEP-2020 Competency Framework (Editable Template)',
        passingCriteriaPercent: 33,
        minAttendanceForPromotion: 75,
        reportCardFormat: 'CBSE Holistic Progress Card',
        promotionRuleSummary: 'Minimum 33% aggregate & subject-wise pass plus 75% attendance.',
        academicTerms: [
          { name: 'Term 1 (Half-Yearly)', weightagePercent: 50, months: 'Apr – Sep' },
          { name: 'Term 2 (Annual)', weightagePercent: 50, months: 'Oct – Mar' },
        ],
        gradingScale: [
          { grade: 'A1', minPercent: 91, maxPercent: 100, gradePoint: 10, remark: 'Outstanding' },
          { grade: 'A2', minPercent: 81, maxPercent: 90, gradePoint: 9, remark: 'Excellent' },
          { grade: 'B1', minPercent: 71, maxPercent: 80, gradePoint: 8, remark: 'Very Good' },
          { grade: 'B2', minPercent: 61, maxPercent: 70, gradePoint: 7, remark: 'Good' },
          { grade: 'C1', minPercent: 51, maxPercent: 60, gradePoint: 6, remark: 'Above Average' },
          { grade: 'C2', minPercent: 41, maxPercent: 50, gradePoint: 5, remark: 'Average' },
          { grade: 'D', minPercent: 33, maxPercent: 40, gradePoint: 4, remark: 'Pass' },
          { grade: 'E', minPercent: 0, maxPercent: 32, gradePoint: 0, remark: 'Essential Repeat' },
        ],
      },
      RBSE: {
        curriculumName: 'Rajasthan Board of Secondary Education (RBSE) Configurable Template',
        passingCriteriaPercent: 33,
        minAttendanceForPromotion: 75,
        reportCardFormat: 'State Board Marks Ledger',
        promotionRuleSummary:
          'Minimum 33% aggregate & subject pass marks under RBSE guidelines with 75% attendance.',
        academicTerms: [
          { name: 'Unit Tests I–II & Half-Yearly (Ardhvaarshik)', weightagePercent: 40, months: 'Jul – Dec' },
          { name: 'Unit Test III & Annual (Vaarshik)', weightagePercent: 60, months: 'Jan – Apr' },
        ],
        gradingScale: [
          { grade: 'A+ (Distinction)', minPercent: 85, maxPercent: 100, gradePoint: 10, remark: 'First Div Distinction' },
          { grade: 'A (First Div)', minPercent: 60, maxPercent: 84, gradePoint: 8, remark: 'First Division' },
          { grade: 'B (Second Div)', minPercent: 48, maxPercent: 59, gradePoint: 6, remark: 'Second Division' },
          { grade: 'C (Third Div)', minPercent: 36, maxPercent: 47, gradePoint: 5, remark: 'Third Division' },
          { grade: 'D (Pass)', minPercent: 33, maxPercent: 35, gradePoint: 4, remark: 'Pass' },
          { grade: 'F (Supp)', minPercent: 0, maxPercent: 32, gradePoint: 0, remark: 'Supplementary' },
        ],
      },
      ICSE: {
        curriculumName: 'CISCE ICSE / ISC Assessment Structure',
        passingCriteriaPercent: 35,
        minAttendanceForPromotion: 75,
        reportCardFormat: 'ICSE Detailed Marks + Grade',
        promotionRuleSummary: 'Minimum 35% in English plus 4 best subjects and 75% attendance.',
      },
      IB: {
        curriculumName: 'IB PYP / MYP / Diploma Criterion Framework',
        passingCriteriaPercent: 40,
        minAttendanceForPromotion: 85,
        reportCardFormat: 'IB Criterion Rubrics',
        promotionRuleSummary: 'Minimum IB level 4 in HL subjects & 24/45 diploma points.',
      },
      CAMBRIDGE: {
        curriculumName: 'Cambridge IGCSE & A-Level Pathway',
        passingCriteriaPercent: 40,
        minAttendanceForPromotion: 80,
        reportCardFormat: 'IB Criterion Rubrics',
        promotionRuleSummary: 'Minimum Grade E across 5 IGCSE subjects including English & Math.',
      },
    };
    const preset = presetMap[boardCode] || {
      curriculumName: `${boardCode} State Board Academic Curriculum`,
      passingCriteriaPercent: 33,
      minAttendanceForPromotion: 75,
      reportCardFormat: 'State Board Marks Ledger',
      promotionRuleSummary: `As per ${boardCode} state board promotion guidelines (min 33% & 75% attendance).`,
    };
    setDraft((prev) => ({ ...prev, boardCode, ...preset }));
  };

  const updateGradeBand = (idx: number, patch: Partial<BoardGradeBand>) => {
    setDraft((prev) => ({
      ...prev,
      gradingScale: prev.gradingScale.map((g, i) => (i === idx ? { ...g, ...patch } : g)),
    }));
  };

  const addGradeBand = () => {
    setDraft((prev) => ({
      ...prev,
      gradingScale: [
        ...prev.gradingScale,
        { grade: 'NEW', minPercent: 0, maxPercent: 32, gradePoint: 0, remark: 'Needs Improvement' },
      ],
    }));
  };

  const removeGradeBand = (idx: number) => {
    setDraft((prev) => ({
      ...prev,
      gradingScale: prev.gradingScale.filter((_, i) => i !== idx),
    }));
  };

  const handleSave = () => {
    if (draft.isLocked) {
      toast.error('This historical version is locked. Clone a new version to modify rules.');
      return;
    }
    saveBoardConfig({ ...draft, schoolId: activeSchoolId, academicYear: selectedYear });
    toast.success(`Saved ${draft.boardCode} (${draft.version || 'v1.0'}) rules for ${selectedYear}`);
  };

  const handleCloneVersion = () => {
    const cloned = cloneBoardConfigVersion(draft, cloneYear, cloneVersion);
    setSelectedYear(cloneYear);
    setDraft(cloned);
    setCloneModalOpen(false);
    toast.success(`Created ${cloneVersion} for AY ${cloneYear} and preserved historical snapshot`);
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="CBSE & RBSE Board Configuration Engine"
        subtitle="Data-driven, versioned academic rules supporting CBSE, RBSE (Rajasthan Board), and extensible Indian boards without hardcoding"
        actions={
          <>
            <Button variant="outline" onClick={() => setCloneModalOpen(true)}>
              <Plus className="w-3.5 h-3.5" />
              <span>Clone New Version</span>
            </Button>
            <Button onClick={handleSave} disabled={Boolean(draft.isLocked)}>
              <Save className="w-3.5 h-3.5" />
              <span>Save Board Rules</span>
            </Button>
          </>
        }
      />

      {/* Quick Board Template Selector (CBSE & RBSE Highlight) */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <button
          type="button"
          onClick={() => handleBoardPreset('CBSE')}
          className={`text-left p-4 rounded-lg border transition-colors cursor-pointer bg-white dark:bg-slate-900 ${
            draft.boardCode === 'CBSE'
              ? 'border-[#4F46E5] ring-2 ring-[#4F46E5]/15'
              : 'border-slate-200 dark:border-slate-800 hover:border-slate-300'
          }`}
        >
          <div className="flex items-center justify-between text-xs">
            <span className="font-semibold text-[#4F46E5] dark:text-indigo-400">CBSE Template</span>
            <span className="font-mono text-slate-500">9-Point Scale</span>
          </div>
          <p className="text-xs text-slate-600 dark:text-slate-400 mt-1">
            NEP-2020 2-Term assessment, A1–E grade bands, 33% pass threshold
          </p>
        </button>

        <button
          type="button"
          onClick={() => handleBoardPreset('RBSE')}
          className={`text-left p-4 rounded-lg border transition-colors cursor-pointer bg-white dark:bg-slate-900 ${
            draft.boardCode === 'RBSE'
              ? 'border-[#4F46E5] ring-2 ring-[#4F46E5]/15'
              : 'border-slate-200 dark:border-slate-800 hover:border-slate-300'
          }`}
        >
          <div className="flex items-center justify-between text-xs">
            <span className="font-semibold text-[#4F46E5] dark:text-indigo-400">RBSE (Rajasthan) Template</span>
            <span className="font-mono text-slate-500">Division + Marks</span>
          </div>
          <p className="text-xs text-slate-600 dark:text-slate-400 mt-1">
            Ardhvaarshik + Vaarshik weightage, First/Second/Third Division &amp; 33% pass
          </p>
        </button>

        <Card className="p-4 flex flex-col justify-between">
          <div className="flex items-center justify-between text-xs">
            <span className="font-medium text-slate-500">Active Rule Version</span>
            <StatusText status={draft.isLocked ? 'Locked Snapshot' : 'Editable Draft'} />
          </div>
          <p className="font-mono text-sm font-semibold text-slate-900 dark:text-white mt-1">
            {draft.boardCode} · {draft.version || 'v1.0'} · AY {draft.academicYear}
          </p>
          <p className="text-[11px] text-slate-500 mt-0.5">
            Effective {formatDate(draft.effectiveFrom || dayjs().format('YYYY-MM-DD'))} · Historical records preserved
          </p>
        </Card>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <Card className="p-5 space-y-4">
          <div className="flex items-center gap-2">
            <Sliders className="w-4 h-4 text-[#4F46E5]" />
            <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-white">
              Board &amp; Session Rules
            </h3>
          </div>

          <div>
            <FieldLabel>Academic Year</FieldLabel>
            <Select value={selectedYear} onChange={(e) => handleYearSwitch(e.target.value)}>
              <option value="2024-25">2024-25</option>
              <option value="2025-26">2025-26</option>
              <option value="2026-27">2026-27</option>
              <option value="2027-28">2027-28</option>
            </Select>
          </div>

          <div>
            <FieldLabel>Education Board</FieldLabel>
            <Select value={draft.boardCode} onChange={(e) => handleBoardPreset(e.target.value)}>
              {boards.map((b) => (
                <option key={b.id} value={b.code}>
                  {b.code} — {b.name}
                </option>
              ))}
            </Select>
          </div>

          <div>
            <FieldLabel>Curriculum Framework</FieldLabel>
            <Input
              value={draft.curriculumName}
              onChange={(e) => setDraft({ ...draft, curriculumName: e.target.value })}
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <FieldLabel>Passing %</FieldLabel>
              <Input
                type="number"
                min={20}
                max={60}
                value={draft.passingCriteriaPercent}
                onChange={(e) => setDraft({ ...draft, passingCriteriaPercent: Number(e.target.value) })}
              />
            </div>
            <div>
              <FieldLabel>Min Attendance %</FieldLabel>
              <Input
                type="number"
                min={50}
                max={95}
                value={draft.minAttendanceForPromotion}
                onChange={(e) =>
                  setDraft({ ...draft, minAttendanceForPromotion: Number(e.target.value) })
                }
              />
            </div>
          </div>

          <div>
            <FieldLabel>Report Card Format</FieldLabel>
            <Select
              value={draft.reportCardFormat}
              onChange={(e) =>
                setDraft({
                  ...draft,
                  reportCardFormat: e.target.value as BoardSchoolConfig['reportCardFormat'],
                })
              }
            >
              <option value="CBSE Holistic Progress Card">CBSE Holistic Progress Card</option>
              <option value="ICSE Detailed Marks + Grade">ICSE Detailed Marks + Grade</option>
              <option value="IB Criterion Rubrics">IB Criterion Rubrics</option>
              <option value="State Board Marks Ledger">State Board Marks Ledger</option>
            </Select>
          </div>

          <div>
            <FieldLabel>Promotion Policy Summary</FieldLabel>
            <Textarea
              rows={3}
              value={draft.promotionRuleSummary}
              onChange={(e) => setDraft({ ...draft, promotionRuleSummary: e.target.value })}
            />
          </div>

          {/* Version History Switcher */}
          <div className="pt-3 border-t border-slate-200 dark:border-slate-800 space-y-2">
            <p className="text-xs font-semibold text-slate-900 dark:text-white">
              Saved Board Versions ({schoolVersions.length})
            </p>
            <div className="space-y-1.5 max-h-40 overflow-y-auto">
              {schoolVersions.map((ver) => (
                <button
                  key={ver.id}
                  type="button"
                  onClick={() => {
                    setSelectedYear(ver.academicYear);
                    setDraft({ ...ver });
                  }}
                  className={`w-full text-left px-2.5 py-2 rounded border text-xs flex items-center justify-between cursor-pointer ${
                    draft.id === ver.id
                      ? 'border-[#4F46E5] bg-indigo-50/50 dark:bg-indigo-950/30'
                      : 'border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/40'
                  }`}
                >
                  <span className="font-mono font-medium">
                    {ver.boardCode} · {ver.version || 'v1.0'} ({ver.academicYear})
                  </span>
                  <StatusText status={ver.isLocked ? 'Locked' : 'Active'} />
                </button>
              ))}
            </div>
          </div>
        </Card>

        <div className="lg:col-span-2 space-y-6">
          <Card className="p-5">
            <div className="flex items-center justify-between mb-4">
              <div>
                <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-white">
                  Grading Scale Bands ({draft.boardCode} · {draft.version || 'v1.0'})
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Used automatically during marks entry and report card generation
                </p>
              </div>
              <Button variant="outline" size="sm" onClick={addGradeBand} disabled={Boolean(draft.isLocked)}>
                <Plus className="w-3.5 h-3.5" />
                <span>Add Band</span>
              </Button>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500">
                    <th className="py-2 pr-2">Grade</th>
                    <th className="py-2 px-2">Min %</th>
                    <th className="py-2 px-2">Max %</th>
                    <th className="py-2 px-2">Grade Pt</th>
                    <th className="py-2 px-2">Descriptor / Remark</th>
                    <th className="py-2 pl-2 text-right">Remove</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {draft.gradingScale.map((band, idx) => (
                    <tr key={idx}>
                      <td className="py-2 pr-2">
                        <Input
                          value={band.grade}
                          disabled={Boolean(draft.isLocked)}
                          onChange={(e) => updateGradeBand(idx, { grade: e.target.value })}
                          className="h-8 w-28 font-mono text-xs"
                        />
                      </td>
                      <td className="py-2 px-2">
                        <Input
                          type="number"
                          disabled={Boolean(draft.isLocked)}
                          value={band.minPercent}
                          onChange={(e) => updateGradeBand(idx, { minPercent: Number(e.target.value) })}
                          className="h-8 w-20 font-mono text-xs"
                        />
                      </td>
                      <td className="py-2 px-2">
                        <Input
                          type="number"
                          disabled={Boolean(draft.isLocked)}
                          value={band.maxPercent}
                          onChange={(e) => updateGradeBand(idx, { maxPercent: Number(e.target.value) })}
                          className="h-8 w-20 font-mono text-xs"
                        />
                      </td>
                      <td className="py-2 px-2">
                        <Input
                          type="number"
                          disabled={Boolean(draft.isLocked)}
                          value={band.gradePoint}
                          onChange={(e) => updateGradeBand(idx, { gradePoint: Number(e.target.value) })}
                          className="h-8 w-20 font-mono text-xs"
                        />
                      </td>
                      <td className="py-2 px-2">
                        <Input
                          value={band.remark}
                          disabled={Boolean(draft.isLocked)}
                          onChange={(e) => updateGradeBand(idx, { remark: e.target.value })}
                          className="h-8 text-xs"
                        />
                      </td>
                      <td className="py-2 pl-2 text-right">
                        <Button
                          variant="ghost"
                          size="sm"
                          disabled={Boolean(draft.isLocked)}
                          onClick={() => removeGradeBand(idx)}
                        >
                          <Trash2 className="w-3.5 h-3.5 text-slate-400 hover:text-[#DC2626]" />
                        </Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <Card className="p-5">
              <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-white mb-3">
                Academic Terms &amp; Weightage
              </h3>
              <div className="space-y-3">
                {draft.academicTerms.map((term, idx) => (
                  <div
                    key={idx}
                    className="flex items-center justify-between text-xs pb-2.5 border-b border-slate-100 dark:border-slate-800 last:border-b-0"
                  >
                    <div>
                      <p className="font-medium text-slate-900 dark:text-white">{term.name}</p>
                      <p className="text-slate-500">{term.months}</p>
                    </div>
                    <span className="font-mono font-semibold text-[#4F46E5] dark:text-indigo-400 tabular-nums">
                      {term.weightagePercent}%
                    </span>
                  </div>
                ))}
              </div>
            </Card>

            <Card className="p-5">
              <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-white mb-3">
                Assessment Components
              </h3>
              <div className="space-y-3">
                {draft.assessmentTypes.map((at, idx) => (
                  <div
                    key={idx}
                    className="flex items-center justify-between text-xs pb-2.5 border-b border-slate-100 dark:border-slate-800 last:border-b-0"
                  >
                    <div>
                      <p className="font-medium text-slate-900 dark:text-white">{at.name}</p>
                      <p className="text-slate-500">Max Marks: {at.maxMarks}</p>
                    </div>
                    <span className="font-mono font-semibold text-slate-800 dark:text-slate-200 tabular-nums">
                      {at.weightagePercent}% wt
                    </span>
                  </div>
                ))}
              </div>
            </Card>
          </div>
        </div>
      </div>

      <Modal
        open={cloneModalOpen}
        onClose={() => setCloneModalOpen(false)}
        title="Clone Board Configuration Version"
        description="Locks the current historical template and creates a fresh editable version"
        size="sm"
      >
        <div className="space-y-4">
          <div>
            <FieldLabel required>Target Academic Year</FieldLabel>
            <Select value={cloneYear} onChange={(e) => setCloneYear(e.target.value)}>
              <option value="2026-27">2026-27</option>
              <option value="2027-28">2027-28</option>
              <option value="2028-29">2028-29</option>
            </Select>
          </div>
          <div>
            <FieldLabel required>New Version Tag</FieldLabel>
            <Input value={cloneVersion} onChange={(e) => setCloneVersion(e.target.value)} placeholder="v2.0" />
          </div>
          <div className="flex justify-end gap-2 pt-2 border-t border-slate-200 dark:border-slate-800">
            <Button variant="outline" onClick={() => setCloneModalOpen(false)}>
              Cancel
            </Button>
            <Button onClick={handleCloneVersion}>Create Version</Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}

/* ============================================================================
 * MODULE 6: ATTENDANCE MANAGEMENT (STUDENT & STAFF)
 * ========================================================================== */
function AttendanceView({ isPrincipalView }: { isPrincipalView: boolean }) {
  const { students, staff, attendance, activeSchoolId, activeBranchId, academicSession, markAttendance } = useErpShallow((s) => ({
    students: s.students,
    staff: s.staff,
    attendance: s.attendance,
    activeSchoolId: s.activeSchoolId,
    activeBranchId: s.activeBranchId,
    academicSession: s.academicSession,
    markAttendance: s.markAttendance,
  }));
  const [tab, setTab] = useState<'students' | 'staff'>('students');
  const [date, setDate] = useState(dayjs().format('YYYY-MM-DD'));
  const [selectedClass, setSelectedClass] = useState('ALL');

  const schoolStudents = useMemo(
    () =>
      students.filter(
        (s) =>
          matchesSchoolScope(s, { schoolId: activeSchoolId, branchId: activeBranchId, academicSession }) &&
          (s.status === 'Active' || s.status === 'Promoted') &&
          (selectedClass === 'ALL' || s.className === selectedClass)
      ),
    [students, activeSchoolId, activeBranchId, academicSession, selectedClass]
  );

  const schoolStaff = useMemo(
    () =>
      staff.filter((s) =>
        matchesSchoolScope(s, { schoolId: activeSchoolId, branchId: activeBranchId, academicSession })
      ),
    [staff, activeSchoolId, activeBranchId, academicSession]
  );

  const statusForStudent = (studentId: string): AttendanceEntry['status'] => {
    const found = attendance.find(
      (a) =>
        a.studentId === studentId &&
        a.date === date &&
        matchesSchoolScope(a, { schoolId: activeSchoolId, branchId: activeBranchId, academicSession })
    );
    return found?.status || 'Present';
  };

  const presentCount = schoolStudents.filter((s) => statusForStudent(s.id) === 'Present').length;
  const absentCount = schoolStudents.filter((s) => statusForStudent(s.id) === 'Absent').length;
  const lateCount = schoolStudents.filter(
    (s) => statusForStudent(s.id) === 'Late' || statusForStudent(s.id) === 'Half-Day'
  ).length;

  const markAllPresent = () => {
    schoolStudents.forEach((st) => {
      markAttendance({
        schoolId: activeSchoolId,
        date,
        className: st.className,
        section: st.section,
        studentId: st.id,
        studentName: st.fullName,
        status: 'Present',
      });
    });
    toast.success(`Marked ${schoolStudents.length} students Present for ${formatDate(date)}`);
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title={isPrincipalView ? 'Attendance Overview & Compliance' : 'Daily Attendance Management'}
        subtitle="Class-wise student attendance roll call, staff presence tracking, and compliance exports"
        actions={
          <>
            <Button
              variant="outline"
              onClick={() =>
                exportToCsv(
                  `attendance_${date}.csv`,
                  ['Date', 'Admission No', 'Student', 'Class', 'Section', 'Status'],
                  schoolStudents.map((s) => [
                    date,
                    s.admissionNo,
                    s.fullName,
                    s.className,
                    s.section,
                    statusForStudent(s.id),
                  ])
                )
              }
            >
              <Download className="w-3.5 h-3.5" />
              <span>Export CSV</span>
            </Button>
            {tab === 'students' && !isPrincipalView && (
              <Button onClick={markAllPresent}>
                <Check className="w-3.5 h-3.5" />
                <span>Mark All Present</span>
              </Button>
            )}
          </>
        }
      />

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          label="Present Today"
          value={presentCount}
          trend={{
            text: `${schoolStudents.length ? Math.round((presentCount / schoolStudents.length) * 100) : 0}% rate`,
            positive: true,
          }}
        />
        <StatCard label="Absent" value={absentCount} subtext="SMS parent alert eligible" />
        <StatCard label="Late / Half-Day" value={lateCount} subtext="Logged at campus gate" />
        <StatCard
          label="Staff Attendance Avg"
          value={`${
            schoolStaff.length
              ? Math.round(schoolStaff.reduce((a, b) => a + b.attendancePercent, 0) / schoolStaff.length)
              : 0
          }%`}
          subtext={`${schoolStaff.length} faculty & staff`}
        />
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <SegmentedTabs
          value={tab}
          onChange={setTab}
          tabs={[
            { id: 'students', label: 'Student Attendance', count: schoolStudents.length },
            { id: 'staff', label: 'Staff Attendance', count: schoolStaff.length },
          ]}
        />
        {tab === 'students' && (
          <div className="flex flex-wrap items-center gap-2">
            <Input
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="w-40 h-9 text-xs"
            />
            <Select
              value={selectedClass}
              onChange={(e) => setSelectedClass(e.target.value)}
              className="w-36 h-9 text-xs"
            >
              <option value="ALL">All Classes</option>
              {Array.from(
                new Set(
                  students
                    .filter((s) =>
                      matchesSchoolScope(s, {
                        schoolId: activeSchoolId,
                        branchId: activeBranchId,
                        academicSession,
                      })
                    )
                    .map((s) => s.className)
                )
              ).map(
                (cls) => (
                  <option key={cls} value={cls}>
                    {cls}
                  </option>
                )
              )}
            </Select>
          </div>
        )}
      </div>

      {tab === 'students' ? (
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 text-xs font-medium text-slate-500">
                  <th className="py-3 px-5">Student</th>
                  <th className="py-3 px-4">Class</th>
                  <th className="py-3 px-4">YTD Attendance</th>
                  <th className="py-3 px-4">Status ({formatDate(date)})</th>
                  <th className="py-3 px-5 text-right">Mark Roll Call</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {schoolStudents.map((st) => {
                  const current = statusForStudent(st.id);
                  return (
                    <tr key={st.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                      <td className="py-3 px-5">
                        <p className="font-medium text-slate-900 dark:text-white">{st.fullName}</p>
                        <p className="text-xs text-slate-500 font-mono">
                          {st.admissionNo} · Roll {st.rollNo}
                        </p>
                      </td>
                      <td className="py-3 px-4 text-xs text-slate-700 dark:text-slate-300">
                        {st.className}-{st.section}
                      </td>
                      <td className="py-3 px-4 font-mono text-xs tabular-nums text-slate-700 dark:text-slate-300">
                        {st.attendancePercent}%
                      </td>
                      <td className="py-3 px-4">
                        <StatusText status={current} />
                      </td>
                      <td className="py-3 px-5 text-right">
                        <div className="inline-flex items-center gap-1">
                          {(['Present', 'Absent', 'Late', 'Half-Day'] as const).map((status) => (
                            <button
                              key={status}
                              type="button"
                              onClick={() => {
                                markAttendance({
                                  schoolId: activeSchoolId,
                                  date,
                                  className: st.className,
                                  section: st.section,
                                  studentId: st.id,
                                  studentName: st.fullName,
                                  status,
                                });
                              }}
                              className={`px-2.5 py-1 rounded text-xs font-medium transition-colors cursor-pointer ${
                                current === status
                                  ? 'bg-[#4F46E5] text-white'
                                  : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
                              }`}
                            >
                              {status === 'Half-Day' ? 'Half' : status[0]}
                            </button>
                          ))}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </Card>
      ) : (
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 text-xs font-medium text-slate-500">
                  <th className="py-3 px-5">Staff Member</th>
                  <th className="py-3 px-4">Department</th>
                  <th className="py-3 px-4">Category</th>
                  <th className="py-3 px-4">Attendance %</th>
                  <th className="py-3 px-5">Current Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {schoolStaff.map((member) => (
                  <tr key={member.id}>
                    <td className="py-3 px-5">
                      <p className="font-medium text-slate-900 dark:text-white">{member.fullName}</p>
                      <p className="text-xs text-slate-500">
                        {member.employeeCode} · {member.designation}
                      </p>
                    </td>
                    <td className="py-3 px-4 text-xs">{member.department}</td>
                    <td className="py-3 px-4 text-xs text-slate-600 dark:text-slate-400">{member.category}</td>
                    <td className="py-3 px-4 font-mono text-xs tabular-nums">{member.attendancePercent}%</td>
                    <td className="py-3 px-5">
                      <StatusText status={member.status} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}
    </div>
  );
}

/* ============================================================================
 * MODULE 7: TIMETABLE WITH CONFLICT DETECTION & SUBSTITUTE ASSIGNMENT
 * ========================================================================== */
function TimetableView() {
  const {
    timetable,
    classSections,
    staff,
    activeSchoolId,
    activeBranchId,
    academicSession,
    addTimetableSlot,
    deleteTimetableSlot,
  } = useErpShallow((s) => ({
    timetable: s.timetable,
    classSections: s.classSections,
    staff: s.staff,
    activeSchoolId: s.activeSchoolId,
    activeBranchId: s.activeBranchId,
    academicSession: s.academicSession,
    addTimetableSlot: s.addTimetableSlot,
    deleteTimetableSlot: s.deleteTimetableSlot,
  }));

  const schoolSlots = useMemo(
    () =>
      timetable.filter((t) =>
        matchesSchoolScope(t, { schoolId: activeSchoolId, branchId: activeBranchId, academicSession })
      ),
    [timetable, activeSchoolId, activeBranchId, academicSession]
  );
  const schoolClasses = classSections.filter((c) =>
    matchesSchoolScope(c, { schoolId: activeSchoolId, branchId: activeBranchId, academicSession })
  );
  const teachers = staff.filter(
    (s) =>
      matchesSchoolScope(s, { schoolId: activeSchoolId, branchId: activeBranchId, academicSession }) &&
      s.category === 'Teaching'
  );

  const [viewMode, setViewMode] = useState<'class' | 'teacher'>('class');
  const [selectedClassKey, setSelectedClassKey] = useState(
    schoolClasses[0] ? `${schoolClasses[0].className}|${schoolClasses[0].section}` : 'Class 10|A'
  );
  const [selectedTeacherId, setSelectedTeacherId] = useState(teachers[0]?.id || '');
  const [modalOpen, setModalOpen] = useState(false);
  const [conflictMsg, setConflictMsg] = useState<string | null>(null);

  const [day, setDay] = useState<TimetableSlot['day']>('Mon');
  const [period, setPeriod] = useState(1);
  const [subject, setSubject] = useState('Mathematics');
  const [slotTeacherId, setSlotTeacherId] = useState(teachers[0]?.id || '');
  const [roomNo, setRoomNo] = useState('B-102');
  const [isSubstitute, setIsSubstitute] = useState(false);

  const days: TimetableSlot['day'][] = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  const periods = [
    { num: 1, time: '08:00 – 08:45' },
    { num: 2, time: '08:45 – 09:30' },
    { num: 3, time: '09:45 – 10:30' },
    { num: 4, time: '10:30 – 11:15' },
    { num: 5, time: '11:30 – 12:15' },
    { num: 6, time: '12:15 – 01:00' },
  ];

  const [targetClassName, targetSection] = selectedClassKey.split('|');

  const filteredSlots = useMemo(() => {
    if (viewMode === 'class') {
      return schoolSlots.filter(
        (s) => s.className === targetClassName && s.section === targetSection
      );
    }
    return schoolSlots.filter((s) => s.teacherId === selectedTeacherId);
  }, [schoolSlots, viewMode, targetClassName, targetSection, selectedTeacherId]);

  const handleAddSlot = (e: React.FormEvent) => {
    e.preventDefault();
    setConflictMsg(null);
    const teacher = teachers.find((t) => t.id === slotTeacherId) || teachers[0];
    const pObj = periods.find((p) => p.num === period) || periods[0];
    const res = addTimetableSlot({
      schoolId: activeSchoolId,
      className: targetClassName || 'Class 10',
      section: targetSection || 'A',
      day,
      period,
      timeRange: pObj.time,
      subject,
      teacherId: teacher?.id || 'STF-1',
      teacherName: teacher?.fullName || 'Faculty',
      roomNo,
      isSubstitute,
    });
    if (!res.ok) {
      setConflictMsg(res.conflict || 'Scheduling conflict detected.');
      toast.error(res.conflict || 'Timetable conflict detected');
      return;
    }
    toast.success(`Scheduled ${subject} on ${day} Period ${period}`);
    setModalOpen(false);
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Timetable & Substitute Scheduling"
        subtitle="Class-wise and teacher-wise period matrix with automatic double-booking conflict detection"
        actions={
          <Button
            onClick={() => {
              setConflictMsg(null);
              setModalOpen(true);
            }}
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Schedule Period / Substitute</span>
          </Button>
        }
      />

      <div className="flex flex-wrap items-center justify-between gap-3">
        <SegmentedTabs
          value={viewMode}
          onChange={setViewMode}
          tabs={[
            { id: 'class', label: 'Class-Wise Grid' },
            { id: 'teacher', label: 'Teacher-Wise Grid' },
          ]}
        />
        {viewMode === 'class' ? (
          <Select
            value={selectedClassKey}
            onChange={(e) => setSelectedClassKey(e.target.value)}
            className="w-56 h-9 text-xs"
          >
            {schoolClasses.map((c) => (
              <option key={c.id} value={`${c.className}|${c.section}`}>
                {c.className} — Section {c.section} ({c.roomNo})
              </option>
            ))}
          </Select>
        ) : (
          <Select
            value={selectedTeacherId}
            onChange={(e) => setSelectedTeacherId(e.target.value)}
            className="w-64 h-9 text-xs"
          >
            {teachers.map((t) => (
              <option key={t.id} value={t.id}>
                {t.fullName} ({t.department})
              </option>
            ))}
          </Select>
        )}
      </div>

      <Card className="overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 text-slate-500">
                <th className="py-3 px-4 w-32">Period</th>
                {days.map((d) => (
                  <th key={d} className="py-3 px-3 min-w-[140px]">
                    {d}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {periods.map((p) => (
                <tr key={p.num}>
                  <td className="py-3 px-4 font-mono bg-slate-50/40 dark:bg-slate-950/30">
                    <p className="font-semibold text-slate-900 dark:text-white">Period {p.num}</p>
                    <p className="text-[11px] text-slate-500">{p.time}</p>
                  </td>
                  {days.map((d) => {
                    const slot = filteredSlots.find((s) => s.day === d && s.period === p.num);
                    return (
                      <td
                        key={d}
                        className="py-2.5 px-3 align-top border-l border-slate-100 dark:border-slate-800/70"
                      >
                        {slot ? (
                          <div className="p-2.5 rounded-md bg-indigo-50/70 dark:bg-indigo-950/30 border border-indigo-200/70 dark:border-indigo-900/60 space-y-1">
                            <div className="flex items-start justify-between gap-1">
                              <p className="font-semibold text-slate-900 dark:text-white">
                                {slot.subject}
                              </p>
                              <button
                                type="button"
                                onClick={() => {
                                  deleteTimetableSlot(slot.id);
                                  toast.info('Timetable slot removed');
                                }}
                                aria-label="Remove slot"
                                className="text-slate-400 hover:text-[#DC2626] cursor-pointer"
                              >
                                <Trash2 className="w-3 h-3" />
                              </button>
                            </div>
                            <p className="text-[11px] text-slate-600 dark:text-slate-300">
                              {viewMode === 'class'
                                ? slot.teacherName
                                : `${slot.className}-${slot.section}`}
                            </p>
                            <p className="text-[11px] font-mono text-slate-500">
                              Room {slot.roomNo}
                              {slot.isSubstitute ? ' · Substitute' : ''}
                            </p>
                          </div>
                        ) : (
                          <span className="text-[11px] text-slate-400">—</span>
                        )}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title="Schedule Period / Assign Substitute"
        description={`Adding to ${targetClassName || 'Class 10'}-${targetSection || 'A'} with real-time conflict checks`}
        size="md"
      >
        <form onSubmit={handleAddSlot} className="space-y-4">
          {conflictMsg && (
            <div className="rounded-md border border-red-200 dark:border-red-900 bg-red-50 dark:bg-red-950/40 p-3 flex items-start gap-2 text-xs text-[#DC2626] dark:text-red-300">
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{conflictMsg}</span>
            </div>
          )}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <FieldLabel>Day</FieldLabel>
              <Select value={day} onChange={(e) => setDay(e.target.value as TimetableSlot['day'])}>
                {days.map((d) => (
                  <option key={d} value={d}>
                    {d}
                  </option>
                ))}
              </Select>
            </div>
            <div>
              <FieldLabel>Period</FieldLabel>
              <Select value={period} onChange={(e) => setPeriod(Number(e.target.value))}>
                {periods.map((p) => (
                  <option key={p.num} value={p.num}>
                    Period {p.num} ({p.time})
                  </option>
                ))}
              </Select>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <FieldLabel required>Subject</FieldLabel>
              <Input value={subject} onChange={(e) => setSubject(e.target.value)} required />
            </div>
            <div>
              <FieldLabel required>Room No</FieldLabel>
              <Input value={roomNo} onChange={(e) => setRoomNo(e.target.value)} required />
            </div>
          </div>
          <div>
            <FieldLabel required>Assigned Teacher</FieldLabel>
            <Select value={slotTeacherId} onChange={(e) => setSlotTeacherId(e.target.value)}>
              {teachers.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.fullName} ({t.department})
                </option>
              ))}
            </Select>
          </div>
          <label className="flex items-center gap-2 text-xs text-slate-700 dark:text-slate-300 cursor-pointer">
            <input
              type="checkbox"
              checked={isSubstitute}
              onChange={(e) => setIsSubstitute(e.target.checked)}
              className="rounded border-slate-300"
            />
            <span>Mark as Substitute Teacher Arrangement</span>
          </label>
          <div className="flex justify-end gap-2 pt-3 border-t border-slate-200 dark:border-slate-800">
            <Button variant="outline" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit">Validate & Save Slot</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

/* ============================================================================
 * MODULE 8: EXAMINATIONS, MARKS ENTRY, APPROVALS & PRINTABLE REPORT CARDS
 * ========================================================================== */
function ExamsResultsView({
  initialTab,
  isPrincipalView,
}: {
  initialTab: 'exams' | 'results';
  isPrincipalView: boolean;
}) {
  const {
    exams,
    results,
    students,
    schools,
    boardConfigs,
    activeSchoolId,
    activeBranchId,
    academicSession,
    addExam,
    updateExamStatus,
    saveExamResult,
    approveResult,
  } = useErpShallow((s) => ({
    exams: s.exams,
    results: s.results,
    students: s.students,
    schools: s.schools,
    boardConfigs: s.boardConfigs,
    activeSchoolId: s.activeSchoolId,
    activeBranchId: s.activeBranchId,
    academicSession: s.academicSession,
    addExam: s.addExam,
    updateExamStatus: s.updateExamStatus,
    saveExamResult: s.saveExamResult,
    approveResult: s.approveResult,
  }));

  const [tab, setTab] = useState<'exams' | 'results'>(initialTab);
  const [examModalOpen, setExamModalOpen] = useState(false);
  const [marksModalOpen, setMarksModalOpen] = useState(false);
  const [reportCard, setReportCard] = useState<ExamResultRecord | null>(null);

  const school = schools.find((s) => s.id === activeSchoolId) || schools[0];
  const boardConfig =
    boardConfigs.find((c) => c.schoolId === activeSchoolId) || boardConfigs[0];
  const schoolExams = useMemo(
    () =>
      exams.filter((e) =>
        matchesSchoolScope(e, { schoolId: activeSchoolId, branchId: activeBranchId, academicSession })
      ),
    [exams, activeSchoolId, activeBranchId, academicSession]
  );
  const schoolResults = useMemo(
    () =>
      results.filter((r) =>
        matchesSchoolScope(r, { schoolId: activeSchoolId, branchId: activeBranchId, academicSession })
      ),
    [results, activeSchoolId, activeBranchId, academicSession]
  );
  const schoolStudents = useMemo(
    () =>
      students.filter(
        (s) =>
          matchesSchoolScope(s, { schoolId: activeSchoolId, branchId: activeBranchId, academicSession }) &&
          s.status === 'Active'
      ),
    [students, activeSchoolId, activeBranchId, academicSession]
  );

  // New exam state
  const [examName, setExamName] = useState('');
  const [examTerm, setExamTerm] = useState('Term 2');
  const [examClass, setExamClass] = useState('Class 10');
  const [startDate, setStartDate] = useState(dayjs().add(14, 'day').format('YYYY-MM-DD'));
  const [endDate, setEndDate] = useState(dayjs().add(22, 'day').format('YYYY-MM-DD'));
  const [maxMarks, setMaxMarks] = useState(100);

  // Marks entry state
  const [markExamId, setMarkExamId] = useState(schoolExams[0]?.id || '');
  const [markStudentId, setMarkStudentId] = useState(schoolStudents[0]?.id || '');
  const [mathMarks, setMathMarks] = useState(88);
  const [sciMarks, setSciMarks] = useState(91);
  const [engMarks, setEngMarks] = useState(86);
  const [sstMarks, setSstMarks] = useState(84);

  const computeGrade = (pct: number) => {
    const band = boardConfig.gradingScale.find(
      (b) => pct >= b.minPercent && pct <= b.maxPercent
    );
    return band?.grade || (pct >= boardConfig.passingCriteriaPercent ? 'B2' : 'E');
  };

  const handleCreateExam = (e: React.FormEvent) => {
    e.preventDefault();
    if (!examName.trim()) return;
    addExam({
      schoolId: activeSchoolId,
      name: examName.trim(),
      term: examTerm,
      className: examClass,
      startDate,
      endDate,
      maxMarks,
      status: 'Scheduled',
    });
    toast.success(`Exam "${examName.trim()}" scheduled`);
    setExamName('');
    setExamModalOpen(false);
  };

  const handleSaveMarks = (e: React.FormEvent) => {
    e.preventDefault();
    const exam = schoolExams.find((ex) => ex.id === markExamId) || schoolExams[0];
    const student = schoolStudents.find((st) => st.id === markStudentId) || schoolStudents[0];
    if (!exam || !student) return;
    const subjectMarks = [
      { subject: 'English', obtained: engMarks, max: 100 },
      { subject: 'Mathematics', obtained: mathMarks, max: 100 },
      { subject: 'Science', obtained: sciMarks, max: 100 },
      { subject: 'Social Science', obtained: sstMarks, max: 100 },
    ];
    const totalObtained = subjectMarks.reduce((a, b) => a + b.obtained, 0);
    const totalMax = subjectMarks.reduce((a, b) => a + b.max, 0);
    const percentage = Number(((totalObtained / totalMax) * 100).toFixed(1));
    const grade = computeGrade(percentage);

    saveExamResult({
      schoolId: activeSchoolId,
      examId: exam.id,
      examName: exam.name,
      studentId: student.id,
      studentName: student.fullName,
      className: student.className,
      section: student.section,
      subjectMarks,
      totalObtained,
      totalMax,
      percentage,
      grade,
      approvalStatus: 'Pending Approval',
    });
    toast.success(`Marks saved (${percentage}% · Grade ${grade}) and sent for Principal approval`);
    setMarksModalOpen(false);
    setTab('results');
  };

  const examColumns: ColumnDef<ExamSchedule, unknown>[] = [
    {
      accessorKey: 'name',
      header: 'Examination',
      cell: ({ row }) => (
        <div>
          <p className="font-medium text-slate-900 dark:text-white">{row.original.name}</p>
          <p className="text-xs text-slate-500">{row.original.term}</p>
        </div>
      ),
    },
    { accessorKey: 'className', header: 'Target Class' },
    {
      id: 'dates',
      header: 'Schedule',
      cell: ({ row }) => (
        <span className="font-mono text-xs tabular-nums text-slate-600 dark:text-slate-300">
          {formatDate(row.original.startDate)} – {formatDate(row.original.endDate)}
        </span>
      ),
    },
    {
      accessorKey: 'maxMarks',
      header: 'Max Marks',
      cell: ({ row }) => <span className="font-mono text-xs tabular-nums">{row.original.maxMarks}</span>,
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
          {row.original.status !== 'Published' && (
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                const next: ExamSchedule['status'] =
                  row.original.status === 'Scheduled'
                    ? 'Marks Entry'
                    : row.original.status === 'Marks Entry'
                      ? 'Pending Principal Approval'
                      : 'Published';
                updateExamStatus(row.original.id, next);
                toast.success(`${row.original.name} moved to ${next}`);
              }}
            >
              Advance Stage
            </Button>
          )}
        </div>
      ),
    },
  ];

  const resultColumns: ColumnDef<ExamResultRecord, unknown>[] = [
    {
      accessorKey: 'studentName',
      header: 'Student',
      cell: ({ row }) => (
        <div>
          <p className="font-medium text-slate-900 dark:text-white">{row.original.studentName}</p>
          <p className="text-xs text-slate-500">
            {row.original.className}-{row.original.section} · {row.original.examName}
          </p>
        </div>
      ),
    },
    {
      id: 'score',
      header: 'Marks',
      cell: ({ row }) => (
        <span className="font-mono text-xs tabular-nums">
          {row.original.totalObtained} / {row.original.totalMax}
        </span>
      ),
    },
    {
      accessorKey: 'percentage',
      header: 'Percentage',
      cell: ({ row }) => (
        <span className="font-mono text-xs font-semibold tabular-nums text-slate-900 dark:text-white">
          {row.original.percentage}%
        </span>
      ),
    },
    {
      accessorKey: 'grade',
      header: `${boardConfig.boardCode} Grade`,
      cell: ({ row }) => (
        <span className="font-mono text-xs font-semibold text-[#4F46E5] dark:text-indigo-400">
          {row.original.grade}
        </span>
      ),
    },
    {
      accessorKey: 'approvalStatus',
      header: 'Approval',
      cell: ({ row }) => <StatusText status={row.original.approvalStatus} />,
    },
    {
      id: 'actions',
      header: 'Actions',
      enableSorting: false,
      cell: ({ row }) => (
        <div className="flex items-center gap-1.5">
          <Button variant="outline" size="sm" onClick={() => setReportCard(row.original)}>
            <Award className="w-3.5 h-3.5" />
            <span>Report Card</span>
          </Button>
          {row.original.approvalStatus !== 'Approved' && (
            <Button
              variant="success"
              size="sm"
              onClick={() => {
                approveResult(row.original.id, 'Approved');
                toast.success(`Approved result for ${row.original.studentName}`);
              }}
            >
              <Check className="w-3.5 h-3.5" />
              <span>Approve</span>
            </Button>
          )}
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title={isPrincipalView ? 'Examination & Result Approvals' : 'Examinations & Report Cards'}
        subtitle={`Active Board Engine: ${boardConfig.boardCode} (${boardConfig.reportCardFormat}) · Passing Criteria ${boardConfig.passingCriteriaPercent}%`}
        actions={
          <>
            <Button variant="outline" onClick={() => setMarksModalOpen(true)}>
              <FileSpreadsheet className="w-3.5 h-3.5" />
              <span>Enter Marks</span>
            </Button>
            {!isPrincipalView && (
              <Button onClick={() => setExamModalOpen(true)}>
                <Plus className="w-3.5 h-3.5" />
                <span>Schedule Exam</span>
              </Button>
            )}
          </>
        }
      />

      <SegmentedTabs
        value={tab}
        onChange={setTab}
        tabs={[
          { id: 'exams', label: 'Exam Schedules', count: schoolExams.length },
          { id: 'results', label: 'Results & Report Cards', count: schoolResults.length },
        ]}
      />

      {tab === 'exams' ? (
        <DataTable
          data={schoolExams}
          columns={examColumns}
          searchPlaceholder="Search exams by name, term, or class…"
        />
      ) : (
        <DataTable
          data={schoolResults}
          columns={resultColumns}
          searchPlaceholder="Search student results, grade, or exam…"
        />
      )}

      {/* Schedule Exam Modal */}
      <Modal open={examModalOpen} onClose={() => setExamModalOpen(false)} title="Schedule Examination" size="md">
        <form onSubmit={handleCreateExam} className="space-y-4">
          <div>
            <FieldLabel required>Exam Title</FieldLabel>
            <Input
              value={examName}
              onChange={(e) => setExamName(e.target.value)}
              placeholder="e.g. Annual Final Examination 2027"
              required
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <FieldLabel>Term</FieldLabel>
              <Select value={examTerm} onChange={(e) => setExamTerm(e.target.value)}>
                <option value="Term 1">Term 1</option>
                <option value="Term 2">Term 2</option>
                <option value="Annual">Annual</option>
              </Select>
            </div>
            <div>
              <FieldLabel>Class</FieldLabel>
              <Input value={examClass} onChange={(e) => setExamClass(e.target.value)} />
            </div>
            <div>
              <FieldLabel>Start Date</FieldLabel>
              <Input type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} />
            </div>
            <div>
              <FieldLabel>End Date</FieldLabel>
              <Input type="date" value={endDate} onChange={(e) => setEndDate(e.target.value)} />
            </div>
          </div>
          <div>
            <FieldLabel>Max Marks per Subject</FieldLabel>
            <Input type="number" value={maxMarks} onChange={(e) => setMaxMarks(Number(e.target.value))} />
          </div>
          <div className="flex justify-end gap-2 pt-3 border-t border-slate-200 dark:border-slate-800">
            <Button variant="outline" onClick={() => setExamModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit">Schedule Exam</Button>
          </div>
        </form>
      </Modal>

      {/* Marks Entry Modal */}
      <Modal
        open={marksModalOpen}
        onClose={() => setMarksModalOpen(false)}
        title="Enter Examination Marks"
        description={`Grades auto-computed via ${boardConfig.boardCode} Board Configuration Engine`}
        size="md"
      >
        <form onSubmit={handleSaveMarks} className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <FieldLabel>Examination</FieldLabel>
              <Select value={markExamId} onChange={(e) => setMarkExamId(e.target.value)}>
                {schoolExams.map((ex) => (
                  <option key={ex.id} value={ex.id}>
                    {ex.name}
                  </option>
                ))}
              </Select>
            </div>
            <div>
              <FieldLabel>Student</FieldLabel>
              <Select value={markStudentId} onChange={(e) => setMarkStudentId(e.target.value)}>
                {schoolStudents.map((st) => (
                  <option key={st.id} value={st.id}>
                    {st.fullName} ({st.className}-{st.section})
                  </option>
                ))}
              </Select>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <FieldLabel>English (out of 100)</FieldLabel>
              <Input type="number" min={0} max={100} value={engMarks} onChange={(e) => setEngMarks(Number(e.target.value))} />
            </div>
            <div>
              <FieldLabel>Mathematics (out of 100)</FieldLabel>
              <Input type="number" min={0} max={100} value={mathMarks} onChange={(e) => setMathMarks(Number(e.target.value))} />
            </div>
            <div>
              <FieldLabel>Science (out of 100)</FieldLabel>
              <Input type="number" min={0} max={100} value={sciMarks} onChange={(e) => setSciMarks(Number(e.target.value))} />
            </div>
            <div>
              <FieldLabel>Social Science (out of 100)</FieldLabel>
              <Input type="number" min={0} max={100} value={sstMarks} onChange={(e) => setSstMarks(Number(e.target.value))} />
            </div>
          </div>
          <div className="p-3 rounded-md bg-slate-50 dark:bg-slate-800/60 flex items-center justify-between text-xs">
            <span>Auto-Computed Result ({boardConfig.boardCode}):</span>
            <span className="font-mono font-semibold text-[#4F46E5] dark:text-indigo-400 tabular-nums">
              {((engMarks + mathMarks + sciMarks + sstMarks) / 4).toFixed(1)}% · Grade{' '}
              {computeGrade((engMarks + mathMarks + sciMarks + sstMarks) / 4)}
            </span>
          </div>
          <div className="flex justify-end gap-2 pt-3 border-t border-slate-200 dark:border-slate-800">
            <Button variant="outline" onClick={() => setMarksModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit">Save Marks</Button>
          </div>
        </form>
      </Modal>

      {/* Printable Report Card Modal */}
      <Modal
        open={Boolean(reportCard)}
        onClose={() => setReportCard(null)}
        title="Official Progress Report Card"
        description={`${boardConfig.reportCardFormat} · ${school.boardName}`}
        size="lg"
      >
        {reportCard && (
          <div className="space-y-5">
            <div className="border border-slate-300 dark:border-slate-700 rounded-md p-6 space-y-5 bg-white dark:bg-slate-950">
              <div className="text-center border-b border-slate-200 dark:border-slate-800 pb-4">
                <p className="font-display text-lg font-bold text-slate-900 dark:text-white">
                  {school.name}
                </p>
                <p className="text-xs text-slate-500">
                  {boardConfig.curriculumName} · Affiliation {school.affiliationNumber}
                </p>
                <p className="text-xs font-semibold text-[#4F46E5] dark:text-indigo-400 mt-1 uppercase tracking-wider">
                  {reportCard.examName} — {boardConfig.reportCardFormat}
                </p>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                <div>
                  <p className="text-slate-500">Student</p>
                  <p className="font-medium text-slate-900 dark:text-white">{reportCard.studentName}</p>
                </div>
                <div>
                  <p className="text-slate-500">Class / Section</p>
                  <p className="font-medium text-slate-900 dark:text-white">
                    {reportCard.className}-{reportCard.section}
                  </p>
                </div>
                <div>
                  <p className="text-slate-500">Percentage</p>
                  <p className="font-mono font-semibold text-slate-900 dark:text-white tabular-nums">
                    {reportCard.percentage}%
                  </p>
                </div>
                <div>
                  <p className="text-slate-500">Overall Grade</p>
                  <p className="font-mono font-semibold text-[#4F46E5] dark:text-indigo-400">
                    {reportCard.grade} ({reportCard.percentage >= boardConfig.passingCriteriaPercent ? 'PASS' : 'NEEDS REVIEW'})
                  </p>
                </div>
              </div>

              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-y border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 text-slate-500">
                    <th className="py-2.5 px-3">Subject</th>
                    <th className="py-2.5 px-3 text-right">Max Marks</th>
                    <th className="py-2.5 px-3 text-right">Obtained</th>
                    <th className="py-2.5 px-3 text-right">Grade</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {reportCard.subjectMarks.map((sm) => {
                    const pct = (sm.obtained / sm.max) * 100;
                    return (
                      <tr key={sm.subject}>
                        <td className="py-2 px-3 font-medium text-slate-900 dark:text-white">
                          {sm.subject}
                        </td>
                        <td className="py-2 px-3 text-right font-mono tabular-nums">{sm.max}</td>
                        <td className="py-2 px-3 text-right font-mono tabular-nums font-medium">
                          {sm.obtained}
                        </td>
                        <td className="py-2 px-3 text-right font-mono text-[#4F46E5] dark:text-indigo-400">
                          {computeGrade(pct)}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
                <tfoot>
                  <tr className="border-t border-slate-300 dark:border-slate-700 font-semibold">
                    <td className="py-2.5 px-3">Grand Total</td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums">
                      {reportCard.totalMax}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums">
                      {reportCard.totalObtained}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono text-[#4F46E5] dark:text-indigo-400">
                      {reportCard.grade}
                    </td>
                  </tr>
                </tfoot>
              </table>

              <div className="pt-4 flex items-center justify-between text-[11px] text-slate-500">
                <span>Status: {reportCard.approvalStatus}</span>
                <span>Principal: {school.principalName}</span>
              </div>
            </div>

            <div className="flex justify-end gap-2">
              <Button variant="outline" onClick={() => setReportCard(null)}>
                Close
              </Button>
              <Button onClick={() => window.print()}>
                <Printer className="w-3.5 h-3.5" />
                <span>Print Report Card</span>
              </Button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
