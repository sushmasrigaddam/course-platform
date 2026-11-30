'use client';

import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useEffect, useMemo, useState } from 'react';
import { getEnrolledCourse, learnLesson, markDeleteLesson, markLesson } from '@/lib/user';
import type { CourseLearningInfo } from '@/types';

type LessonEntry = {
    id: number;
    title: string;
    content: string;
    videoUrl: string | null;
    durationMin: number;
    moduleTitle: string;
    modulePosition: number;
    lessonPosition: number;
};

export default function LearnCourse() {
    const { slug } = useParams<{ slug: string }>();
    const [course, setCourse] = useState<CourseLearningInfo | null>(null);
    const [selectedLessonId, setSelectedLessonId] = useState<number | null>(null);
    const [error, setError] = useState<string | null>(null);
    const [isLoading, setIsLoading] = useState(true);
    const [isMarkingComplete, setIsMarkingComplete] = useState(false);

    useEffect(() => {
        let isCurrent = true;

        async function loadCourse() {
            try {
                const token = localStorage.getItem('token');
                if (!token) throw new Error('Sign in to view your courses.');

                const { courses } = await getEnrolledCourse(token);
                if (!isCurrent) return;

                const enrolledCourse = courses.find((item) => item.slug === slug);
                if (!enrolledCourse) throw new Error('Course not found in your enrollments.');

                const courseContent = await learnLesson(token, enrolledCourse.id);
                if (!isCurrent) return;

                setCourse(courseContent);
                setSelectedLessonId(
                    courseContent.modules.flatMap((module) => module.lessons)[0]?.id ?? null,
                );
            } catch (requestError) {
                if (isCurrent) {
                    setError(
                        requestError instanceof Error
                            ? requestError.message
                            : 'Unable to load this course.',
                    );
                }
            } finally {
                if (isCurrent) setIsLoading(false);
            }
        }

        void loadCourse();
        return () => {
            isCurrent = false;
        };
    }, [slug]);

    const lessons = useMemo<LessonEntry[]>(
        () => course?.modules.flatMap((module) =>
            module.lessons.map((lesson) => ({
                ...lesson,
                content: lesson.content ?? '',
                videoUrl: lesson.videoUrl ?? null,
                moduleTitle: module.title,
                modulePosition: module.position,
                lessonPosition: lesson.position,
            })),
        ) ?? [],
        [course],
    );
    const selectedIndex = lessons.findIndex((lesson) => lesson.id === selectedLessonId);
    const selectedLesson = selectedIndex >= 0 ? lessons[selectedIndex] : null;
    const completedLessonIds = new Set(course?.completedLessonIds ?? []);

    async function handleToggleCompletion() {
        if (!course || !selectedLesson) return;

        const token = localStorage.getItem('token');
        if (!token) {
            setError('Your session has expired. Sign in again to update your progress.');
            return;
        }

        setError(null);
        setIsMarkingComplete(true);
        try {
            const isCompleted = completedLessonIds.has(selectedLesson.id);
            if (isCompleted) {
                await markDeleteLesson(token, selectedLesson.id);
            } else {
                await markLesson(token, selectedLesson.id);
            }

            setCourse((currentCourse) => {
                if (!currentCourse) {
                    return currentCourse;
                }

                const nextCompletedLessonIds = isCompleted
                    ? currentCourse.completedLessonIds.filter((lessonId) => lessonId !== selectedLesson.id)
                    : currentCourse.completedLessonIds.includes(selectedLesson.id)
                        ? currentCourse.completedLessonIds
                        : [...currentCourse.completedLessonIds, selectedLesson.id];
                const completedLessons = nextCompletedLessonIds.length;
                return {
                    ...currentCourse,
                    completedLessonIds: nextCompletedLessonIds,
                    completedLessons,
                    progress: currentCourse.totalLessons
                        ? Math.round((completedLessons / currentCourse.totalLessons) * 100)
                        : 0,
                };
            });
        } catch (requestError) {
            setError(
                requestError instanceof Error
                    ? requestError.message
                    : 'Unable to update lesson progress.',
            );
        } finally {
            setIsMarkingComplete(false);
        }
    }

    if (isLoading) {
        return <main className="min-h-screen bg-[#f7f6f3] p-8">Loading course...</main>;
    }

    if (error && !course) {
        return (
            <main className="min-h-screen bg-[#f7f6f3] p-8">
                <p role="alert" className="text-red-700">{error}</p>
                <Link href="/dashboard" className="mt-4 inline-block text-indigo-700 underline">
                    Back to my dashboard
                </Link>
            </main>
        );
    }

    if (!course) return null;

    return (
        <main className="flex min-h-screen flex-col bg-[#f7f6f3] text-[#202124]">
            <header className="flex min-h-16 flex-wrap items-center gap-x-6 gap-y-2 border-b border-[#e5e3de] bg-white px-4 py-3 md:px-8">
                <Link href="/dashboard" className="shrink-0 text-sm font-medium text-gray-600 hover:text-indigo-700">
                    ← My Dashboard
                </Link>
                <h1 className="min-w-0 flex-1 truncate font-semibold">{course.title}</h1>
                <div className="flex items-center gap-4 text-sm text-gray-500">
                    <span className="whitespace-nowrap">
                        {course.completedLessons} of {course.totalLessons} lessons · {course.progress}%
                    </span>
                    <div
                        className="hidden h-2 w-32 overflow-hidden rounded-full bg-[#e6e3db] sm:block"
                        role="progressbar"
                        aria-label="Course progress"
                        aria-valuemin={0}
                        aria-valuemax={100}
                        aria-valuenow={course.progress}
                    >
                        <div
                            className="h-full rounded-full bg-indigo-600 transition-all"
                            style={{ width: `${course.progress}%` }}
                        />
                    </div>
                </div>
            </header>

            <div className="flex flex-1 flex-col md:min-h-0 md:flex-row">
                <aside className="w-full shrink-0 overflow-y-auto border-b border-[#e5e3de] bg-white p-4 md:min-h-[calc(100vh-4rem)] md:w-[290px] md:border-b-0 md:border-r">
                    {course.modules.map((module) => (
                        <section key={module.id} className="mb-5">
                            <h2 className="mb-2 border-b border-gray-100 pb-1 text-sm font-bold">
                                {module.position}. {module.title}
                            </h2>
                            <ul>
                                {module.lessons.map((lesson) => {
                                    const isCompleted = completedLessonIds.has(lesson.id);
                                    const isSelected = selectedLessonId === lesson.id;

                                    return (
                                        <li key={lesson.id}>
                                            <button
                                                type="button"
                                                onClick={() => setSelectedLessonId(lesson.id)}
                                                aria-current={isSelected ? 'step' : undefined}
                                                className={`mb-1 flex w-full items-center gap-3 rounded-lg px-2 py-2 text-left text-sm ${
                                                    isSelected
                                                        ? 'bg-[#e9e8fb] font-semibold'
                                                        : 'hover:bg-gray-50'
                                                }`}
                                            >
                                                <span
                                                    aria-hidden="true"
                                                    className={`flex h-[18px] w-[18px] shrink-0 items-center justify-center rounded-full border ${
                                                        isCompleted
                                                            ? 'border-emerald-700 bg-emerald-700 text-white'
                                                            : 'border-[#d6d3c8] text-transparent'
                                                    }`}
                                                >
                                                    {isCompleted ? '✓' : ''}
                                                </span>
                                                <span className="min-w-0 flex-1 leading-tight">{lesson.title}</span>
                                                <span className="shrink-0 text-xs font-normal text-gray-500">
                                                    {lesson.durationMin}m
                                                </span>
                                            </button>
                                        </li>
                                    );
                                })}
                            </ul>
                        </section>
                    ))}
                </aside>

                <section className="min-w-0 flex-1 px-5 py-7 md:px-10 md:py-8 lg:px-10">
                    {selectedLesson ? (
                        <div className="mx-auto max-w-5xl">
                            <p className="mb-2 text-sm text-gray-500">
                                Module {selectedLesson.modulePosition} · Lesson {selectedLesson.lessonPosition}
                            </p>
                            <h2 className="mb-5 text-3xl font-bold leading-tight md:text-4xl">
                                {selectedLesson.title}
                            </h2>

                            <div className="flex min-h-[260px] items-center justify-center overflow-hidden rounded-lg bg-[#17181c] text-white md:h-[min(32vw,420px)]">
                                {selectedLesson.videoUrl ? (
                                    <video
                                        key={selectedLesson.videoUrl}
                                        controls
                                        className="h-full max-h-[420px] w-full"
                                        src={selectedLesson.videoUrl}
                                    >
                                        Your browser does not support embedded video.
                                    </video>
                                ) : selectedLesson.content ? (
                                    <div className="max-h-[420px] w-full overflow-y-auto whitespace-pre-wrap p-6 leading-relaxed md:p-10">
                                        {selectedLesson.content}
                                    </div>
                                ) : (
                                    <p className="font-semibold">Lesson video / content</p>
                                )}
                            </div>

                            <p className="mt-4 text-gray-600">
                                {selectedLesson.content
                                    ? 'Review the lesson content above, then mark it complete.'
                                    : `${selectedLesson.durationMin} minute lesson`}
                            </p>
                            {error && <p className="mt-3 text-sm text-red-700" role="alert">{error}</p>}

                            <div className="mt-6 flex flex-wrap items-center justify-between gap-3">
                                <button
                                    type="button"
                                    onClick={() => setSelectedLessonId(lessons[selectedIndex - 1]?.id ?? null)}
                                    disabled={selectedIndex <= 0}
                                    className="rounded-md border border-[#dfddd6] bg-white px-4 py-2 text-sm font-medium hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-50"
                                >
                                    ← Previous
                                </button>
                                <button
                                    type="button"
                                    onClick={handleToggleCompletion}
                                    disabled={isMarkingComplete}
                                    className={`rounded-md px-5 py-2.5 text-sm font-semibold text-white disabled:cursor-not-allowed disabled:opacity-60 ${
                                        completedLessonIds.has(selectedLesson.id)
                                            ? 'bg-emerald-700 hover:bg-emerald-800'
                                            : 'bg-indigo-600 hover:bg-indigo-700'
                                    }`}
                                >
                                    {isMarkingComplete
                                        ? 'Saving...'
                                        : completedLessonIds.has(selectedLesson.id)
                                            ? 'Undo completion'
                                            : 'Mark as complete'}
                                </button>
                                <button
                                    type="button"
                                    onClick={() => setSelectedLessonId(lessons[selectedIndex + 1]?.id ?? null)}
                                    disabled={selectedIndex < 0 || selectedIndex >= lessons.length - 1}
                                    className="rounded-md border border-[#dfddd6] bg-white px-4 py-2 text-sm font-medium hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-50"
                                >
                                    Next lesson →
                                </button>
                            </div>
                        </div>
                    ) : (
                        <p>This course does not have any lessons yet.</p>
                    )}
                </section>
            </div>
        </main>
    );
}
