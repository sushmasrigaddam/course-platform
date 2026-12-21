'use client';

import { useEffect, useState } from 'react';
import { getStats } from '../../lib/stats';
import type { Stats } from '../../types';

export default function Dashboard() {
    const [stats, setStats] = useState<Stats | null>(null);
    const [error, setError] = useState<string | null>(null);

    useEffect(() => {
        const token = localStorage.getItem('token');
        if (!token) {
            setError('An authentication token is required.');
            return;
        }

        getStats(token).then(setStats).catch((requestError: unknown) => {
            setError(requestError instanceof Error ? requestError.message : 'Unable to load statistics.');
        });
    }, []);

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

    return (
        <section>
            <h1 className="text-3xl font-bold">Dashboard</h1>
            <div className="mt-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
                {[
                    ['Courses', stats.courses],
                    ['Published', stats.published],
                    ['Drafts', stats.drafts],
                    ['Students', stats.students],
                    ['Enrollments', stats.enrollments],
                ].map(([label, value]) => (
                    <article key={String(label)} className="rounded-lg bg-white p-5 shadow-sm">
                        <p className="text-sm text-gray-500">{label}</p>
                        <p className="mt-2 text-3xl font-bold">{value}</p>
                    </article>
                ))}
            </div>

            <div className="mt-6 grid gap-6 lg:grid-cols-2">
                <article className="rounded-lg bg-white p-5 shadow-sm">
                    <h2 className="text-lg font-semibold">Users by role</h2>
                    <div className="mt-4 space-y-2">
                        {stats.usersByRole.map((item) => (
                            <div key={item.role} className="flex justify-between">
                                <span>{item.role}</span>
                                <strong>{item.count}</strong>
                            </div>
                        ))}
                    </div>
                </article>

                <article className="rounded-lg bg-white p-5 shadow-sm">
                    <h2 className="text-lg font-semibold">Users by course</h2>
                    <div className="mt-4 space-y-2">
                        {stats.usersByCourse.map((item) => (
                            <div key={item.course} className="flex justify-between">
                                <span>{item.course}</span>
                                <strong>{item.count}</strong>
                            </div>
                        ))}
                    </div>
                </article>
            </div>
        </section>
    );
}