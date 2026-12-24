'use client';

import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { Suspense, useEffect, useState } from 'react';
import { deleteAdminCourse, getAdminCategories, getAdminCourses } from '../../../lib/courses';
import type { AdminCourse, CategorySummary } from '../../../types';
import { Edit, Eye, Trash } from 'lucide-react';
import CustomTable from '../../../components/Table';
import Pagination from '../../../components/Pagination';
import { ConfirmModal } from '../../../components/Modal';

function CourseContent() {
    const router = useRouter();
    const searchParams = useSearchParams();
    const [courses, setCourses] = useState<AdminCourse[]>([]);
    const [categories, setCategories] = useState<CategorySummary[]>([]);
    const [total, setTotal] = useState(0);
    const [page, setPage] = useState(Math.max(Number(searchParams.get('page')) || 1, 1));
    const [totalPages, setTotalPages] = useState(1);
    const [q, setQ] = useState(searchParams.get('q') || '');
    const [status, setStatus] = useState(searchParams.get('status') || '');
    const [categoryId, setCategoryId] = useState<number | undefined>(
        searchParams.get('categoryId') ? Number(searchParams.get('categoryId')) : undefined,
    );
    const [isLoading, setIsLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const [deleteCourse, setDeleteCourse] = useState<AdminCourse | null>(null);
    const limit = 10;

    async function loadCourses() {
        try {
            setIsLoading(true);
            setError(null);
            const token = localStorage.getItem('token');
            if (!token) throw new Error('An authentication token is required.');
            const data = await getAdminCourses(token, page, limit, q, status, categoryId);
            setCourses(data.items);
            setTotal(data.total);
            setTotalPages(data.totalPages);
        } catch (requestError) {
            setError(requestError instanceof Error ? requestError.message : 'Unable to load courses.');
        } finally {
            setIsLoading(false);
        }
    }

    useEffect(() => {
        void loadCourses();
    }, [page, q, status, categoryId]);

    useEffect(() => {
        const params = new URLSearchParams();
        if (page > 1) params.set('page', String(page));
        if (q.trim()) params.set('q', q.trim());
        if (status) params.set('status', status);
        if (categoryId) params.set('categoryId', String(categoryId));
        const next = params.toString();
        router.replace(next ? `/dashboard/course?${next}` : '/dashboard/course', { scroll: false });
    }, [page, q, status, categoryId, router]);

    useEffect(() => {
        const token = localStorage.getItem('token');
        if (!token) return;
        getAdminCategories(token).then(setCategories).catch(() => undefined);
    }, []);

    async function removeCourse(course: AdminCourse) {
        try {
            const token = localStorage.getItem('token');
            if (!token) throw new Error('An authentication token is required.');
            await deleteAdminCourse(token, course.id);
            setDeleteCourse(null);
            await loadCourses();
        } catch (requestError) {
            setError(requestError instanceof Error ? requestError.message : 'Unable to delete course.');
        }
    }

    const start = total === 0 ? 0 : (page - 1) * limit + 1;
    const end = Math.min(page * limit, total);

    const columns = [
        { key: 'title', label: 'Title', width: '27%', headerClass: 'text-[9px] uppercase tracking-[0.08em]', cellClass: 'font-bold leading-[1.25]' },
        { key: 'category', label: 'Category', width: '17%', headerClass: 'text-[9px] uppercase tracking-[0.08em]', render: (_value: unknown, course: AdminCourse) => course.category?.name ?? '-' },
        { key: 'instructor', label: 'Instructor', width: '16%', headerClass: 'text-[9px] uppercase tracking-[0.08em]', render: (_value: unknown, course: AdminCourse) => course.instructor?.name ?? '-' },
        { key: 'level', label: 'Level', width: '10%', headerClass: 'text-[9px] uppercase tracking-[0.08em]' },
        { key: 'price', label: 'Price', width: '9%', headerClass: 'text-[9px] uppercase tracking-[0.08em]', render: (value: unknown) => Number(value) === 0 ? 'Free' : `₹${Number(value).toLocaleString('en-IN')}` },
        { key: 'status', label: 'Status', width: '10%', headerClass: 'text-[9px] uppercase tracking-[0.08em]', render: (value: unknown) => (
            <span className={`inline-flex rounded-full px-2 py-1 text-[9px] font-bold ${value === 'PUBLISHED' ? 'bg-green-100 text-green-700' : 'bg-yellow-100 text-yellow-700'}`}>
                {String(value)}
            </span>
        ) },
        { key: 'actions', label: 'Actions', width: '11%', headerClass: 'text-[9px] uppercase tracking-[0.08em]', render: (_value: unknown, course: AdminCourse) => (
            <div className="flex items-center gap-1.5">
                <Link href={`/dashboard/course/${course.id}/edit`} className="text-gray-500 hover:text-gray-700" aria-label={`Edit ${course.title}`}>
                    <Edit className="h-4 w-4" />
                </Link>
                <Link href={process.env.NEXT_PUBLIC_SITE_URL ? `${process.env.NEXT_PUBLIC_SITE_URL}/courses/${course.slug}` : `/dashboard/course/${course.id}/edit`} className="text-[#3b82f6] hover:text-[#1d4ed8]" aria-label={`View ${course.title}`}>
                    <Eye className="h-4 w-4" />
                </Link>
                <button type="button" onClick={() => setDeleteCourse(course)} className="text-red-500 hover:text-red-700" aria-label={`Delete ${course.title}`}>
                    <Trash className="h-4 w-4" />
                </button>
            </div>
        ) },
    ];

    return (
        <section>
            <div className="flex items-center justify-between">
                <div>
                    <h1 className="text-[26px] font-bold leading-tight">Courses</h1>
                    <p className="mt-1 text-[12px] text-gray-500">Create, edit, publish and delete courses</p>
                </div>
                <Link
                    href="/dashboard/course/new"
                    className="rounded-[5px] bg-[#4942F5] px-4 py-2.5 text-[12px] font-semibold text-white shadow-sm"
                >
                    + New course
                </Link>
            </div>

            <div className="mt-5 rounded-[8px] bg-white p-4 shadow-[0_1px_4px_rgba(15,23,42,0.12)]">
                <div className="flex gap-3">
                    <input
                        value={q}
                        onChange={(event) => { setPage(1); setQ(event.target.value); }}
                        placeholder="Search courses by title..."
                        className="h-[38px] min-w-0 flex-1 rounded-[5px] border border-gray-300 px-3 text-[12px] outline-none focus:border-[#4942F5]"
                    />
                    <select
                        value={categoryId ?? ''}
                        onChange={(event) => { setPage(1); setCategoryId(event.target.value ? Number(event.target.value) : undefined); }}
                        className="h-[38px] w-[138px] rounded-[5px] border border-gray-300 px-2 text-[11px]"
                    >
                        <option value="">All categories</option>
                        {categories.map((category) => <option key={category.id} value={category.id}>{category.name}</option>)}
                    </select>
                    <select
                        value={status}
                        onChange={(event) => { setPage(1); setStatus(event.target.value); }}
                        className="h-[38px] w-[138px] rounded-[5px] border border-gray-300 px-2 text-[11px]"
                    >
                        <option value="">All statuses</option>
                        <option value="DRAFT">Draft</option>
                        <option value="PUBLISHED">Published</option>
                    </select>
                </div>

                {error && <p className="mt-3 rounded bg-red-50 p-3 text-sm text-red-600" role="alert">{error}</p>}

                <div className="mt-4">
                    {isLoading ? (
                        <p className="h-[64px] text-center text-sm text-gray-500">Loading courses...</p>
                    ) : (
                        <CustomTable
                            columns={columns}
                            data={courses}
                            padding="px-2 py-3"
                            headerPadding="pb-2"
                            emptyMessage="No courses found"
                        />
                    )}
                </div>

                <Pagination page={page} totalPages={totalPages} total={total} limit={limit} onPageChange={setPage} />
            </div>
            <ConfirmModal
                open={deleteCourse !== null}
                title="Delete course"
                message={deleteCourse ? `Delete "${deleteCourse.title}"? This cannot be undone.` : ''}
                confirmLabel="Delete"
                onConfirm={() => { if (deleteCourse) void removeCourse(deleteCourse); }}
                onClose={() => setDeleteCourse(null)}
            />
        </section>
    );
}

export default function CoursePage() {
    return (
        <Suspense fallback={<p className="text-sm text-gray-500">Loading courses...</p>}>
            <CourseContent />
        </Suspense>
    );
}
