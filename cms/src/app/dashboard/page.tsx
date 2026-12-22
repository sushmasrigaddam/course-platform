'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { getAdminEnrollments, getStats } from '../../lib/stats';
import type { AdminEnrollment, Stats } from '../../types';
import ProgressBar from '../../components/ProgressBar';
import CustomTable from '../../components/Table';



export default function Dashboard() {
    const [stats, setStats] = useState<Stats | null>(null);
    const [error, setError] = useState<string | null>(null);
    const [enrollments, setEnrollments] = useState<AdminEnrollment[]>([]);
    const [page, setPage] = useState(1);
    const [isLoading, setIsLoading] = useState(true);
    const limit = 10;

    useEffect(() => {
        const token = localStorage.getItem('token');
        if (!token) {
            setError('An authentication token is required.');
            return;
        }
        async function fetchStats() {
            try {
                const data = await getStats(token);
                setStats(data);
            } catch (err) {
                setError('Failed to fetch statistics. Please try again later.');
            }

        }
        fetchStats();

    }, []);

    useEffect(() => {
        let isCurrent = true;

        async function loadEnrollments() {
            try {
                const token = localStorage.getItem('token');
                if (!token) throw new Error('An authentication token is required.');

                const data = await getAdminEnrollments(token, page, limit);
                if (isCurrent) {
                    setEnrollments(data.enrollments);
                }
            } catch (requestError) {
                if (isCurrent) {
                    setError(requestError instanceof Error ? requestError.message : 'Unable to load enrollments.');
                }
            } finally {
                if (isCurrent) setIsLoading(false);
            }
        }

        void loadEnrollments();
        return () => {
            isCurrent = false;
        };
    }, [page]);

    if (error) {
        return (
            <section>
                <h1 className="text-3xl font-bold">Dashboard</h1>
                <p className="mt-4 text-red-600">{error}</p>
            </section>
        );
    }

    if (!stats) {
        return (
            <section>
                <h1 className="text-3xl font-bold">Dashboard</h1>
                <p className="mt-4 text-gray-500">Loading statistics...</p>
            </section>
        );
    }

    const totalUsers = stats.students;
    const highestCourseEnrollments = stats.usersByCourse.reduce(
        (highest, item) => Math.max(highest, item.count),
        0,
    );

    const columns = [
        {
            key: "user",
            label: "STUDENT",
            render: (_value: unknown, enrollment: AdminEnrollment) => enrollment.user.name,
        },
        {
            key: "course",
            label: "COURSE",
            render: (_value: unknown, enrollment: AdminEnrollment) => enrollment.course.title,
        },
        {
            key: "enrolledAt",
            label: "ENROLLED ON",
            render: (value: unknown) => new Date(String(value)).toLocaleDateString(),
        },
    ];


    return (
        <section>
            <div className="flex items-center justify-between">
                <div>
                    <h1 className="text-3xl font-bold">Dashboard</h1>
                    <span className='text-sm text-gray-500'>Platform Overview  - all figures are live counts from the database</span>
                </div>
                <div className="flex gap-2">
                    <Link href="/dashboard/reports" className="rounded bg-white border border-gray-300 px-4 py-2 text-sm">
                        View Reports
                    </Link>
                    <Link href="/dashboard/course/new" className="rounded bg-[#3B38D0] text-white px-4 py-2 text-sm">
                        + New Course
                    </Link>
                </div>
            </div>

            <div className="mt-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
                {[
                    ['Courses', stats.courses],
                    ['Published', stats.published],
                    ['Drafts', stats.drafts],
                    ['Students', stats.students],
                    ['Enrollments', stats.enrollments],
                ].map(([label, value]) => (
                    <div key={String(label)} className="rounded-lg bg-white p-5 shadow-sm">
                        <p className="text-sm text-gray-500">{label}</p>
                        <p className="mt-2 text-3xl font-bold">{value}</p>
                    </div>
                ))}
            </div>

            <div className="mt-6 grid gap-6 lg:grid-cols-2">
                <div className="flex flex-col gap-4">
                    <div className="rounded-lg bg-white p-3 shadow-sm">
                        <h2 className="text-lg font-semibold">Users by role</h2>
                        <div className="mt-4 space-y-2">
                            {stats.usersByRole.map((item) => (
                                <div
                                    key={item.role}
                                    className="grid grid-cols-[110px_1fr_24px] items-center gap-3"
                                >
                                    <span className="text-sm">{item.role}</span>
                                    <ProgressBar
                                        completed={item.count}
                                        total={totalUsers}
                                        color="#6366F1"
                                        height="8px"
                                    />
                                    <strong className="text-right text-sm">{item.count}</strong>
                                </div>
                            ))}
                        </div>
                    </div>
                    <div className="rounded-lg bg-white p-3 shadow-sm">
                        <h2 className="text-lg font-semibold">Course Status</h2>
                        <div className="mt-2 space-y-1">
                            <ProgressBar
                                completed={stats.published}
                                total={stats.courses}
                                color="#10B981"
                                height="8px"
                            />
                            <p>{stats.published} published, {stats.drafts} drafts</p>
                        </div>
                    </div>
                </div>

                <div className="rounded-lg bg-white p-5 shadow-sm">
                    <h2 className="text-lg font-semibold">Users by course</h2>
                    <div className="mt-4 space-y-2">
                        {stats.usersByCourse.map((item) => (
                            <div
                                key={item.course}
                                className="grid grid-cols-[1fr_110px_24px] items-center gap-3"
                            >
                                <span className="text-sm">{item.course}</span>
                                <ProgressBar
                                    completed={item.count}
                                    total={highestCourseEnrollments}
                                    color="#6366F1"
                                    height="8px"
                                />
                                <strong className="text-right text-sm">{item.count}</strong>
                            </div>
                        ))}
                    </div>
                </div>
            </div>
            <div className="mt-6 grid gap-6 lg:grid-cols-3">
                <div className="rounded-lg bg-white p-5 shadow-sm col-span-2">
                    <div className="mb-4 flex items-center justify-between">
                        <h2 className="text-lg font-semibold">Recent Enrollments</h2>
                        <Link
                            href="/dashboard/users"
                            className="rounded border border-gray-300 bg-white px-4 py-2 text-sm"
                        >
                            View All
                        </Link>
                    </div>
                    {isLoading ? (
                        <p className="py-6 text-center text-sm text-gray-500">Loading enrollments...</p>
                    ) : (
                        <CustomTable
                            columns={columns}
                            data={enrollments}
                            emptyMessage="No enrollments found"
                        />
                    )}

                </div>
                <div className="rounded-lg bg-white p-4 shadow-sm col-span-1">
                    <h2 className="text-lg font-semibold">Quick Actions</h2>
                    <div className="mt-4 flex flex-col gap-2">
                        <Link href="/dashboard/courses/new"
                            className="rounded border border-gray-300 bg-white px-4 py-2 text-sm text-center"
                        >New Course</Link>
                        <Link href="/dashboard/courses"
                            className="rounded border border-gray-300 bg-white px-4 py-2 text-sm text-center"
                        >View Courses</Link>
                        <Link href="/dashboard/users"
                            className="rounded border border-gray-300 bg-white px-4 py-2 text-sm text-center"
                        >View Users</Link>
                        <Link href="/dashboard/reports"
                            className="rounded border border-gray-300 bg-white px-4 py-2 text-sm text-center"
                        >View Reports</Link>
                    </div>
                </div>
            </div>
        </section >
    );
}
