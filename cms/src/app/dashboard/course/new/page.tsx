'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { createAdminCourse, getAdminCategories } from '../../../../lib/courses';
import type { CategorySummary, CourseInput } from '../../../../types';

const initialForm: CourseInput = {
    title: '',
    description: '',
    level: 'Beginner',
    price: 0,
    thumbnailUrl: null,
    categoryId: null,
    status: 'DRAFT',
};

export default function NewCoursePage() {
    const router = useRouter();
    const [form, setForm] = useState<CourseInput>(initialForm);
    const [categories, setCategories] = useState<CategorySummary[]>([]);
    const [isSaving, setIsSaving] = useState(false);
    const [error, setError] = useState<string | null>(null);

    useEffect(() => {
        const token = localStorage.getItem('token');
        if (!token) return;
        getAdminCategories(token).then(setCategories).catch((requestError) => {
            setError(requestError instanceof Error ? requestError.message : 'Unable to load categories.');
        });
    }, []);

    async function submit(event: React.FormEvent) {
        event.preventDefault();
        if (!form.categoryId) {
            setError('Category is required.');
            return;
        }
        if (!form.thumbnailUrl?.trim()) {
            setError('Thumbnail URL is required.');
            return;
        }
        try {
            setIsSaving(true);
            setError(null);
            const token = localStorage.getItem('token');
            if (!token) throw new Error('An authentication token is required.');
            await createAdminCourse(token, form);
            router.push('/dashboard/course');
        } catch (requestError) {
            setError(requestError instanceof Error ? requestError.message : 'Unable to create course.');
        } finally {
            setIsSaving(false);
        }
    }

    return (
        <section className="mx-auto max-w-3xl">
            <div className="flex items-center justify-between">
                <div>
                    <h1 className="text-3xl font-bold">New Course</h1>
                    <p className="mt-1 text-sm text-gray-500">Create a draft course</p>
                </div>
                <Link href="/dashboard/course" className="rounded border border-gray-300 bg-white px-4 py-2 text-sm">Back</Link>
            </div>

            {error && <p className="mt-4 rounded bg-red-50 p-3 text-red-600" role="alert">{error}</p>}

            <form onSubmit={submit} className="mt-6 space-y-5 rounded-lg bg-white p-6 shadow-sm">
                <div>
                    <label className="mb-1 block text-sm font-medium">Title</label>
                    <input required minLength={3} value={form.title} onChange={(event) => setForm({ ...form, title: event.target.value })} className="w-full rounded border border-gray-300 px-3 py-2" placeholder="Course title" />
                </div>
                <div>
                    <label className="mb-1 block text-sm font-medium">Description</label>
                    <textarea required minLength={10} value={form.description} onChange={(event) => setForm({ ...form, description: event.target.value })} rows={6} className="w-full rounded border border-gray-300 px-3 py-2" placeholder="Describe what students will learn" />
                </div>
                <div className="grid gap-4 sm:grid-cols-2">
                    <div>
                        <label className="mb-1 block text-sm font-medium">Level</label>
                        <select value={form.level} onChange={(event) => setForm({ ...form, level: event.target.value as CourseInput['level'] })} className="w-full rounded border border-gray-300 px-3 py-2">
                            <option>Beginner</option><option>Intermediate</option><option>Advanced</option>
                        </select>
                    </div>
                    <div>
                        <label className="mb-1 block text-sm font-medium">Price</label>
                        <input required type="number" min="0" step="0.01" value={form.price} onChange={(event) => setForm({ ...form, price: Number(event.target.value) })} className="w-full rounded border border-gray-300 px-3 py-2" />
                    </div>
                </div>
                <div>
                    <label className="mb-1 block text-sm font-medium">Category</label>
                    <select required value={form.categoryId ?? ''} onChange={(event) => setForm({ ...form, categoryId: event.target.value ? Number(event.target.value) : null })} className="w-full rounded border border-gray-300 px-3 py-2">
                        <option value="">Select category</option>
                        {categories.map((category) => <option key={category.id} value={category.id}>{category.name}</option>)}
                    </select>
                </div>
                <div>
                    <label className="mb-1 block text-sm font-medium">Thumbnail URL</label>
                    <input required value={form.thumbnailUrl ?? ''} onChange={(event) => setForm({ ...form, thumbnailUrl: event.target.value || null })} className="w-full rounded border border-gray-300 px-3 py-2" placeholder="https://example.com/course.jpg or /course-images/course.jpg" />
                </div>
                <div>
                    <label className="mb-1 block text-sm font-medium">Status</label>
                    <select required value={form.status} onChange={(event) => setForm({ ...form, status: event.target.value as CourseInput['status'] })} className="w-full rounded border border-gray-300 px-3 py-2">
                        <option value="DRAFT">Draft</option>
                        <option value="PUBLISHED">Published</option>
                    </select>
                </div>
                <div className="flex justify-end gap-3">
                    <Link href="/dashboard/course" className="rounded border border-gray-300 px-4 py-2">Cancel</Link>
                    <button type="submit" disabled={isSaving} className="rounded bg-[#3B38D0] px-4 py-2 text-white disabled:opacity-50">{isSaving ? 'Creating...' : 'Create Course'}</button>
                </div>
            </form>
        </section>
    );
}