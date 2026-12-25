'use client';

import { Suspense, useEffect, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { Edit, Eye, Plus, Trash } from 'lucide-react';
import CustomTable from '../../../components/Table';
import Pagination from '../../../components/Pagination';
import { ConfirmModal, FormModal } from '../../../components/Modal';
import { getAdminEnrollments } from '../../../lib/stats';
import { getAdminCourses } from '../../../lib/courses';
import {
    createAdminEnrollment,
    createAdminUser,
    deleteAdminEnrollment,
    deleteAdminUser,
    getAdminUsers,
    updateAdminEnrollment,
    updateAdminUser,
} from '../../../lib/admin-users';
import type { AdminCourse, AdminEnrollment, AdminUser } from '../../../types';

function UsersContent() {
    const router = useRouter();
    const searchParams = useSearchParams();
    const initialTab = searchParams.get('tab') === 'enrollments' ? 'enrollments' : 'users';
    const [tab, setTab] = useState<'users' | 'enrollments'>(initialTab);
    const [users, setUsers] = useState<AdminUser[]>([]);
    const [enrollments, setEnrollments] = useState<AdminEnrollment[]>([]);
    const [courses, setCourses] = useState<AdminCourse[]>([]);
    const [page, setPage] = useState(Math.max(Number(searchParams.get('page')) || 1, 1));
    const [totalPages, setTotalPages] = useState(1);
    const [total, setTotal] = useState(0);
    const [q, setQ] = useState(searchParams.get('q') || '');
    const [isLoading, setIsLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const [success, setSuccess] = useState<string | null>(null);
    const [userModal, setUserModal] = useState<{ id?: number; name: string; email: string; password: string; role: string } | null>(null);
    const [enrollmentModal, setEnrollmentModal] = useState<{ id?: number; userId: number | ''; courseId: number | ''; completedAt: string } | null>(null);
    const [viewUser, setViewUser] = useState<AdminUser | null>(null);
    const [viewEnrollment, setViewEnrollment] = useState<AdminEnrollment | null>(null);
    const [confirm, setConfirm] = useState<{ title: string; message: string; action: () => void } | null>(null);
    const limit = 10;

    async function loadData() {
        try {
            setIsLoading(true);
            setError(null);
            const token = localStorage.getItem('token');
            if (!token) throw new Error('An authentication token is required.');

            if (tab === 'users') {
                const data = await getAdminUsers(token);
                setUsers(data);
                setTotal(data.length);
                setTotalPages(Math.max(1, Math.ceil(data.length / limit)));
            } else {
                const [data, courseData, userData] = await Promise.all([
                    getAdminEnrollments(token, page, limit),
                    getAdminCourses(token, 1, 100).catch(() => ({ items: [], total: 0, page: 1, limit: 100, totalPages: 0 })),
                    getAdminUsers(token).catch(() => []),
                ]);
                setEnrollments(data.enrollments);
                setCourses(courseData.items);
                setUsers(userData);
                setTotal(data.total);
                setTotalPages(data.totalPages);
            }
        } catch (requestError) {
            setError(requestError instanceof Error ? requestError.message : 'Unable to load data.');
        } finally {
            setIsLoading(false);
        }
    }

    useEffect(() => {
        void loadData();
    }, [tab, page]);

    useEffect(() => {
        const params = new URLSearchParams();
        params.set('tab', tab);
        if (page > 1) params.set('page', String(page));
        if (q.trim()) params.set('q', q.trim());
        router.replace(`/dashboard/users?${params}`, { scroll: false });
    }, [tab, page, q, router]);

    function changeTab(nextTab: 'users' | 'enrollments') {
        setTab(nextTab);
        setPage(1);
        setQ('');
    }

    async function saveUser(event: React.FormEvent) {
        event.preventDefault();
        if (!userModal) return;
        try {
            const token = localStorage.getItem('token');
            if (!token) throw new Error('An authentication token is required.');
            if (userModal.id) {
                await updateAdminUser(token, userModal.id, { name: userModal.name, email: userModal.email, role: userModal.role });
            } else {
                await createAdminUser(token, { name: userModal.name, email: userModal.email, password: userModal.password, role: userModal.role });
            }
            setUserModal(null);
            setSuccess(userModal.id ? 'User updated successfully.' : 'User created successfully.');
            await loadData();
        } catch (requestError) {
            setError(requestError instanceof Error ? requestError.message : 'Unable to save user.');
        }
    }

    async function removeUser(user: AdminUser) {
        try {
            const token = localStorage.getItem('token');
            if (!token) throw new Error('An authentication token is required.');
            await deleteAdminUser(token, user.id);
            setConfirm(null);
            setSuccess('User deleted successfully.');
            await loadData();
        } catch (requestError) {
            setConfirm(null);
            setError(requestError instanceof Error ? requestError.message : 'Unable to delete user.');
        }
    }

    async function removeEnrollment(enrollment: AdminEnrollment) {
        try {
            const token = localStorage.getItem('token');
            if (!token) throw new Error('An authentication token is required.');
            await deleteAdminEnrollment(token, enrollment.id);
            setConfirm(null);
            setSuccess('Enrollment deleted successfully.');
            await loadData();
        } catch (requestError) {
            setConfirm(null);
            setError(requestError instanceof Error ? requestError.message : 'Unable to delete enrollment.');
        }
    }

    const filteredUsers = users.filter((user) => {
        const query = q.trim().toLowerCase();
        return !query || user.name.toLowerCase().includes(query) || user.email.toLowerCase().includes(query) || user.role.toLowerCase().includes(query);
    });
    const filteredEnrollments = enrollments.filter((enrollment) => {
        const query = q.trim().toLowerCase();
        return !query ||
            enrollment.user.name.toLowerCase().includes(query) ||
            enrollment.user.email.toLowerCase().includes(query) ||
            enrollment.course.title.toLowerCase().includes(query);
    });
    const userStart = (page - 1) * limit;
    const pagedUsers = filteredUsers.slice(userStart, userStart + limit);
    const userTotalPages = Math.max(1, Math.ceil(filteredUsers.length / limit));

    const userColumns = [
        { key: 'name', label: 'Name', width: '24%' },
        { key: 'email', label: 'Email', width: '30%' },
        { key: 'role', label: 'Role', width: '20%' },
        { key: 'createdAt', label: 'Created', width: '16%', render: (value: unknown) => value ? new Date(String(value)).toLocaleDateString() : '-' },
        { key: 'actions', label: 'Actions', width: '10%', render: (_value: unknown, user: AdminUser) => (
            <div className="flex items-center gap-2">
                <button type="button" onClick={() => setViewUser(user)} className="text-blue-600 hover:text-blue-800" aria-label={`View ${user.name}`}><Eye className="h-4 w-4" /></button>
                <button type="button" onClick={() => setUserModal({ id: user.id, name: user.name, email: user.email, password: '', role: user.role })} className="text-gray-600 hover:text-gray-900" aria-label={`Edit ${user.name}`}><Edit className="h-4 w-4" /></button>
                <button type="button" onClick={() => setConfirm({ title: 'Delete user', message: `Delete "${user.name}"?`, action: () => void removeUser(user) })} className="text-red-600 hover:text-red-800" aria-label={`Delete ${user.name}`}><Trash className="h-4 w-4" /></button>
            </div>
        ) },
    ];

    const enrollmentColumns = [
        { key: 'user', label: 'User', width: '22%', render: (_value: unknown, enrollment: AdminEnrollment) => <div><p className="font-medium">{enrollment.user.name}</p><p className="text-xs text-gray-500">{enrollment.user.email}</p></div> },
        { key: 'course', label: 'Course', width: '28%', render: (_value: unknown, enrollment: AdminEnrollment) => enrollment.course.title },
        { key: 'role', label: 'Role', width: '12%', render: (_value: unknown, enrollment: AdminEnrollment) => enrollment.user.role },
        { key: 'enrolledAt', label: 'Enrolled', width: '16%', render: (value: unknown) => new Date(String(value)).toLocaleDateString() },
        { key: 'completedAt', label: 'Status', width: '12%', render: (value: unknown) => value ? <span className="rounded-full bg-green-100 px-2 py-1 text-[10px] font-bold text-green-700">Completed</span> : <span className="rounded-full bg-yellow-100 px-2 py-1 text-[10px] font-bold text-yellow-700">In progress</span> },
        { key: 'actions', label: 'Actions', width: '10%', render: (_value: unknown, enrollment: AdminEnrollment) => (
            <div className="flex items-center gap-2">
                <button type="button" onClick={() => setViewEnrollment(enrollment)} className="text-blue-600 hover:text-blue-800" aria-label="View enrollment"><Eye className="h-4 w-4" /></button>
                <button type="button" onClick={() => setEnrollmentModal({ id: enrollment.id, userId: enrollment.userId, courseId: enrollment.courseId, completedAt: enrollment.completedAt ? enrollment.completedAt.slice(0, 10) : '' })} className="text-gray-600 hover:text-gray-900" aria-label="Edit enrollment"><Edit className="h-4 w-4" /></button>
                <button type="button" onClick={() => setConfirm({ title: 'Delete enrollment', message: `Remove ${enrollment.user.name} from "${enrollment.course.title}"?`, action: () => void removeEnrollment(enrollment) })} className="text-red-600 hover:text-red-800" aria-label="Delete enrollment"><Trash className="h-4 w-4" /></button>
            </div>
        ) },
    ];

    return (
        <section>
            <div className="flex items-center justify-between">
                <div>
                    <h1 className="text-[26px] font-bold leading-tight">Users</h1>
                    <p className="mt-1 text-[12px] text-gray-500">Manage users and course enrollments</p>
                </div>
                <button type="button" onClick={() => tab === 'users'
                    ? setUserModal({ name: '', email: '', password: '', role: 'STUDENT' })
                    : setEnrollmentModal({ userId: users[0]?.id ?? '', courseId: courses[0]?.id ?? '', completedAt: '' })} className="flex items-center gap-1 rounded-[5px] bg-[#4942F5] px-4 py-2.5 text-[12px] font-semibold text-white">
                    <Plus className="h-4 w-4" /> {tab === 'users' ? 'New user' : 'New enrollment'}
                </button>
            </div>

            <div className="mt-5 flex border-b border-gray-200">
                <button type="button" onClick={() => changeTab('users')} className={`border-b-2 px-4 py-3 text-sm font-semibold ${tab === 'users' ? 'border-[#4942F5] text-[#4942F5]' : 'border-transparent text-gray-500'}`}>Users</button>
                <button type="button" onClick={() => changeTab('enrollments')} className={`border-b-2 px-4 py-3 text-sm font-semibold ${tab === 'enrollments' ? 'border-[#4942F5] text-[#4942F5]' : 'border-transparent text-gray-500'}`}>Enrollments</button>
            </div>

            <div className="mt-4 rounded-[8px] bg-white p-4 shadow-[0_1px_4px_rgba(15,23,42,0.12)]">
                <div className="mb-4 flex gap-3">
                    <input value={q} onChange={(event) => { setPage(1); setQ(event.target.value); }} placeholder={tab === 'users' ? 'Search users...' : 'Search enrollments...'} className="h-[38px] min-w-48 flex-1 rounded-[5px] border border-gray-300 px-3 text-[12px]" />
                </div>
                {error && <p className="mb-3 rounded bg-red-50 p-3 text-sm text-red-600" role="alert">{error}</p>}
                {success && <p className="mb-3 rounded bg-green-50 p-3 text-sm text-green-700" role="status">{success}</p>}
                {isLoading ? <p className="py-8 text-center text-sm text-gray-500">Loading...</p> : (
                    <CustomTable
                        columns={tab === 'users' ? userColumns : enrollmentColumns}
                        data={tab === 'users' ? pagedUsers : filteredEnrollments}
                        padding="px-2 py-3"
                        headerPadding="pb-2"
                        emptyMessage={tab === 'users' ? 'No users found' : 'No enrollments found'}
                    />
                )}
                <Pagination
                    page={page}
                    totalPages={tab === 'users' ? userTotalPages : totalPages}
                    total={tab === 'users' ? filteredUsers.length : (q.trim() ? filteredEnrollments.length : total)}
                    limit={limit}
                    itemLabel={tab === 'users' ? 'users' : 'enrollments'}
                    onPageChange={setPage}
                />
            </div>

            <FormModal open={userModal !== null} title={userModal?.id ? 'Edit user' : 'Create user'} submitLabel={userModal?.id ? 'Save user' : 'Create user'} onSubmit={saveUser} onClose={() => setUserModal(null)}>
                <label className="block"><span className="mb-1 block text-sm font-medium">Name</span><input required minLength={2} value={userModal?.name ?? ''} onChange={(event) => setUserModal((current) => current ? { ...current, name: event.target.value } : current)} className="h-[40px] w-full rounded border border-gray-300 px-3" /></label>
                <label className="block"><span className="mb-1 block text-sm font-medium">Email</span><input required type="email" value={userModal?.email ?? ''} onChange={(event) => setUserModal((current) => current ? { ...current, email: event.target.value } : current)} className="h-[40px] w-full rounded border border-gray-300 px-3" /></label>
                {!userModal?.id && <label className="block"><span className="mb-1 block text-sm font-medium">Password</span><input required minLength={6} type="password" value={userModal?.password ?? ''} onChange={(event) => setUserModal((current) => current ? { ...current, password: event.target.value } : current)} className="h-[40px] w-full rounded border border-gray-300 px-3" /></label>}
                <label className="block"><span className="mb-1 block text-sm font-medium">Role</span><select value={userModal?.role ?? 'STUDENT'} onChange={(event) => setUserModal((current) => current ? { ...current, role: event.target.value } : current)} className="h-[40px] w-full rounded border border-gray-300 px-3"><option>STUDENT</option><option>INSTRUCTOR</option><option>ADMIN</option></select></label>
            </FormModal>

            <FormModal open={enrollmentModal !== null} title={enrollmentModal?.id ? 'Edit enrollment' : 'Create enrollment'} submitLabel={enrollmentModal?.id ? 'Save enrollment' : 'Create enrollment'} onSubmit={async (event) => { event.preventDefault(); if (!enrollmentModal) return; try { const token=localStorage.getItem('token'); if(!token) throw new Error('An authentication token is required.'); if(!enrollmentModal.userId || !enrollmentModal.courseId) throw new Error('User and course are required.'); const input={userId:Number(enrollmentModal.userId),courseId:Number(enrollmentModal.courseId),completedAt:enrollmentModal.completedAt ? new Date(`${enrollmentModal.completedAt}T00:00:00.000Z`).toISOString() : null}; if(enrollmentModal.id) await updateAdminEnrollment(token,enrollmentModal.id,input); else await createAdminEnrollment(token,input); setEnrollmentModal(null); setSuccess(enrollmentModal.id?'Enrollment updated successfully.':'Enrollment created successfully.'); await loadData(); } catch(requestError){setError(requestError instanceof Error?requestError.message:'Unable to save enrollment.');}}} onClose={() => setEnrollmentModal(null)}>
                <label className="block"><span className="mb-1 block text-sm font-medium">User</span><select required value={enrollmentModal?.userId ?? ''} onChange={(event) => setEnrollmentModal((current) => current ? { ...current, userId: event.target.value ? Number(event.target.value) : '' } : current)} className="h-[40px] w-full rounded border border-gray-300 px-3"><option value="">Select user</option>{users.map((user) => <option key={user.id} value={user.id}>{user.name} ({user.role})</option>)}</select></label>
                <label className="block"><span className="mb-1 block text-sm font-medium">Course</span><select required value={enrollmentModal?.courseId ?? ''} onChange={(event) => setEnrollmentModal((current) => current ? { ...current, courseId: event.target.value ? Number(event.target.value) : '' } : current)} className="h-[40px] w-full rounded border border-gray-300 px-3"><option value="">Select course</option>{courses.map((course) => <option key={course.id} value={course.id}>{course.title}</option>)}</select></label>
                <label className="block"><span className="mb-1 block text-sm font-medium">Completed date</span><input type="date" value={enrollmentModal?.completedAt ?? ''} onChange={(event) => setEnrollmentModal((current) => current ? { ...current, completedAt: event.target.value } : current)} className="h-[40px] w-full rounded border border-gray-300 px-3" /></label>
            </FormModal>

            <ConfirmModal open={confirm !== null} title={confirm?.title ?? ''} message={confirm?.message ?? ''} confirmLabel="Delete" onConfirm={() => confirm?.action()} onClose={() => setConfirm(null)} />

            <FormModal open={viewUser !== null} title="User details" submitLabel="Close" onSubmit={(event) => { event.preventDefault(); setViewUser(null); }} onClose={() => setViewUser(null)}>
                {viewUser && <div className="space-y-2 text-sm"><p><strong>Name:</strong> {viewUser.name}</p><p><strong>Email:</strong> {viewUser.email}</p><p><strong>Role:</strong> {viewUser.role}</p><p><strong>Created:</strong> {new Date(viewUser.createdAt).toLocaleString()}</p></div>}
            </FormModal>

            <FormModal open={viewEnrollment !== null} title="Enrollment details" submitLabel="Close" onSubmit={(event) => { event.preventDefault(); setViewEnrollment(null); }} onClose={() => setViewEnrollment(null)}>
                {viewEnrollment && <div className="space-y-2 text-sm"><p><strong>User:</strong> {viewEnrollment.user.name}</p><p><strong>Email:</strong> {viewEnrollment.user.email}</p><p><strong>Course:</strong> {viewEnrollment.course.title}</p><p><strong>Enrolled:</strong> {new Date(viewEnrollment.enrolledAt).toLocaleString()}</p><p><strong>Status:</strong> {viewEnrollment.completedAt ? 'Completed' : 'In progress'}</p></div>}
            </FormModal>
        </section>
    );
}

export default function UsersPage() {
    return <Suspense fallback={<p className="text-sm text-gray-500">Loading users...</p>}><UsersContent /></Suspense>;
}
