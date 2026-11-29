'use client';

import { useEffect, useState } from "react";
import Navbar from "@/components/Navbar";
import { useAuth } from "@/components/AuthProvider";
import {
    getEnrolledCourse,
    getProfile,
    type EnrolledCourse,
    type EnrolledCourseSummary,
} from "@/lib/user";
import type { AuthUser } from "@/types";
import { CourseCard } from "@/components/CourseCard";

export default function Dashboard() {
    const { user } = useAuth();
    const [profile, setProfile] = useState<AuthUser | null>(null);
    const [isLoading, setIsLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const [enrolledCourses, setEnrolledCourses] = useState<EnrolledCourse[]>([]);
    const [courseSummary, setCourseSummary] = useState<EnrolledCourseSummary | null>(null);
    const [areCoursesLoading, setAreCoursesLoading] = useState(true);
    const [coursesError, setCoursesError] = useState<string | null>(null);

    useEffect(() => {
        let isCurrent = true;

        const token = localStorage.getItem("token");
        if (!token) {
            setError("Sign in to view your profile.");
            setIsLoading(false);
            setCoursesError("Sign in to view your courses.");
            setAreCoursesLoading(false);
            return () => {
                isCurrent = false;
            };
        }

        const accessToken = token;

        async function loadProfile() {
            try {
                const currentProfile = await getProfile(accessToken);
                if (isCurrent) setProfile(currentProfile.user);
            } catch (requestError) {
                if (isCurrent) {
                    setError(
                        requestError instanceof Error
                            ? requestError.message
                            : "Unable to load your profile."
                    );
                }
            } finally {
                if (isCurrent) setIsLoading(false);
            }
        }

        async function loadEnrolledCourses() {
            try {
                const result = await getEnrolledCourse(accessToken);
                if (isCurrent) {
                    setEnrolledCourses(result.courses);
                    setCourseSummary(result.summary);
                }
            } catch (requestError) {
                if (isCurrent) {
                    setCoursesError(
                        requestError instanceof Error
                            ? requestError.message
                            : "Unable to load your courses."
                    );
                }
            } finally {
                if (isCurrent) setAreCoursesLoading(false);
            }
        }

        void Promise.all([loadProfile(), loadEnrolledCourses()]);
        return () => {
            isCurrent = false;
        };
    }, []);

    return (
        <div>
            <Navbar />
            <main className="container mx-auto p-4">
                <h2 className="text-2xl font-bold">Welcome back, {profile?.name ?? user?.name}</h2>
                {isLoading ? (
                    <p className="mt-2">Loading your profile...</p>
                ) : error ? (
                    <p className="mt-2" role="alert">{error}</p>
                ) : null}
                <p>Pick up where you left off</p>
                {courseSummary && (
                    <div className="mb-4 flex flex-warp space-x-6 my-3">
                        <div className="rounded-lg bg-white p-5 shadow-sm w-48">
                            <p className=" text-gray-400">Enrolled Courses</p>
                            <strong className="text-black font-bold text-3xl">{courseSummary.enrolledCourses}</strong>
                        </div>
                        <div className="rounded-lg bg-white p-5 shadow-sm w-48">
                            <p className=" text-gray-400">Lessons</p>
                            <strong className="text-black font-bold text-3xl">{courseSummary.completedLessons}</strong>
                        </div>
                        <div className="rounded-lg bg-white p-5 shadow-sm w-48">
                            <p className=" text-gray-400">In progress</p>
                            <strong className="text-black font-bold text-3xl">{courseSummary.inProgressCourses}</strong>
                        </div>
                        <div className="rounded-lg bg-white p-5 shadow-sm w-48">
                            <p className=" text-gray-400">Courses</p>
                            <strong className="text-black font-bold text-3xl">{courseSummary.completedCourses}</strong>
                        </div>
                    </div>
                )}
                <section className="mt-6">
                    <h3 className="mb-3 text-xl font-semibold">My courses</h3>
                    {areCoursesLoading ? (
                        <p>Loading your courses...</p>
                    ) : coursesError ? (
                        <p role="alert">{coursesError}</p>
                    ) : enrolledCourses.length ? (
                        <>
                            <div className="grid grid-cols-1 gap-4 py-4 sm:grid-cols-2 md:grid-cols-3">
                                {enrolledCourses.map((course) => (
                                    <CourseCard key={course.id} course={course} showPrice={false} showProgress />
                                ))}
                            </div>
                        </>
                    ) : (
                        <p>You are not enrolled in any courses yet.</p>
                    )}
                </section>
            </main>
        </div>
    );
}