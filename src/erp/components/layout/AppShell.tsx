import React, { useEffect, useMemo, useState } from 'react';
import {
  Award,
  BarChart3,
  Bell,
  BookOpen,
  Briefcase,
  Building2,
  Bus,
  Calendar,
  CalendarCheck,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  ClipboardCheck,
  CreditCard,
  FileCheck,
  FileSpreadsheet,
  FileText,
  Globe,
  GraduationCap,
  HelpCircle,
  IndianRupee,
  Layers,
  LayoutDashboard,
  LifeBuoy,
  LogOut,
  MapPin,
  Megaphone,
  Menu,
  MessageSquareWarning,
  Moon,
  Package,
  Receipt,
  Search,
  Settings,
  ShieldAlert,
  ShieldCheck,
  Sliders,
  Sun,
  UserCheck,
  UserPlus,
  Users,
  Wallet,
  X,
} from 'lucide-react';
import { toast } from 'sonner';
import type { ErpRoute, UserRole } from '../../types';
import { useErpShallow } from '../../hooks/useErpSelectors';
import { canAccessRoute, hasPermission, isValidRoute } from '../../config/permissions';
import { Button, Modal } from '../ui';
import { cn } from '../../lib/utils';

interface NavGroup {
  label: string;
  items: { id: ErpRoute; label: string; icon: React.ComponentType<{ className?: string }> }[];
}

