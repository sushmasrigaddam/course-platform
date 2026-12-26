'use client';

import { useEffect, useMemo, useState } from 'react';
import { Download, Users, BookOpen, ClipboardList, LayoutDashboard } from 'lucide-react';
import CustomTable from '../../../components/Table';
import { getAdminUsers } from '../../../lib/admin-users';
import { getAdminCourses, getAdminCategories } from '../../../lib/courses';
import { getAdminEnrollments, getStats } from '../../../lib/stats';
import type {
    AdminCourse,
    AdminEnrollment,
    AdminUser,
    CategorySummary,
    Stats,
} from '../../../types';

type ReportType = 'overview' | 'users' | 'courses' | 'enrollments';

function csvEscape(value: unknown) {
    const text = value == null ? '' : String(value);
    return `"${text.replace(/"/g, '""')}"`;
}

function downloadCsv(filename: string, headers: string[], rows: unknown[][]) {
    const content = [
        headers.map(csvEscape).join(','),
        ...rows.map((row) => row.map(csvEscape).join(',')),
    ].join('\r\n');
    const blob = new Blob(['\ufeff', content], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
}

function inDateRange(value: string, from: string, to: string) {
    if (!from && !to) return true;
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return true;
    if (from && date < new Date(`${from}T00:00:00`)) return false;
    if (to && date > new Date(`${to}T23:59:59.999`)) return false;
    return true;
}

export default function ReportsPage() {
    const [reportType, setReportType] = useState<ReportType>('overview');
    const [stats, setStats] = useState<Stats | null>(null);
    const [users, setUsers] = useState<AdminUser[]>([]);
    const [courses, setCourses] = useState<AdminCourse[]>([]);
    const [enrollments, setEnrollments] = useState<AdminEnrollment[]>([]);
    const [categories, setCategories] = useState<CategorySummary[]>([]);
    const [search, setSearch] = useState('');
    const [role, setRole] = useState('');
    const [courseStatus, setCourseStatus] = useState('');
    const [categoryId, setCategoryId] = useState('');
    const [completionStatus, setCompletionStatus] = useState('');
    const [fromDate, setFromDate] = useState('');
    const [toDate, setToDate] = useState('');
    const [isLoading, setIsLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);

    useEffect(() => {
        async function loadReports() {
            try {
                setIsLoading(true);
                setError(null);
                const token = localStorage.getItem('token');
                if (!token) throw new Error('An authentication token is required.');

                const [statsData, userData, categoryData, courseFirstPage] = await Promise.all([
                    getStats(token),
                    getAdminUsers(token),
                    getAdminCategories(token),
                    getAdminCourses(token, 1, 50),
                ]);

                const coursePages: AdminCourse[] = [...courseFirstPage.items];
                for (let page = 2; page <= courseFirstPage.totalPages; page += 1) {
                    const pageData = await getAdminCourses(token, page, 50);
                    coursePages.push(...pageData.items);
                }

                const firstEnrollments = await getAdminEnrollments(token, 1, 100);
                const enrollmentPages: AdminEnrollment[] = [...firstEnrollments.enrollments];
                for (let page = 2; page <= firstEnrollments.totalPages; page += 1) {
                    const pageData = await getAdminEnrollments(token, page, 100);
                    enrollmentPages.push(...pageData.enrollments);
                }

                setStats(statsData);
                setUsers(userData);
                setCategories(categoryData);
                setCourses(coursePages);
                setEnrollments(enrollmentPages);
            } catch (requestError) {
                setError(requestError instanceof Error ? requestError.message : 'Unable to load reports.');
            } finally {
                setIsLoading(false);
            }
        }
        void loadReports();
    }, []);

    const filteredUsers = useMemo(() => {
        const query = search.trim().toLowerCase();
        return users.filter((user) =>
            (!role || user.role === role) &&
            (!query || user.name.toLowerCase().includes(query) || user.email.toLowerCase().includes(query)) &&
            inDateRange(user.createdAt, fromDate, toDate)
        );
    }, [users, role, search, fromDate, toDate]);

    const filteredCourses = useMemo(() => {
        const query = search.trim().toLowerCase();
        return courses.filter((course) =>
            (!courseStatus || course.status === courseStatus) &&
            (!categoryId || course.categoryId === Number(categoryId)) &&
            (!query || course.title.toLowerCase().includes(query) || (course.category?.name ?? '').toLowerCase().includes(query)) &&
            inDateRange(course.createdAt, fromDate, toDate)
        );
    }, [courses, courseStatus, categoryId, search, fromDate, toDate]);

    const filteredEnrollments = useMemo(() => {
        const query = search.trim().toLowerCase();
        return enrollments.filter((enrollment) =>
            (!role || enrollment.user.role === role) &&
            (!completionStatus ||
                (completionStatus === 'completed' ? enrollment.completedAt !== null : enrollment.completedAt === null)) &&
            (!query ||
                enrollment.user.name.toLowerCase().includes(query) ||
                enrollment.user.email.toLowerCase().includes(query) ||
                enrollment.course.title.toLowerCase().includes(query)) &&
            inDateRange(enrollment.enrolledAt, fromDate, toDate)
        );
    }, [enrollments, role, completionStatus, search, fromDate, toDate]);

    function clearFilters() {
        setSearch('');
        setRole('');
        setCourseStatus('');
        setCategoryId('');
        setCompletionStatus('');
        setFromDate('');
        setToDate('');
    }

    function exportCsv() {
        const date = new Date().toISOString().slice(0, 10);
        if (reportType === 'users') {
            downloadCsv(
                `users-report-${date}.csv`,
                ['ID', 'Name', 'Email', 'Role', 'Created At'],
                filteredUsers.map((user) => [user.id, user.name, user.email, user.role, user.createdAt]),
            );
        } else if (reportType === 'courses') {
            downloadCsv(
                `courses-report-${date}.csv`,
                ['ID', 'Title', 'Category', 'Status', 'Level', 'Price', 'Instructor', 'Created At'],
                filteredCourses.map((course) => [
                    course.id,
                    course.title,
                    course.category?.name ?? '',
                    course.status,
                    course.level,
                    course.price,
                    course.instructor?.name ?? '',
                    course.createdAt,
                ]),
            );
        } else if (reportType === 'enrollments') {
            downloadCsv(
                `enrollments-report-${date}.csv`,
                ['ID', 'Student', 'Email', 'Role', 'Course', 'Enrolled At', 'Completed At', 'Status'],
                filteredEnrollments.map((enrollment) => [
                    enrollment.id,
                    enrollment.user.name,
                    enrollment.user.email,
                    enrollment.user.role,
                    enrollment.course.title,
                    enrollment.enrolledAt,
                    enrollment.completedAt ?? '',
                    enrollment.completedAt ? 'Completed' : 'In progress',
                ]),
            );
        } else if (stats) {
            downloadCsv(
                `overview-report-${date}.csv`,
                ['Metric', 'Value'],
                [
                    ['Courses', stats.courses],
                    ['Published Courses', stats.published],
                    ['Draft Courses', stats.drafts],
                    ['Students', stats.students],
                    ['Enrollments', stats.enrollments],
                    ...stats.usersByRole.map((item) => [`Users - ${item.role}`, item.count]),
                    ...stats.usersByCourse.map((item) => [`Enrollments - ${item.course}`, item.count]),
                ],
            );
        }
    }

    const reportTabs: Array<{ id: ReportType; label: string; icon: typeof Users }> = [
        { id: 'overview', label: 'Overview', icon: LayoutDashboard },
        { id: 'users', label: 'Users', icon: Users },
        { id: 'courses', label: 'Courses', icon: BookOpen },
        { id: 'enrollments', label: 'Enrollments', icon: ClipboardList },
    ];

    const userColumns = [
        { key: 'name', label: 'Name', width: '24%' },
        { key: 'email', label: 'Email', width: '30%' },
        { key: 'role', label: 'Role', width: '18%' },
        { key: 'createdAt', label: 'Created', width: '28%', render: (value: unknown) => new Date(String(value)).toLocaleDateString() },
    ];
    const courseColumns = [
        { key: 'title', label: 'Course', width: '34%' },
        { key: 'category', label: 'Category', width: '18%', render: (_value: unknown, course: AdminCourse) => course.category?.name ?? '-' },
        { key: 'status', label: 'Status', width: '16%', render: (_value: unknown, course: AdminCourse) => (
            <span className={`rounded-full px-2 py-1 text-[10px] font-bold ${course.status === 'PUBLISHED' ? 'bg-green-100 text-green-700' : 'bg-yellow-100 text-yellow-700'}`}>{course.status}</span>
        ) },
        { key: 'level', label: 'Level', width: '16%' },
        { key: 'createdAt', label: 'Created', width: '16%', render: (value: unknown) => new Date(String(value)).toLocaleDateString() },
    ];
    const enrollmentColumns = [
        { key: 'user', label: 'Student', width: '27%', render: (_value: unknown, enrollment: AdminEnrollment) => (
            <div><p className="font-medium">{enrollment.user.name}</p><p className="text-xs text-gray-500">{enrollment.user.email}</p></div>
        ) },
        { key: 'course', label: 'Course', width: '32%', render: (_value: unknown, enrollment: AdminEnrollment) => enrollment.course.title },
        { key: 'enrolledAt', label: 'Enrolled', width: '18%', render: (value: unknown) => new Date(String(value)).toLocaleDateString() },
        { key: 'completedAt', label: 'Status', width: '23%', render: (value: unknown) => value
            ? <span className="rounded-full bg-green-100 px-2 py-1 text-[10px] font-bold text-green-700">Completed</span>
            : <span className="rounded-full bg-yellow-100 px-2 py-1 text-[10px] font-bold text-yellow-700">In progress</span> },
    ];

    return (
        <section>
            <div className="flex items-center justify-between">
                <div>
                    <h1 className="text-[26px] font-bold leading-tight">Reports</h1>
                    <p className="mt-1 text-[12px] text-gray-500">Analyze platform data and export CSV reports</p>
                </div>
                <button type="button" onClick={exportCsv} disabled={isLoading || Boolean(error)} className="flex items-center gap-2 rounded-[5px] bg-[#4942F5] px-4 py-2.5 text-[12px] font-semibold text-white disabled:cursor-not-allowed disabled:opacity-50">
                    <Download className="h-4 w-4" /> Download CSV
                </button>
            </div>

            <div className="mt-5 flex gap-2 overflow-x-auto border-b border-gray-200">
                {reportTabs.map((tab) => {
                    const Icon = tab.icon;
                    return (
                        <button key={tab.id} type="button" onClick={() => setReportType(tab.id)} className={`flex items-center gap-2 border-b-2 px-4 py-3 text-sm font-semibold ${reportType === tab.id ? 'border-[#4942F5] text-[#4942F5]' : 'border-transparent text-gray-500'}`}>
                            <Icon className="h-4 w-4" /> {tab.label}
                        </button>
                    );
                })}
            </div>

            <div className="mt-4 rounded-[8px] bg-white p-4 shadow-[0_1px_4px_rgba(15,23,42,0.12)]">
                <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
                    {reportType !== 'overview' && (
                        <label className="block">
                            <span className="mb-1 block text-[11px] font-medium text-gray-600">Search</span>
                            <input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Name, email, title..." className="h-[38px] w-full rounded-[5px] border border-gray-300 px-3 text-[12px]" />
                        </label>
                    )}
                    {(reportType === 'users' || reportType === 'enrollments') && (
                        <label className="block">
                            <span className="mb-1 block text-[11px] font-medium text-gray-600">Role</span>
                            <select value={role} onChange={(event) => setRole(event.target.value)} className="h-[38px] w-full rounded-[5px] border border-gray-300 px-3 text-[12px]">
                                <option value="">All roles</option>
                                <option value="ADMIN">ADMIN</option>
                                <option value="INSTRUCTOR">INSTRUCTOR</option>
                                <option value="STUDENT">STUDENT</option>
                            </select>
                        </label>
                    )}
                    {reportType === 'courses' && (
                        <>
                            <label className="block">
                                <span className="mb-1 block text-[11px] font-medium text-gray-600">Course status</span>
                                <select value={courseStatus} onChange={(event) => setCourseStatus(event.target.value)} className="h-[38px] w-full rounded-[5px] border border-gray-300 px-3 text-[12px]">
                                    <option value="">All statuses</option>
                                    <option value="PUBLISHED">Published</option>
                                    <option value="DRAFT">Draft</option>
                                </select>
                            </label>
                            <label className="block">
                                <span className="mb-1 block text-[11px] font-medium text-gray-600">Category</span>
                                <select value={categoryId} onChange={(event) => setCategoryId(event.target.value)} className="h-[38px] w-full rounded-[5px] border border-gray-300 px-3 text-[12px]">
                                    <option value="">All categories</option>
                                    {categories.map((category) => <option key={category.id} value={category.id}>{category.name}</option>)}
                                </select>
                            </label>
                        </>
                    )}
                    {reportType === 'enrollments' && (
                        <label className="block">
                            <span className="mb-1 block text-[11px] font-medium text-gray-600">Completion</span>
                            <select value={completionStatus} onChange={(event) => setCompletionStatus(event.target.value)} className="h-[38px] w-full rounded-[5px] border border-gray-300 px-3 text-[12px]">
                                <option value="">All enrollments</option>
                                <option value="completed">Completed</option>
                                <option value="in-progress">In progress</option>
                            </select>
                        </label>
                    )}
                    {reportType !== 'overview' && (
                        <>
                            <label className="block">
                                <span className="mb-1 block text-[11px] font-medium text-gray-600">From date</span>
                                <input type="date" value={fromDate} onChange={(event) => setFromDate(event.target.value)} className="h-[38px] w-full rounded-[5px] border border-gray-300 px-3 text-[12px]" />
                            </label>
                            <label className="block">
                                <span className="mb-1 block text-[11px] font-medium text-gray-600">To date</span>
                                <input type="date" value={toDate} onChange={(event) => setToDate(event.target.value)} className="h-[38px] w-full rounded-[5px] border border-gray-300 px-3 text-[12px]" />
                            </label>
                        </>
                    )}
                </div>
                {reportType !== 'overview' && (
                    <button type="button" onClick={clearFilters} className="mt-3 text-[12px] font-semibold text-[#4942F5]">Clear filters</button>
                )}
            </div>

            {error && <p className="mt-4 rounded bg-red-50 p-3 text-sm text-red-600" role="alert">{error}</p>}
            {isLoading ? (
                <p className="py-10 text-center text-sm text-gray-500">Loading report data...</p>
            ) : (
                <div className="mt-4">
                    {reportType === 'overview' && stats && (
                        <>
                            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
                                {[
                                    ['Courses', stats.courses],
                                    ['Published', stats.published],
                                    ['Drafts', stats.drafts],
                                    ['Users', users.length],
                                    ['Enrollments', stats.enrollments],
                                ].map(([label, value]) => (
                                    <div key={String(label)} className="rounded-[8px] bg-white p-5 shadow-[0_1px_4px_rgba(15,23,42,0.12)]">
                                        <p className="text-sm text-gray-500">{label}</p>
                                        <p className="mt-2 text-3xl font-bold">{value}</p>
                                    </div>
                                ))}
                            </div>
                            <div className="mt-4 grid gap-4 lg:grid-cols-2">
                                <div className="rounded-[8px] bg-white p-4 shadow-[0_1px_4px_rgba(15,23,42,0.12)]">
                                    <h2 className="text-sm font-bold">Users by role</h2>
                                    <div className="mt-3 space-y-2">{stats.usersByRole.map((item) => <div key={item.role} className="flex items-center justify-between border-b border-gray-100 py-2 text-sm"><span>{item.role}</span><strong>{item.count}</strong></div>)}</div>
                                </div>
                                <div className="rounded-[8px] bg-white p-4 shadow-[0_1px_4px_rgba(15,23,42,0.12)]">
                                    <h2 className="text-sm font-bold">Enrollments by course</h2>
                                    <div className="mt-3 space-y-2">{stats.usersByCourse.map((item) => <div key={item.course} className="flex items-center justify-between border-b border-gray-100 py-2 text-sm"><span>{item.course}</span><strong>{item.count}</strong></div>)}</div>
                                </div>
                            </div>
                        </>
                    )}
                    {reportType === 'users' && (
                        <div className="rounded-[8px] bg-white p-4 shadow-[0_1px_4px_rgba(15,23,42,0.12)]">
                            <div className="mb-3 flex items-center justify-between"><h2 className="text-sm font-bold">User report</h2><span className="text-xs text-gray-500">{filteredUsers.length} records</span></div>
                            <CustomTable columns={userColumns} data={filteredUsers.slice(0, 50)} padding="px-2 py-3" headerPadding="pb-2" emptyMessage="No users match the filters" />
                        </div>
                    )}
                    {reportType === 'courses' && (
                        <div className="rounded-[8px] bg-white p-4 shadow-[0_1px_4px_rgba(15,23,42,0.12)]">
                            <div className="mb-3 flex items-center justify-between"><h2 className="text-sm font-bold">Course report</h2><span className="text-xs text-gray-500">{filteredCourses.length} records</span></div>
                            <CustomTable columns={courseColumns} data={filteredCourses.slice(0, 50)} padding="px-2 py-3" headerPadding="pb-2" emptyMessage="No courses match the filters" />
                        </div>
                    )}
                    {reportType === 'enrollments' && (
                        <div className="rounded-[8px] bg-white p-4 shadow-[0_1px_4px_rgba(15,23,42,0.12)]">
                            <div className="mb-3 flex items-center justify-between"><h2 className="text-sm font-bold">Enrollment report</h2><span className="text-xs text-gray-500">{filteredEnrollments.length} records</span></div>
                            <CustomTable columns={enrollmentColumns} data={filteredEnrollments.slice(0, 50)} padding="px-2 py-3" headerPadding="pb-2" emptyMessage="No enrollments match the filters" />
                        </div>
                    )}
                </div>
            )}
        </section>
    );
}