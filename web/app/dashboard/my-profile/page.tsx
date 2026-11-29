'use client';

import { useEffect, useState } from "react";
import Link from "next/link";
import Navbar from "@/components/Navbar";
import { getProfile, type EnrolledCourseSummary } from "@/lib/user";
import type { AuthUser } from "@/types";

export default function MyProfile() {
    const [profile, setProfile] = useState<AuthUser | null>(null);
    const [isLoading, setIsLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const [courseSummary, setCourseSummary] = useState<EnrolledCourseSummary | null>(null);

    useEffect(() => {
        let isCurrent = true;

        async function loadProfile() {
            const token = localStorage.getItem("token");
            if (!token) {
                setError("Sign in to view your profile.");
                setIsLoading(false);
                return;
            }

            try {
                const currentProfile = await getProfile(token);
                if (isCurrent) {
                    setProfile(currentProfile.user);
                    setCourseSummary(currentProfile.summary);
                }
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

        void loadProfile();
        return () => {
            isCurrent = false;
        };
    }, []);

    return (
        <div>
            <Navbar />
            <div className="container mx-auto px-4 py-8 bg-[#F7F6F3]">
                <h2 className="px-8 text-xl font-bold">My Profile</h2>
                <div className="flex items-center mx-8">
                    {isLoading ? (
                        <p className="mt-4">Loading your profile...</p>
                    ) : error ? (
                        <div className="mt-4">
                            <p role="alert">{error}</p>
                            <Link href="/login" className="mt-2 inline-block text-blue-700 underline">
                                Sign in
                            </Link>
                        </div>
                    ) : profile ? (
                        <>
                            <div className="my-3 w-1/4">
                                <div className="w-full max-w-md rounded bg-white p-4 shadow">
                                    <div className="text-center my-3 space-y-2">
                                        <p className="text-2xl font-bold rounded-full bg-[#1712e3] text-white w-fit mx-auto p-6">
                                            {profile.name?.trim().split(/\s+/).slice(0, 2).map((word) => word[0]?.toUpperCase()).join("")}
                                        </p>
                                        <p className="text-lg font-bold">{profile.name}</p>
                                        <p>{profile.email}</p>
                                        <p className="bg-[#adabfd] text-[#1712e3] rounded-lg w-fit px-3 mx-auto">{profile.role}</p>
                                    </div>
                                    <ul>
                                        <li className="flex justify-between border-t py-2 border-gray-300">
                                            <span>Enrolled Courses</span><span>{courseSummary?.enrolledCourses}</span>
                                        </li>
                                        <li className="flex justify-between border-t py-2 border-gray-300">
                                            <span>Completed Courses</span><span>{courseSummary?.completedLessons}</span>
                                        </li>
                                    </ul>
                                </div>
                            </div>
                            <div className="w-3/4">
                                
                            </div>
                        </>
                    ) : null}
                </div>
            </div>
        </div>
    );
}