export const ROLE_NAV_GROUPS: Record<UserRole, NavGroup[]> = {
  SUPER_ADMIN: [
    {
      label: 'Platform Overview',
      items: [
        { id: 'sa-dashboard', label: 'Global Dashboard', icon: LayoutDashboard },
        { id: 'sa-revenue', label: 'Revenue Analytics', icon: BarChart3 },
      ],
    },
    {
      label: 'Schools & Subscriptions',
      items: [
        { id: 'sa-schools', label: 'Registered Schools', icon: Building2 },
        { id: 'sa-approvals', label: 'School Approvals', icon: CheckCircle2 },
        { id: 'sa-plans', label: 'Subscription Plans', icon: Layers },
        { id: 'sa-subscriptions', label: 'Subscriptions', icon: CreditCard },
      ],
    },
    {
      label: 'India Configuration',
      items: [
        { id: 'sa-boards', label: 'Education Boards', icon: GraduationCap },
        { id: 'sa-states', label: 'Indian States', icon: MapPin },
        { id: 'sa-languages', label: 'Languages', icon: Globe },
        { id: 'sa-modules', label: 'Modules & Access', icon: Sliders },
      ],
    },
    {
      label: 'Operations & Audit',
      items: [
        { id: 'sa-tickets', label: 'Support Tickets', icon: LifeBuoy },
        { id: 'sa-audit', label: 'Audit Logs', icon: ShieldCheck },
        { id: 'sa-settings', label: 'Global Settings', icon: Settings },
      ],
    },
  ],
  SCHOOL_ADMIN: [
    {
      label: 'Overview',
      items: [
        { id: 'admin-dashboard', label: 'Admin Dashboard', icon: LayoutDashboard },
        { id: 'school-profile', label: 'School Profile', icon: Building2 },
      ],
    },
    {
      label: 'Students & Staff',
      items: [
        { id: 'admissions', label: 'Admissions', icon: UserPlus },
        { id: 'students', label: 'Student Directory', icon: GraduationCap },
        { id: 'teachers', label: 'Teachers', icon: Users },
        { id: 'staff', label: 'Staff & HR', icon: Briefcase },
      ],
    },
    {
      label: 'Academics & Boards',
      items: [
        { id: 'academics', label: 'Classes & Curriculum', icon: Layers },
        { id: 'board-engine', label: 'Board Config Engine', icon: Sliders },
        { id: 'attendance', label: 'Attendance', icon: CalendarCheck },
        { id: 'timetable', label: 'Timetable', icon: Calendar },
        { id: 'examinations', label: 'Examinations', icon: ClipboardCheck },
        { id: 'results', label: 'Results & Cards', icon: Award },
      ],
    },
    {
      label: 'Campus & Finance',
      items: [
        { id: 'fees', label: 'Fee Management', icon: IndianRupee },
        { id: 'transport', label: 'Transport', icon: Bus },
        { id: 'library', label: 'Library', icon: BookOpen },
        { id: 'inventory', label: 'Inventory', icon: Package },
        { id: 'communication', label: 'Communication', icon: Megaphone },
        { id: 'certificates', label: 'Certificates', icon: FileCheck },
      ],
    },
    {
      label: 'Analytics & Config',
      items: [
        { id: 'reports', label: 'School Reports', icon: FileSpreadsheet },
        { id: 'settings', label: 'Settings', icon: Settings },
      ],
    },
  ],
  PRINCIPAL: [
    {
      label: 'Executive Overview',
      items: [
        { id: 'principal-dashboard', label: 'Principal Dashboard', icon: LayoutDashboard },
        { id: 'principal-academics', label: 'Academic Overview', icon: GraduationCap },
        { id: 'principal-attendance', label: 'Attendance Overview', icon: CalendarCheck },
      ],
    },
    {
      label: 'Performance & Approvals',
      items: [
        { id: 'principal-exams', label: 'Exam Performance', icon: ClipboardCheck },
        { id: 'principal-teachers', label: 'Teacher Performance', icon: UserCheck },
        { id: 'principal-leaves', label: 'Leave Approvals', icon: CheckCircle2 },
        { id: 'principal-results', label: 'Result Approvals', icon: Award },
        { id: 'principal-progress', label: 'Student Progress', icon: BarChart3 },
      ],
    },
    {
      label: 'Campus Governance',
      items: [
        { id: 'timetable', label: 'Timetable Overview', icon: Calendar },
        { id: 'board-engine', label: 'Board Config Rules', icon: Sliders },
        { id: 'principal-complaints', label: 'Parent Complaints', icon: MessageSquareWarning },
        { id: 'communication', label: 'Announcements', icon: Megaphone },
        { id: 'principal-reports', label: 'School Reports', icon: FileSpreadsheet },
      ],
    },
  ],
  ACCOUNTANT: [
    {
      label: 'Finance Overview',
      items: [
        { id: 'accountant-dashboard', label: 'Accountant Dashboard', icon: LayoutDashboard },
        { id: 'acc-overview', label: 'Fee Overview', icon: IndianRupee },
      ],
    },
    {
      label: 'Fee Operations',
      items: [
        { id: 'acc-structures', label: 'Fee Structures', icon: Layers },
        { id: 'acc-collection', label: 'Fee Collection', icon: Wallet },
        { id: 'acc-payments', label: 'Payment History', icon: CreditCard },
        { id: 'acc-pending', label: 'Pending & Overdue', icon: ShieldAlert },
        { id: 'acc-receipts', label: 'Receipt Management', icon: Receipt },
      ],
    },
    {
      label: 'Concessions & Ledger',
      items: [
        { id: 'acc-discounts', label: 'Discounts', icon: Sliders },
        { id: 'acc-scholarships', label: 'Scholarships', icon: Award },
        { id: 'acc-expenses', label: 'Expenses', icon: FileText },
        { id: 'acc-refunds', label: 'Refunds', icon: CreditCard },
        { id: 'acc-reports', label: 'Financial Reports', icon: FileSpreadsheet },
      ],
    },
  ],
};

