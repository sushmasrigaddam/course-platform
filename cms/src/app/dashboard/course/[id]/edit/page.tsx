'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import {
    createAdminLesson,
    createAdminModule,
    deleteAdminCourse,
    deleteAdminLesson,
    deleteAdminModule,
    getAdminCategories,
    getAdminCourse,
    getAdminModules,
    getAdminUsers,
    updateAdminCourse,
    updateAdminLesson,
    updateAdminModule,
    createAdminSection,
    updateAdminSection,
    deleteAdminSection,
} from '../../../../../lib/courses';
import { ConfirmModal, FormModal } from '../../../../../components/Modal';
import type {
    AdminCourseDetail,
    AdminModule,
    CategorySummary,
    CourseInput,
} from '../../../../../types';

export default function CourseEditorPage() {
    const params = useParams<{ id: string }>();
    const router = useRouter();
    const courseId = Number(params.id);
    const [course, setCourse] = useState<AdminCourseDetail | null>(null);
    const [modules, setModules] = useState<AdminModule[]>([]);
    const [categories, setCategories] = useState<CategorySummary[]>([]);
    const [instructors, setInstructors] = useState<Array<{ id: number; name: string; role: string }>>([]);
    const [form, setForm] = useState<CourseInput | null>(null);
    const [isLoading, setIsLoading] = useState(true);
    const [isSaving, setIsSaving] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [success, setSuccess] = useState<string | null>(null);
    const [confirm, setConfirm] = useState<{ title: string; message: string; confirmLabel: string; tone?: 'danger' | 'primary'; action: () => void } | null>(null);
    const [moduleModal, setModuleModal] = useState<{ id?: number; title: string } | null>(null);
    const [lessonModal, setLessonModal] = useState<{
        moduleId: number;
        lessonId?: number;
        title: string;
        content: string;
        videoUrl: string;
        durationMin: number;
        position: number;
    } | null>(null);
    const [sectionModal, setSectionModal] = useState<{ id?: number; title: string; position: number } | null>(null);

    async function loadCourse() {
        try {
            setIsLoading(true);
            setError(null);
            const token = localStorage.getItem('token');
            if (!token) throw new Error('An authentication token is required.');
            const [detail, categoryList, userList, moduleList] = await Promise.all([
                getAdminCourse(token, courseId),
                getAdminCategories(token),
                getAdminUsers(token).catch(() => []),
                getAdminModules(token, courseId),
            ]);
            setCourse(detail);
            setModules(moduleList);
            setCategories(categoryList);
            setInstructors(userList.filter((user) => user.role === 'INSTRUCTOR' || user.role === 'ADMIN'));
            setForm({
                title: detail.title,
                description: detail.description,
                level: detail.level,
                price: Number(detail.price),
                thumbnailUrl: detail.thumbnailUrl,
                categoryId: detail.categoryId,
                instructorId: detail.instructorId,
                status: detail.status,
            });
        } catch (requestError) {
            setError(requestError instanceof Error ? requestError.message : 'Unable to load course.');
        } finally {
            setIsLoading(false);
        }
    }

    useEffect(() => {
        if (Number.isInteger(courseId) && courseId > 0) void loadCourse();
    }, [courseId]);

    async function saveCourse() {
        if (!form) return;
        if (form.title.trim().length < 3) {
            setError('Title must be at least 3 characters.');
            return;
        }
        if (form.description.trim().length < 10) {
            setError('Description must be at least 10 characters.');
            return;
        }
        try {
            setIsSaving(true);
            setError(null);
            setSuccess(null);
            const token = localStorage.getItem('token');
            if (!token) throw new Error('An authentication token is required.');
            await updateAdminCourse(token, courseId, form);
            await loadCourse();
            setSuccess('Course changes saved successfully.');
        } catch (requestError) {
            setError(requestError instanceof Error ? requestError.message : 'Unable to save course.');
        } finally {
            setIsSaving(false);
        }
    }

    async function changeStatus(status: 'DRAFT' | 'PUBLISHED') {
        if (!form) return;
        try {
            const token = localStorage.getItem('token');
            if (!token) throw new Error('An authentication token is required.');
            await updateAdminCourse(token, courseId, { ...form, status });
            setConfirm(null);
            await loadCourse();
        } catch (requestError) {
            setConfirm(null);
            setError(requestError instanceof Error ? requestError.message : 'Unable to update status.');
        }
    }

    async function removeCourse() {
        try {
            const token = localStorage.getItem('token');
            if (!token) throw new Error('An authentication token is required.');
            await deleteAdminCourse(token, courseId);
            setConfirm(null);
            router.push('/dashboard/course');
        } catch (requestError) {
            setError(requestError instanceof Error ? requestError.message : 'Unable to delete course.');
        }
    }

    async function saveModule(event: React.FormEvent) {
        event.preventDefault();
        if (!moduleModal?.title.trim()) return;
        try {
            const token = localStorage.getItem('token');
            if (!token) throw new Error('An authentication token is required.');
            if (moduleModal.id) {
                const module = modules.find((item) => item.id === moduleModal.id);
                await updateAdminModule(token, moduleModal.id, moduleModal.title.trim(), module?.position ?? 1);
            } else {
                await createAdminModule(token, courseId, moduleModal.title.trim(), modules.length + 1);
            }
            const updated = await getAdminModules(token, courseId);
            setModules(updated);
            setModuleModal(null);
        } catch (requestError) {
            setError(requestError instanceof Error ? requestError.message : 'Unable to save module.');
        }
    }

    async function removeModule(module: AdminModule) {
        try {
            const token = localStorage.getItem('token');
            if (!token) throw new Error('An authentication token is required.');
            await deleteAdminModule(token, module.id);
            setModules((current) => current.filter((item) => item.id !== module.id));
            setConfirm(null);
        } catch (requestError) {
            setError(requestError instanceof Error ? requestError.message : 'Unable to delete module.');
        }
    }

    async function saveLesson(event: React.FormEvent) {
        event.preventDefault();
        if (!lessonModal?.title.trim() || !lessonModal.content.trim()) return;
        try {
            const token = localStorage.getItem('token');
            if (!token) throw new Error('An authentication token is required.');
            const input = {
                title: lessonModal.title.trim(),
                content: lessonModal.content.trim(),
                videoUrl: lessonModal.videoUrl.trim() || null,
                durationMin: lessonModal.durationMin,
                position: lessonModal.position,
            };
            if (lessonModal.lessonId) {
                await updateAdminLesson(token, lessonModal.lessonId, input);
            } else {
                await createAdminLesson(token, lessonModal.moduleId, input);
            }
            const updated = await getAdminModules(token, courseId);
            setModules(updated);
            setLessonModal(null);
        } catch (requestError) {
            setError(requestError instanceof Error ? requestError.message : 'Unable to save lesson.');
        }
    }

    async function removeLesson(module: AdminModule, lessonId: number) {
        try {
            const token = localStorage.getItem('token');
            if (!token) throw new Error('An authentication token is required.');
            await deleteAdminLesson(token, lessonId);
            setModules((current) => current.map((item) => item.id === module.id ? {
                ...item,
                lessons: item.lessons.filter((lesson) => lesson.id !== lessonId),
            } : item));
            setConfirm(null);
        } catch (requestError) {
            setError(requestError instanceof Error ? requestError.message : 'Unable to delete lesson.');
        }
    }

    async function saveSection(event: React.FormEvent) {
        event.preventDefault();
        if (!sectionModal?.title.trim()) return;
        try {
            const token = localStorage.getItem('token');
            if (!token) throw new Error('An authentication token is required.');
            if (sectionModal.id) {
                await updateAdminSection(token, sectionModal.id, sectionModal.title.trim(), sectionModal.position);
            } else {
                await createAdminSection(token, courseId, sectionModal.title.trim(), sectionModal.position);
            }
            await loadCourse();
            setSectionModal(null);
        } catch (requestError) {
            setError(requestError instanceof Error ? requestError.message : 'Unable to save section.');
        }
    }

    async function removeSection(sectionId: number) {
        try {
            const token = localStorage.getItem('token');
            if (!token) throw new Error('An authentication token is required.');
            await deleteAdminSection(token, sectionId);
            await loadCourse();
            setConfirm(null);
        } catch (requestError) {
            setError(requestError instanceof Error ? requestError.message : 'Unable to delete section.');
        }
    }

    if (isLoading) return <section><p className="text-sm text-gray-500">Loading course...</p></section>;
    if (!course || !form) return <section><h1 className="text-2xl font-bold">Course not found</h1>{error && <p className="mt-3 text-red-600">{error}</p>}</section>;

    return (
        <section>
            <div className="flex items-center justify-between">
                <div>
                    <h1 className="text-[26px] font-bold leading-tight">Edit course</h1>
                    <p className="mt-1 text-[12px] text-gray-500">{course.title}</p>
                </div>
                <div className="flex gap-2">
                    <Link href="/dashboard/course" className="rounded-[5px] border border-gray-300 bg-white px-4 py-2 text-[12px]">Cancel</Link>
                    <button type="button" disabled={isSaving} onClick={() => void saveCourse()} className="rounded-[5px] bg-[#4942F5] px-4 py-2 text-[12px] font-semibold text-white disabled:opacity-50">
                        {isSaving ? 'Saving...' : 'Save changes'}
                    </button>
                </div>
            </div>

            {error && <p className="mt-4 rounded bg-red-50 p-3 text-sm text-red-600" role="alert">{error}</p>}
            {success && <p className="mt-4 rounded bg-green-50 p-3 text-sm text-green-700" role="status">{success}</p>}

            <div className="mt-5 grid grid-cols-[minmax(0,1fr)_280px] gap-4">
                <div className="space-y-4">
                    <div className="rounded-[8px] bg-white p-4 shadow-[0_1px_4px_rgba(15,23,42,0.12)]">
                        <h2 className="text-[14px] font-bold">Course details</h2>
                        <div className="mt-3 space-y-3">
                            <label className="block">
                                <span className="mb-1 block text-[11px] font-medium">Title</span>
                                <input required minLength={3} value={form.title} onChange={(event) => setForm({ ...form, title: event.target.value })} className="h-[38px] w-full rounded-[5px] border border-gray-300 px-3 text-[12px]" />
                            </label>
                            <label className="block">
                                <span className="mb-1 block text-[11px] font-medium">Slug</span>
                                <input value={course.slug} readOnly className="h-[38px] w-full rounded-[5px] border border-gray-300 bg-white px-3 text-[12px] text-gray-600" />
                            </label>
                            <label className="block">
                                <span className="mb-1 block text-[11px] font-medium">Description</span>
                                <textarea required minLength={10} value={form.description} onChange={(event) => setForm({ ...form, description: event.target.value })} rows={4} className="w-full resize-y rounded-[5px] border border-gray-300 px-3 py-2 text-[12px]" />
                            </label>
                            <div className="grid grid-cols-4 gap-3">
                                <label>
                                    <span className="mb-1 block text-[11px] font-medium">Level</span>
                                    <select value={form.level} onChange={(event) => setForm({ ...form, level: event.target.value as CourseInput['level'] })} className="h-[38px] w-full rounded-[5px] border border-gray-300 px-2 text-[12px]">
                                        <option>Beginner</option><option>Intermediate</option><option>Advanced</option>
                                    </select>
                                </label>
                                <label>
                                    <span className="mb-1 block text-[11px] font-medium">Price (₹)</span>
                                    <input type="number" min="0" step="0.01" value={form.price} onChange={(event) => setForm({ ...form, price: Number(event.target.value) })} className="h-[38px] w-full rounded-[5px] border border-gray-300 px-3 text-[12px]" />
                                </label>
                                <label>
                                    <span className="mb-1 block text-[11px] font-medium">Category</span>
                                    <select value={form.categoryId ?? ''} onChange={(event) => setForm({ ...form, categoryId: event.target.value ? Number(event.target.value) : null })} className="h-[38px] w-full rounded-[5px] border border-gray-300 px-2 text-[12px]">
                                        <option value="">No category</option>
                                        {categories.map((category) => <option key={category.id} value={category.id}>{category.name}</option>)}
                                    </select>
                                </label>
                                <label>
                                    <span className="mb-1 block text-[11px] font-medium">Status</span>
                                    <select value={form.status} onChange={(event) => setForm({ ...form, status: event.target.value as CourseInput['status'] })} className="h-[38px] w-full rounded-[5px] border border-gray-300 px-2 text-[12px]">
                                        <option value="DRAFT">Draft</option>
                                        <option value="PUBLISHED">Published</option>
                                    </select>
                                </label>
                            </div>
                            <label className="block">
                                <span className="mb-1 block text-[11px] font-medium">Instructor</span>
                                <select value={form.instructorId ?? course.instructorId} onChange={(event) => setForm({ ...form, instructorId: Number(event.target.value) })} className="h-[38px] w-full rounded-[5px] border border-gray-300 px-3 text-[12px]">
                                    {instructors.map((instructor) => <option key={instructor.id} value={instructor.id}>{instructor.name}</option>)}
                                </select>
                            </label>
                        </div>
                    </div>

                    <div className="rounded-[8px] bg-white p-4 shadow-[0_1px_4px_rgba(15,23,42,0.12)]">
                        <div className="flex items-center justify-between">
                            <h2 className="text-[14px] font-bold">Modules and lessons</h2>
                            <button type="button" onClick={() => setModuleModal({ title: '' })} className="rounded-[5px] border border-gray-200 px-3 py-2 text-[11px] font-medium">+ Add module</button>
                        </div>
                        <div className="mt-3 space-y-3">
                            {modules.map((module) => (
                                <div key={module.id} className="rounded-[6px] border border-gray-100 p-3">
                                    <div className="flex items-center justify-between">
                                        <h3 className="text-[12px] font-bold">{module.position}. {module.title}</h3>
                                        <div className="flex gap-2">
                                            <button type="button" onClick={() => setModuleModal({ id: module.id, title: module.title })} className="rounded-[5px] border border-gray-200 px-3 py-1.5 text-[10px]">Rename</button>
                                            <button type="button" onClick={() => setConfirm({ title: 'Delete module', message: `Delete "${module.title}" and all of its lessons?`, confirmLabel: 'Delete', action: () => void removeModule(module) })} className="rounded-[5px] border border-red-200 px-3 py-1.5 text-[10px] text-red-600">Delete</button>
                                        </div>
                                    </div>
                                    <div className="mt-2 space-y-1">
                                        {module.lessons.map((lesson) => (
                                            <div key={lesson.id} className="flex h-[38px] items-center rounded-[5px] bg-gray-50 px-3 text-[11px]">
                                                <span className="flex-1">{lesson.position}. {lesson.title}</span>
                                                <span className="mr-3 text-gray-500">{lesson.durationMin} min</span>
                                                <button type="button" onClick={() => setLessonModal({ moduleId: module.id, lessonId: lesson.id, title: lesson.title, content: lesson.content, videoUrl: lesson.videoUrl ?? '', durationMin: lesson.durationMin, position: lesson.position })} className="mr-2 rounded-[5px] border border-gray-200 bg-white px-3 py-1 text-[10px]">Edit</button>
                                                <button type="button" onClick={() => setConfirm({ title: 'Delete lesson', message: `Delete "${lesson.title}"?`, confirmLabel: 'Delete', action: () => void removeLesson(module, lesson.id) })} className="rounded-[5px] border border-red-200 bg-white px-3 py-1 text-[10px] text-red-600">Delete</button>
                                            </div>
                                        ))}
                                    </div>
                                    <button type="button" onClick={() => setLessonModal({ moduleId: module.id, title: '', content: '', videoUrl: '', durationMin: 0, position: module.lessons.length + 1 })} className="mt-3 rounded-[5px] border border-gray-200 px-3 py-1.5 text-[10px]">+ Add lesson</button>
                                </div>
                            ))}
                            {modules.length === 0 && <p className="rounded border border-dashed border-gray-200 p-5 text-center text-sm text-gray-500">No modules yet.</p>}
                        </div>
                    </div>
                </div>

                <aside className="space-y-4">
                    <div className="rounded-[8px] bg-white p-4 shadow-[0_1px_4px_rgba(15,23,42,0.12)]">
                        <h2 className="text-[14px] font-bold">Publish</h2>
                        <p className="mt-3 text-[11px] text-gray-500">Status: <span className="font-semibold text-gray-700">{course.status}</span></p>
                        {course.status === 'DRAFT' ? (
                            <button type="button" onClick={() => setConfirm({ title: 'Publish course', message: 'Publish this course and make it visible to students?', confirmLabel: 'Publish', tone: 'primary', action: () => void changeStatus('PUBLISHED') })} className="mt-3 h-[38px] w-full rounded-[5px] bg-[#4942F5] text-[12px] font-semibold text-white">Publish</button>
                        ) : (
                            <>
                                <button type="button" onClick={() => void saveCourse()} className="mt-3 h-[38px] w-full rounded-[5px] bg-[#4942F5] text-[12px] font-semibold text-white">Save changes</button>
                                <button type="button" onClick={() => setConfirm({ title: 'Unpublish course', message: 'Move this course back to draft? It will no longer be visible publicly.', confirmLabel: 'Unpublish', tone: 'primary', action: () => void changeStatus('DRAFT') })} className="mt-2 h-[38px] w-full rounded-[5px] border border-gray-200 text-[12px]">Unpublish</button>
                            </>
                        )}
                    </div>
                    <div className="rounded-[8px] bg-white p-4 shadow-[0_1px_4px_rgba(15,23,42,0.12)]">
                        <div className="flex items-center justify-between">
                            <h2 className="text-[14px] font-bold">Course sections</h2>
                            <button type="button" onClick={() => setSectionModal({ title: '', position: course.sections.length + 1 })} className="rounded-[5px] border border-gray-200 px-2 py-1 text-[10px]">+ Add</button>
                        </div>
                        <div className="mt-3 space-y-2">
                            {course.sections.map((section) => (
                                <div key={section.id} className="flex items-center justify-between rounded-[5px] border border-gray-100 px-3 py-2.5 text-[11px]">
                                    <span>{section.title}</span>
                                    <div className="flex gap-1">
                                        <button type="button" onClick={() => setSectionModal({ id: section.id, title: section.title, position: section.position })} className="rounded-[5px] border border-gray-200 px-2 py-1 text-[10px]">Edit</button>
                                        <button type="button" onClick={() => setConfirm({ title: 'Delete section', message: `Delete "${section.title}"?`, confirmLabel: 'Delete', action: () => void removeSection(section.id) })} className="rounded-[5px] border border-red-200 px-2 py-1 text-[10px] text-red-600">Delete</button>
                                    </div>
                                </div>
                            ))}
                            {course.sections.length === 0 && <p className="rounded border border-dashed border-gray-200 p-3 text-center text-[11px] text-gray-500">No sections yet.</p>}
                        </div>
                    </div>
                    <div className="rounded-[8px] border border-red-200 bg-white p-4">
                        <h2 className="text-[14px] font-bold text-red-600">Danger zone</h2>
                        <p className="mt-2 text-[11px] text-gray-500">Deleting removes modules, lessons and enrollments.</p>
                        <button type="button" onClick={() => setConfirm({ title: 'Delete course', message: 'Delete this course and all of its modules and lessons?', confirmLabel: 'Delete', action: () => void removeCourse() })} className="mt-3 h-[38px] w-full rounded-[5px] border border-red-200 text-[12px] font-semibold text-red-600">Delete course</button>
                    </div>
                </aside>
            </div>
            <ConfirmModal
                open={confirm !== null}
                title={confirm?.title ?? ''}
                message={confirm?.message ?? ''}
                confirmLabel={confirm?.confirmLabel}
                tone={confirm?.tone}
                onConfirm={() => confirm?.action()}
                onClose={() => setConfirm(null)}
            />
            <FormModal open={moduleModal !== null} title={moduleModal?.id ? 'Edit module' : 'Add module'} submitLabel="Save module" onSubmit={saveModule} onClose={() => setModuleModal(null)}>
                <label className="block">
                    <span className="mb-1 block text-sm font-medium">Module title</span>
                    <input required value={moduleModal?.title ?? ''} onChange={(event) => setModuleModal((current) => current ? { ...current, title: event.target.value } : current)} className="h-[40px] w-full rounded-[5px] border border-gray-300 px-3 text-sm" />
                </label>
            </FormModal>
            <FormModal open={lessonModal !== null} title={lessonModal?.lessonId ? 'Edit lesson' : 'Add lesson'} submitLabel="Save lesson" onSubmit={saveLesson} onClose={() => setLessonModal(null)}>
                <label className="block">
                    <span className="mb-1 block text-sm font-medium">Lesson title</span>
                    <input required value={lessonModal?.title ?? ''} onChange={(event) => setLessonModal((current) => current ? { ...current, title: event.target.value } : current)} className="h-[40px] w-full rounded-[5px] border border-gray-300 px-3 text-sm" />
                </label>
                <label className="block">
                    <span className="mb-1 block text-sm font-medium">Lesson content</span>
                    <textarea required rows={4} value={lessonModal?.content ?? ''} onChange={(event) => setLessonModal((current) => current ? { ...current, content: event.target.value } : current)} className="w-full rounded-[5px] border border-gray-300 px-3 py-2 text-sm" />
                </label>
                <div className="grid grid-cols-2 gap-3">
                    <label className="block">
                        <span className="mb-1 block text-sm font-medium">Video URL</span>
                        <input type="url" value={lessonModal?.videoUrl ?? ''} onChange={(event) => setLessonModal((current) => current ? { ...current, videoUrl: event.target.value } : current)} className="h-[40px] w-full rounded-[5px] border border-gray-300 px-3 text-sm" />
                    </label>
                    <label className="block">
                        <span className="mb-1 block text-sm font-medium">Duration (minutes)</span>
                        <input type="number" min="0" value={lessonModal?.durationMin ?? 0} onChange={(event) => setLessonModal((current) => current ? { ...current, durationMin: Math.max(Number(event.target.value) || 0, 0) } : current)} className="h-[40px] w-full rounded-[5px] border border-gray-300 px-3 text-sm" />
                    </label>
                </div>
            </FormModal>
            <FormModal open={sectionModal !== null} title={sectionModal?.id ? 'Edit section' : 'Add section'} submitLabel="Save section" onSubmit={saveSection} onClose={() => setSectionModal(null)}>
                <label className="block">
                    <span className="mb-1 block text-sm font-medium">Section title</span>
                    <input required value={sectionModal?.title ?? ''} onChange={(event) => setSectionModal((current) => current ? { ...current, title: event.target.value } : current)} className="h-[40px] w-full rounded-[5px] border border-gray-300 px-3 text-sm" />
                </label>
            </FormModal>
        </section>
    );
}
