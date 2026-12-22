'use client';

import { useEffect, useState } from 'react';
import { getAdminEnrollments } from '../../../lib/stats';
import type { AdminEnrollment } from '../../../types';

export default function UsersPage() {
    const [enrollments, setEnrollments] = useState<AdminEnrollment[]>([]);
    const [total, setTotal] = useState(0);
    const [page, setPage] = useState(1);
    const [totalPages, setTotalPages] = useState(1);
    const limit = 10;
    const [isLoading, setIsLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);

    useEffect(() => {
        let isCurrent = true;

        async function loadEnrollments() {
            try {
                const token = localStorage.getItem('token');
                if (!token) throw new Error('An authentication token is required.');

                const data = await getAdminEnrollments(token, page, limit);
                if (isCurrent) {
                    setEnrollments(data.enrollments);
                    setTotal(data.total);
                    setTotalPages(data.totalPages);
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

    return (
        <section>
            <div className="flex items-center justify-between">
                <div>
                    <h1 className="text-3xl font-bold">Users</h1>
                    <p className="text-sm text-gray-500">Course enrollments with user and course details</p>
                </div>
                <div className="rounded-lg bg-white px-5 py-3 shadow-sm">
                    <p className="text-sm text-gray-500">Total Enrollments</p>
                    <p className="text-2xl font-bold">{total}</p>
                </div>
            </div>

            {isLoading ? (
                <p className="mt-6 text-gray-500">Loading enrollments...</p>
            ) : error ? (
                <p className="mt-6 text-red-600" role="alert">{error}</p>
            ) : (
                <div className="mt-6 overflow-x-auto rounded-lg bg-white shadow-sm">
                    <table className="min-w-full text-left">
                        <thead className="border-b text-sm text-gray-500">
                            <tr>
                                <th className="px-4 py-3">User</th>
                                <th className="px-4 py-3">Email</th>
                                <th className="px-4 py-3">Course</th>
                                <th className="px-4 py-3">Instructor</th>
                                <th className="px-4 py-3">Enrolled At</th>
                            </tr>
                        </thead>
                        <tbody>
                            {enrollments.map((enrollment) => (
                                <tr key={enrollment.id} className="border-b last:border-b-0">
                                    <td className="px-4 py-3">
                                        <p className="font-medium">{enrollment.user.name}</p>
                                        <p className="text-xs text-gray-500">{enrollment.user.role}</p>
                                    </td>
                                    <td className="px-4 py-3">{enrollment.user.email}</td>
                                    <td className="px-4 py-3">
                                        <p className="font-medium">{enrollment.course.title}</p>
                                        <p className="text-xs text-gray-500">
                                            {enrollment.course.category?.name ?? 'No category'} · {enrollment.course.level}
                                        </p>
                                    </td>
                                    <td className="px-4 py-3">{enrollment.course.instructor.name}</td>
                                    <td className="px-4 py-3">
                                        {new Date(enrollment.enrolledAt).toLocaleString()}
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                    {!enrollments.length && (
                        <p className="p-6 text-center text-gray-500">No enrollments found.</p>
                    )}
                </div>
            )}
            {!isLoading && !error && totalPages > 1 && (
                <div className="mt-4 flex items-center justify-between">
                    <button
                        type="button"
                        disabled={page === 1}
                        onClick={() => setPage((current) => Math.max(current - 1, 1))}
                        className="rounded border border-gray-300 bg-white px-4 py-2 disabled:cursor-not-allowed disabled:opacity-50"
                    >
                        Previous
                    </button>
                    <p className="text-sm text-gray-600">Page {page} of {totalPages}</p>
                    <button
                        type="button"
                        disabled={page === totalPages}
                        onClick={() => setPage((current) => Math.min(current + 1, totalPages))}
                        className="rounded bg-[#3B38D0] px-4 py-2 text-white disabled:cursor-not-allowed disabled:opacity-50"
                    >
                        Next
                    </button>
                </div>
            )}
        </section>
    );
}