export function AppShell({ children }: { children: React.ReactNode }) {
  const {
    user,
    activeRoute,
    activeSchoolId,
    activeBranchId,
    academicSession,
    language,
    theme,
    sidebarCollapsed,
    schools,
    languages,
    students,
    staff,
    notifications,
    setRoute,
    setActiveSchool,
    setActiveBranch,
    setAcademicSession,
    setLanguage,
    toggleTheme,
    toggleSidebar,
    markAllNotificationsRead,
    loginAsRole,
    logout,
  } = useErpShallow((s) => ({
    user: s.user,
    activeRoute: s.activeRoute,
    activeSchoolId: s.activeSchoolId,
    activeBranchId: s.activeBranchId,
    academicSession: s.academicSession,
    language: s.language,
    theme: s.theme,
    sidebarCollapsed: s.sidebarCollapsed,
    schools: s.schools,
    languages: s.languages,
    students: s.students,
    staff: s.staff,
    notifications: s.notifications,
    setRoute: s.setRoute,
    setActiveSchool: s.setActiveSchool,
    setActiveBranch: s.setActiveBranch,
    setAcademicSession: s.setAcademicSession,
    setLanguage: s.setLanguage,
    toggleTheme: s.toggleTheme,
    toggleSidebar: s.toggleSidebar,
    markAllNotificationsRead: s.markAllNotificationsRead,
    loginAsRole: s.loginAsRole,
    logout: s.logout,
  }));

  const [mobileOpen, setMobileOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [notifOpen, setNotifOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [helpOpen, setHelpOpen] = useState(false);

  // Global Cmd/Ctrl + K command search shortcut
  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        setSearchOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  const navGroups = useMemo(() => {
    if (!user) return [];
    return ROLE_NAV_GROUPS[user.role]
      .map((group) => ({
        ...group,
        items: group.items.filter((item) => canAccessRoute(user, item.id)),
      }))
      .filter((group) => group.items.length > 0);
  }, [user]);

  const currentSchool = useMemo(() => {
    if (!user) return schools[0];
    return (
      schools.find((s) => s.id === (user.role === 'SUPER_ADMIN' ? activeSchoolId : user.schoolId)) ||
      schools[0]
    );
  }, [schools, user, activeSchoolId]);

  const allRoleNavItems = useMemo(
    () => navGroups.flatMap((g) => g.items.map((item) => ({ ...item, group: g.label }))),
    [navGroups]
  );

  const searchResults = useMemo(() => {
    if (!user) return { pages: [], students: [], staff: [], schools: [] };
    const q = searchQuery.trim().toLowerCase();
    if (!q) return { pages: allRoleNavItems.slice(0, 6), students: [], staff: [], schools: [] };
    return {
      pages: allRoleNavItems.filter((i) => i.label.toLowerCase().includes(q)).slice(0, 5),
      students:
        user.role === 'SUPER_ADMIN'
          ? []
          : students
              .filter(
                (s) =>
                  s.schoolId === currentSchool.id &&
                  (s.fullName.toLowerCase().includes(q) || s.admissionNo.toLowerCase().includes(q))
              )
              .slice(0, 4),
      staff:
        user.role === 'SUPER_ADMIN'
          ? []
          : staff
              .filter(
                (m) =>
                  m.schoolId === currentSchool.id &&
                  (m.fullName.toLowerCase().includes(q) || m.designation.toLowerCase().includes(q))
              )
              .slice(0, 4),
      schools:
        user.role === 'SUPER_ADMIN'
          ? schools
              .filter(
                (sch) =>
                  sch.name.toLowerCase().includes(q) ||
                  sch.city.toLowerCase().includes(q) ||
                  sch.boardName.toLowerCase().includes(q)
              )
              .slice(0, 4)
          : [],
    };
  }, [searchQuery, allRoleNavItems, students, staff, schools, user, currentSchool.id]);

  // Early return strictly AFTER all React hooks to honor Rules of Hooks
  if (!user) return null;

  const currentNavItem = allRoleNavItems.find((i) => i.id === activeRoute);
  const routeExists = isValidRoute(activeRoute);
  const isRouteAuthorized = routeExists && canAccessRoute(user, activeRoute);
  const unreadCount = notifications.filter((n) => !n.read).length;

  const handleNav = (id: ErpRoute) => {
    setRoute(id);
    setMobileOpen(false);
  };

  return (
    <div className="min-h-screen flex bg-[#F8FAFC] dark:bg-slate-950 text-[#0F172A] dark:text-slate-100">
      {/* Mobile Overlay */}
      {mobileOpen && (
        <div
          className="fixed inset-0 z-40 bg-slate-950/45 lg:hidden"
          onClick={() => setMobileOpen(false)}
        />
      )}

      {/* Collapsible Role-Based Sidebar */}
      <aside
        className={cn(
          'fixed inset-y-0 left-0 z-50 overflow-hidden bg-white dark:bg-slate-900 border-r border-slate-200 dark:border-slate-800 flex flex-col justify-between transition-all duration-150 lg:sticky lg:inset-y-auto lg:top-0 lg:bottom-auto lg:h-screen',
          sidebarCollapsed ? 'lg:w-[72px]' : 'w-64',
          mobileOpen ? 'translate-x-0 w-64' : '-translate-x-full lg:translate-x-0'
        )}
      >
        <div className="flex flex-col flex-1 min-h-0">
          {/* School / Platform Brand Header */}
          <div className="h-16 px-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2 shrink-0">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-8 h-8 rounded-md bg-[#4F46E5] text-white font-display font-bold text-xs flex items-center justify-center shrink-0">
                {user.role === 'SUPER_ADMIN' ? 'BE' : currentSchool.code.slice(0, 2)}
              </div>
              {!sidebarCollapsed && (
                <div className="min-w-0">
                  <p className="font-display text-sm font-bold text-slate-900 dark:text-white truncate">
                    {user.role === 'SUPER_ADMIN' ? 'BharatEd ERP' : currentSchool.name}
                  </p>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                    {user.role === 'SUPER_ADMIN'
                      ? 'Super Admin SaaS'
                      : `${currentSchool.boardName} · ${currentSchool.city}`}
                  </p>
                </div>
              )}
            </div>
            <button
              type="button"
              onClick={toggleSidebar}
              aria-label={sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
              className="hidden lg:inline-flex p-1.5 rounded text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer shrink-0"
            >
              {sidebarCollapsed ? (
                <ChevronRight className="w-4 h-4" />
              ) : (
                <ChevronLeft className="w-4 h-4" />
              )}
            </button>
            <button
              type="button"
              onClick={() => setMobileOpen(false)}
              aria-label="Close sidebar"
              className="lg:hidden p-1 text-slate-400 hover:text-slate-700"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Academic Session Selector in Sidebar */}
          {!sidebarCollapsed && (
            <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-800 shrink-0">
              <label
                htmlFor="sidebar-session"
                className="block text-[11px] font-medium text-slate-500 dark:text-slate-400 mb-1"
              >
                Academic Session
              </label>
              <select
                id="sidebar-session"
                value={academicSession}
                onChange={(e) => {
                  setAcademicSession(e.target.value);
                  toast.info(`Switched academic session to AY ${e.target.value}`);
                }}
                className="w-full h-8 rounded-md border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-2.5 text-xs font-medium text-slate-800 dark:text-slate-200 focus:border-[#4F46E5] focus:outline-none"
              >
                {['2024-25', '2025-26', '2026-27'].map((sess) => (
                  <option key={sess} value={sess}>
                    AY {sess}
                  </option>
                ))}
              </select>
            </div>
          )}

          {/* Role-Specific Navigation Menus */}
          <nav
            className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-3 space-y-5"
            aria-label="Role navigation sidebar"
          >
            {navGroups.map((group) => (
              <div key={group.label}>
                {!sidebarCollapsed && (
                  <p className="px-2.5 mb-1.5 text-[11px] font-medium text-slate-400 dark:text-slate-500">
                    {group.label}
                  </p>
                )}
                <div className="space-y-0.5">
                  {group.items.map((item) => {
                    const Icon = item.icon;
                    const active = activeRoute === item.id;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => handleNav(item.id)}
                        title={sidebarCollapsed ? item.label : undefined}
                        className={cn(
                          'w-full h-9 rounded-md flex items-center gap-2.5 text-xs font-medium transition-colors whitespace-nowrap cursor-pointer',
                          sidebarCollapsed ? 'justify-center px-0' : 'px-2.5',
                          active
                            ? 'bg-[#4F46E5]/10 text-[#4F46E5] dark:bg-indigo-500/15 dark:text-indigo-300'
                            : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-white'
                        )}
                      >
                        <Icon className="w-4 h-4 shrink-0" />
                        {!sidebarCollapsed && <span className="truncate">{item.label}</span>}
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}
          </nav>
        </div>

        {/* Sidebar Footer: Profile, Settings, Logout */}
        <div className="p-3 border-t border-slate-200 dark:border-slate-800 shrink-0">
          {!sidebarCollapsed ? (
            <div className="space-y-2">
              <div className="flex items-center gap-2.5 px-1">
                <div className="w-8 h-8 rounded-full bg-slate-900 dark:bg-indigo-600 text-white text-xs font-semibold flex items-center justify-center shrink-0">
                  {user.name
                    .split(' ')
                    .map((n) => n[0])
                    .join('')
                    .slice(0, 2)}
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-semibold text-slate-900 dark:text-white truncate">
                    {user.name}
                  </p>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                    {user.designation}
                  </p>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-1.5">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() =>
                    handleNav(user.role === 'SUPER_ADMIN' ? 'sa-settings' : 'settings')
                  }
                  disabled={!hasPermission(user, 'settings.manage')}
                  title={
                    !hasPermission(user, 'settings.manage')
                      ? 'Settings managed by Admin'
                      : 'Open Settings'
                  }
                >
                  <Settings className="w-3.5 h-3.5" />
                  <span>Settings</span>
                </Button>
                <Button variant="outline" size="sm" onClick={logout}>
                  <LogOut className="w-3.5 h-3.5" />
                  <span>Logout</span>
                </Button>
              </div>
            </div>
          ) : (
            <div className="flex flex-col items-center gap-1.5">
              <Button variant="ghost" size="icon" onClick={logout} title="Logout">
                <LogOut className="w-4 h-4" />
              </Button>
            </div>
          )}
        </div>
      </aside>

      {/* Main Column */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Top Navigation Bar */}
        <header className="h-16 bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 px-4 sm:px-6 flex items-center justify-between gap-4 shrink-0 sticky top-0 z-30">
          {/* Left: Mobile Trigger + Breadcrumb */}
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              aria-label="Open menu"
              className="lg:hidden p-1.5 rounded text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              <Menu className="w-5 h-5" />
            </button>
            <nav aria-label="Breadcrumb" className="flex items-center gap-1.5 text-xs sm:text-sm min-w-0">
              <button
                type="button"
                onClick={() => handleNav(navGroups[0].items[0].id)}
                className="text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hidden md:inline whitespace-nowrap cursor-pointer"
              >
                {user.role.replace('_', ' ')}
              </button>
              <span className="text-slate-300 dark:text-slate-700 hidden md:inline">/</span>
              <span className="text-slate-400 hidden sm:inline whitespace-nowrap">
                {currentNavItem?.group || 'Portal'}
              </span>
              <span className="text-slate-300 dark:text-slate-700 hidden sm:inline">/</span>
              <h1 className="font-display font-semibold text-slate-900 dark:text-white truncate">
                {currentNavItem?.label || (!routeExists ? 'Page Not Found' : 'Unauthorized Access')}
              </h1>
            </nav>
          </div>

          {/* Right Controls: Global Search, School/Branch, Session, Lang, Theme, Notifications, Help, Profile */}
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setSearchOpen(true)}
              className="h-9 px-3 rounded-md border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white inline-flex items-center gap-2 cursor-pointer whitespace-nowrap"
            >
              <Search className="w-3.5 h-3.5" />
              <span className="hidden md:inline">Global Search…</span>
            </button>

            {/* School / Branch Selector */}
            {user.role === 'SUPER_ADMIN' ? (
              <select
                value={activeSchoolId}
                onChange={(e) => {
                  setActiveSchool(e.target.value);
                  toast.info('Focused school context updated.');
                }}
                aria-label="Select school context"
                className="hidden xl:block h-9 max-w-[185px] rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-2.5 text-xs font-medium text-slate-700 dark:text-slate-200"
              >
                {schools.map((sch) => (
                  <option key={sch.id} value={sch.id}>
                    {sch.name}
                  </option>
                ))}
              </select>
            ) : (
              currentSchool.branches.length > 0 && (
                <select
                  value={activeBranchId}
                  onChange={(e) => setActiveBranch(e.target.value)}
                  aria-label="Select school branch"
                  className="h-9 max-w-[140px] sm:max-w-[180px] rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-2.5 text-xs font-medium text-slate-700 dark:text-slate-200"
                >
                  {currentSchool.branches.map((br) => (
                    <option key={br.id} value={br.id}>
                      {br.name}
                    </option>
                  ))}
                </select>
              )
            )}

            {/* Language Selector */}
            <select
              value={language}
              onChange={(e) => {
                setLanguage(e.target.value);
                const langObj = languages.find((l) => l.code === e.target.value);
                toast.info(`Interface language set to ${langObj?.name || e.target.value} (Demo).`);
              }}
              aria-label="Select language"
              className="hidden md:block h-9 rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-2 text-xs font-medium text-slate-700 dark:text-slate-200"
            >
              {languages
                .filter((l) => l.enabled)
                .map((l) => (
                  <option key={l.code} value={l.code}>
                    {l.name}
                  </option>
                ))}
            </select>

            {/* Theme Toggle */}
            <Button
              variant="outline"
              size="icon"
              onClick={toggleTheme}
              aria-label="Toggle dark mode"
              title="Toggle Light / Dark Theme"
            >
              {theme === 'light' ? <Moon className="w-4 h-4" /> : <Sun className="w-4 h-4" />}
            </Button>

            {/* Notification Center */}
            <div className="relative">
              <Button
                variant="outline"
                size="icon"
                onClick={() => {
                  setNotifOpen((v) => !v);
                  setProfileOpen(false);
                }}
                aria-label="Notifications"
              >
                <Bell className="w-4 h-4" />
                {unreadCount > 0 && (
                  <span className="sr-only">{unreadCount} unread notifications</span>
                )}
              </Button>
              {unreadCount > 0 && (
                <span className="pointer-events-none absolute -top-1 -right-1 h-4 min-w-4 px-1 rounded-full bg-[#4F46E5] text-white text-[10px] font-mono flex items-center justify-center">
                  {unreadCount}
                </span>
              )}

              {notifOpen && (
                <div className="absolute right-0 mt-2 w-80 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg shadow-lg z-50 overflow-hidden">
                  <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
                    <span className="text-xs font-semibold text-slate-900 dark:text-white">
                      Notification Center
                    </span>
                    <button
                      type="button"
                      onClick={markAllNotificationsRead}
                      className="text-[11px] font-medium text-[#4F46E5] hover:underline cursor-pointer"
                    >
                      Mark all read
                    </button>
                  </div>
                  <div className="divide-y divide-slate-100 dark:divide-slate-800 max-h-72 overflow-y-auto">
                    {notifications.map((n) => (
                      <div key={n.id} className="px-4 py-3 text-xs">
                        <p
                          className={cn(
                            'text-slate-800 dark:text-slate-200 leading-relaxed',
                            !n.read && 'font-semibold'
                          )}
                        >
                          {n.title}
                        </p>
                        <p className="text-[11px] text-slate-400 mt-1">{n.time}</p>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* Help & Support */}
            <Button
              variant="outline"
              size="icon"
              onClick={() => setHelpOpen(true)}
              aria-label="Help and Support"
              title="Help & Support"
            >
              <HelpCircle className="w-4 h-4" />
            </Button>

            {/* User Profile & Role Switcher Dropdown */}
            <div className="relative">
              <button
                type="button"
                onClick={() => {
                  setProfileOpen((v) => !v);
                  setNotifOpen(false);
                }}
                className="h-9 px-2.5 rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 inline-flex items-center gap-2 text-xs font-medium text-slate-800 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer whitespace-nowrap"
              >
                <span className="w-6 h-6 rounded-full bg-[#4F46E5] text-white text-[10px] font-semibold flex items-center justify-center">
                  {user.name
                    .split(' ')
                    .map((n) => n[0])
                    .join('')
                    .slice(0, 2)}
                </span>
                <span className="hidden sm:inline">{user.role.replace('_', ' ')}</span>
              </button>

              {profileOpen && (
                <div className="absolute right-0 mt-2 w-64 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg shadow-lg z-50 overflow-hidden">
                  <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-800">
                    <p className="text-xs font-semibold text-slate-900 dark:text-white">
                      {user.name}
                    </p>
                    <p className="text-[11px] text-slate-500 font-mono truncate">{user.email}</p>
                  </div>
                  <div className="p-2 border-b border-slate-200 dark:border-slate-800">
                    <p className="px-2 py-1 text-[11px] font-medium text-slate-400">
                      Quick Switch Role (Demo)
                    </p>
                    {(['SUPER_ADMIN', 'SCHOOL_ADMIN', 'PRINCIPAL', 'ACCOUNTANT'] as UserRole[]).map(
                      (r) => (
                        <button
                          key={r}
                          type="button"
                          onClick={() => {
                            loginAsRole(r, activeSchoolId);
                            setProfileOpen(false);
                            toast.success(`Switched workspace to ${r.replace('_', ' ')}`);
                          }}
                          className={cn(
                            'w-full text-left px-2.5 py-1.5 rounded text-xs transition-colors cursor-pointer',
                            user.role === r
                              ? 'bg-[#4F46E5]/10 text-[#4F46E5] font-semibold'
                              : 'text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                          )}
                        >
                          {r.replace('_', ' ')}
                        </button>
                      )
                    )}
                  </div>
                  <div className="p-2">
                    <button
                      type="button"
                      onClick={logout}
                      className="w-full text-left px-2.5 py-1.5 rounded text-xs font-medium text-[#DC2626] hover:bg-red-50 dark:hover:bg-red-950/30 cursor-pointer flex items-center gap-2"
                    >
                      <LogOut className="w-3.5 h-3.5" />
                      <span>Sign Out</span>
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </header>

        {/* Main Viewport */}
        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-[1480px] w-full mx-auto">
          {!routeExists ? (
            <div className="max-w-lg mx-auto mt-12 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-8 text-center space-y-4">
              <p className="font-mono text-2xl font-bold text-[#4F46E5]">404</p>
              <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-white">
                ERP Module Not Found
              </h2>
              <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                The requested workspace route (<span className="font-mono">{activeRoute}</span>) does not exist.
              </p>
              <Button onClick={() => setRoute(navGroups[0].items[0].id)}>
                Return to Dashboard
              </Button>
            </div>
          ) : isRouteAuthorized ? (
            children
          ) : (
            <div className="max-w-lg mx-auto mt-12 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-8 text-center space-y-4">
              <ShieldAlert className="w-10 h-10 text-[#DC2626] mx-auto" />
              <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-white">
                403 Unauthorized — Role Permission Required
              </h2>
              <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                Your current role (<span className="font-semibold">{user.role.replace('_', ' ')}</span>)
                does not have authorization to view <span className="font-mono">{activeRoute}</span>.
                Note: Frontend route guards provide UI-level demo simulation; production enforcement runs server-side.
              </p>
              <Button onClick={() => setRoute(navGroups[0].items[0].id)}>
                Return to Authorized Dashboard
              </Button>
            </div>
          )}
        </main>
      </div>

      {/* Global Search Modal */}
      <Modal
        open={searchOpen}
        onClose={() => setSearchOpen(false)}
        title="Global ERP Search"
        description="Jump to any module, student profile, teacher, or registered school."
        size="md"
      >
        <div className="space-y-4">
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              autoFocus
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Type a module, student name, admission no., or school…"
              className="w-full h-10 pl-9 pr-3 rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm focus:border-[#4F46E5] focus:outline-none"
            />
          </div>

          {searchResults.pages.length > 0 && (
            <div>
              <p className="text-[11px] font-medium text-slate-400 mb-1.5">Modules &amp; Screens</p>
              <div className="divide-y divide-slate-100 dark:divide-slate-800 border border-slate-200 dark:border-slate-800 rounded-md">
                {searchResults.pages.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => {
                      handleNav(p.id);
                      setSearchOpen(false);
                      setSearchQuery('');
                    }}
                    className="w-full px-3 py-2 text-left text-xs hover:bg-slate-50 dark:hover:bg-slate-800 flex items-center justify-between cursor-pointer"
                  >
                    <span className="font-medium text-slate-900 dark:text-white">{p.label}</span>
                    <span className="text-slate-400">{p.group}</span>
                  </button>
                ))}
              </div>
            </div>
          )}

          {searchResults.students.length > 0 && (
            <div>
              <p className="text-[11px] font-medium text-slate-400 mb-1.5">Students</p>
              <div className="divide-y divide-slate-100 dark:divide-slate-800 border border-slate-200 dark:border-slate-800 rounded-md">
                {searchResults.students.map((st) => (
                  <button
                    key={st.id}
                    type="button"
                    onClick={() => {
                      handleNav(user.role === 'PRINCIPAL' ? 'principal-progress' : 'students');
                      setSearchOpen(false);
                    }}
                    className="w-full px-3 py-2 text-left text-xs hover:bg-slate-50 dark:hover:bg-slate-800 flex items-center justify-between cursor-pointer"
                  >
                    <span className="font-medium text-slate-900 dark:text-white">
                      {st.fullName}
                    </span>
                    <span className="font-mono text-slate-500">
                      {st.admissionNo} · {st.className}-{st.section}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}

          {searchResults.schools.length > 0 && (
            <div>
              <p className="text-[11px] font-medium text-slate-400 mb-1.5">Registered Schools</p>
              <div className="divide-y divide-slate-100 dark:divide-slate-800 border border-slate-200 dark:border-slate-800 rounded-md">
                {searchResults.schools.map((sch) => (
                  <button
                    key={sch.id}
                    type="button"
                    onClick={() => {
                      setActiveSchool(sch.id);
                      handleNav('sa-schools');
                      setSearchOpen(false);
                    }}
                    className="w-full px-3 py-2 text-left text-xs hover:bg-slate-50 dark:hover:bg-slate-800 flex items-center justify-between cursor-pointer"
                  >
                    <span className="font-medium text-slate-900 dark:text-white">{sch.name}</span>
                    <span className="text-slate-500">
                      {sch.boardName} · {sch.city}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      </Modal>

      {/* Help & Support Modal */}
      <Modal
        open={helpOpen}
        onClose={() => setHelpOpen(false)}
        title="Help & Institutional Support"
        description="India-Wide School ERP Frontend Architecture Guide"
        size="md"
      >
        <div className="space-y-4 text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
          <p>
            Use the <span className="font-semibold text-slate-900 dark:text-white">Role Switcher</span>{' '}
            in the top-right profile menu to test Super Admin, School Admin, Principal, and
            Accountant workspaces instantly.
          </p>
          <div className="border border-slate-200 dark:border-slate-800 rounded-md p-3.5 space-y-2">
            <p className="font-semibold text-slate-900 dark:text-white">Demo Mode Integrations</p>
            <p>
              Payment gateways (UPI / Razorpay), SMS / WhatsApp bulk dispatch, and live school bus
              GPS trackers operate in transparent Demo Mode with local state updates so you can test
              every workflow without external keys.
            </p>
          </div>
          <div className="flex justify-end">
            <Button onClick={() => setHelpOpen(false)}>Close</Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
