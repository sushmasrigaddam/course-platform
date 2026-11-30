'use client';

import { useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import Navbar from "@/components/Navbar";
import { useAuth } from "@/components/AuthProvider";
import { getProfile, updatePassword, updateProfile, deleteProfile } from "@/lib/user";
import type { AuthUser, EnrolledCourseSummary } from "@/types";

export default function MyProfile() {
    const { signIn, signOut } = useAuth();
    const [profile, setProfile] = useState<AuthUser | null>(null);
    const [isLoading, setIsLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const [courseSummary, setCourseSummary] = useState<EnrolledCourseSummary | null>(null);
    const [name, setName] = useState("");
    const [email, setEmail] = useState("");
    const [currentPassword, setCurrentPassword] = useState("");
    const [newPassword, setNewPassword] = useState("");
    const [actionError, setActionError] = useState<string | null>(null);
    const [actionMessage, setActionMessage] = useState<string | null>(null);
    const [activeAction, setActiveAction] = useState<"profile" | "password" | "delete" | null>(null);

    useEffect(() => {
        let isCurrent = true;

        void (async () => {
            try {
                const token = localStorage.getItem("token");
                if (!token) throw new Error("Sign in to view your profile.");

                const currentProfile = await getProfile(token);
                if (isCurrent) {
                    setProfile(currentProfile.user);
                    setCourseSummary(currentProfile.summary);
                    setName(currentProfile.user.name);
                    setEmail(currentProfile.user.email);
                }
            } catch (error) {
                if (isCurrent) {
                    setError(
                        error instanceof Error
                            ? error.message
                            : "Unable to load your profile."
                    );
                }
            } finally {
                if (isCurrent) setIsLoading(false);
            }
        })();
        return () => {
            isCurrent = false;
        };
    }, []);

    async function handleProfileSubmit(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();
        const token = localStorage.getItem("token");
        if (!token) {
            setActionError("Sign in to update your profile.");
            return;
        }

        setActiveAction("profile");
        setActionError(null);
        setActionMessage(null);
        try {
            const result = await updateProfile(token, name.trim(), email.trim());
            setProfile(result.user);
            setName(result.user.name);
            setEmail(result.user.email);
            signIn(result.user);
            setActionMessage(result.message);
        } catch (error) {
            setActionError(error instanceof Error ? error.message : "Unable to update your profile.");
        } finally {
            setActiveAction(null);
        }
    }

    async function handlePasswordSubmit(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();
        const token = localStorage.getItem("token");
        if (!token) {
            setActionError("Sign in to change your password.");
            return;
        }

        setActiveAction("password");
        setActionError(null);
        setActionMessage(null);
        try {
            setActionMessage(await updatePassword(token, currentPassword, newPassword));
            setCurrentPassword("");
            setNewPassword("");
        } catch (error) {
            setActionError(error instanceof Error ? error.message : "Unable to update your password.");
        } finally {
            setActiveAction(null);
        }
    }

    async function handleDeleteProfile() {
        if (!window.confirm("Delete your account and all associated enrollments? This cannot be undone.")) return;
        const token = localStorage.getItem("token");
        if (!token) {
            setActionError("Sign in to delete your account.");
            return;
        }

        setActiveAction("delete");
        setActionError(null);
        setActionMessage(null);
        try {
            await deleteProfile(token);
            signOut();
        } catch (error) {
            setActionError(error instanceof Error ? error.message : "Unable to delete your account.");
            setActiveAction(null);
        }
    }

    return (
        <div>
            <Navbar />
            <div className="container mx-auto px-4 py-8 bg-[#F7F6F3]">
                <h2 className="px-8 text-xl font-bold">My Profile</h2>
                <div className="flex mx-8">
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
                                            <span>Completed Lessons</span><span>{courseSummary?.completedLessons ?? 0}</span>
                                        </li>
                                        <li className="flex justify-between border-t py-2 border-gray-300">
                                            <span>In Progress</span><span>{courseSummary?.inProgressCourses ?? 0}</span>
                                        </li>
                                        <li className="flex justify-between border-t py-2 border-gray-300">
                                            <span>Completed Courses</span><span>{courseSummary?.completedCourses ?? 0}</span>
                                        </li>
                                    </ul>
                                </div>
                            </div>
                            <div className="w-3/4 flex flex-col p-5">
                                {actionError && <p className="mb-3 text-red-700" role="alert">{actionError}</p>}
                                {actionMessage && <p className="mb-3 text-green-700" role="status">{actionMessage}</p>}
                                <div className="w-full shadow rounded bg-white p-5 my-3">
                                    <p className="text-lg font-bold">Personal Details</p>
                                    <form onSubmit={handleProfileSubmit}>
                                        <label htmlFor="profile-name">Full Name</label>
                                        <input
                                            type="text"
                                            id="profile-name"
                                            name="name"
                                            value={name}
                                            onChange={(event) => setName(event.target.value)}
                                            minLength={2}
                                            required
                                            className="w-full px-4 py-2 border my-3 border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-[#3B38D0]"
                                            placeholder="Enter your name"
                                        />
                                        <label htmlFor="profile-email">Email</label>
                                        <input
                                            type="email"
                                            id="profile-email"
                                            name="email"
                                            value={email}
                                            onChange={(event) => setEmail(event.target.value)}
                                            required
                                            className="w-full px-4 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-[#3B38D0]"
                                            placeholder="Enter your email"
                                        />
                                        <div className="my-3 flex justify-end space-x-3">
                                            <button
                                                type="button"
                                                onClick={() => {
                                                    setName(profile.name);
                                                    setEmail(profile.email);
                                                }}
                                                className="bg-white border border-gray-300 text-gray-800 hover:bg-gray-50 px-4 py-2 rounded-md text-sm font-medium transition-colors"
                                            >
                                                Cancel
                                            </button>
                                            <button
                                                type="submit"
                                                disabled={activeAction !== null}
                                                className="bg-[#3B38D0] hover:bg-[#2F2CB0] text-white px-4 py-2 rounded-md text-sm font-medium transition-colors disabled:opacity-50"
                                            >
                                                {activeAction === "profile" ? "Saving..." : "Save Changes"}
                                            </button>
                                        </div>
                                    </form>
                                </div>
                                <div className="w-full shadow rounded bg-white p-5 my-3">
                                    <p className="text-lg font-bold">Change Password</p>
                                    <form onSubmit={handlePasswordSubmit}>
                                        <label htmlFor="current-password">Current Password</label>
                                        <input
                                            type="password"
                                            id="current-password"
                                            name="currentPassword"
                                            value={currentPassword}
                                            onChange={(event) => setCurrentPassword(event.target.value)}
                                            required
                                            className="w-full px-4 py-2 border my-3 border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-[#3B38D0]"
                                            autoComplete="current-password"
                                        />
                                        <label htmlFor="new-password">New Password</label>
                                        <input
                                            type="password"
                                            id="new-password"
                                            name="newPassword"
                                            value={newPassword}
                                            onChange={(event) => setNewPassword(event.target.value)}
                                            minLength={6}
                                            required
                                            className="w-full px-4 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-[#3B38D0]"
                                            autoComplete="new-password"
                                        />
                                        <div className="my-3 flex justify-end space-x-3">
                                            <button
                                                type="button"
                                                onClick={() => {
                                                    setCurrentPassword("");
                                                    setNewPassword("");
                                                }}
                                                className="bg-white border border-gray-300 text-gray-800 hover:bg-gray-50 px-4 py-2 rounded-md text-sm font-medium transition-colors"
                                            >
                                                Cancel
                                            </button>
                                            <button
                                                type="submit"
                                                disabled={activeAction !== null}
                                                className="bg-[#3B38D0] hover:bg-[#2F2CB0] text-white px-4 py-2 rounded-md text-sm font-medium transition-colors disabled:opacity-50"
                                            >
                                                {activeAction === "password" ? "Updating..." : "Update Password"}
                                            </button>
                                        </div>
                                    </form>
                                </div>
                                <div className="w-full shadow rounded bg-white p-5 my-3">
                                    <p className="text-red-700">Delete account</p>
                                    <p>This permanently removes your profile and enrollments</p>
                                    <button
                                        type="button"
                                        onClick={handleDeleteProfile}
                                        disabled={activeAction !== null}
                                        className="mt-3 border border-red-300 px-4 py-2 text-red-700 disabled:opacity-50"
                                    >
                                        {activeAction === "delete" ? "Deleting..." : "Delete my account"}
                                    </button>
                                </div>
                            </div>
                        </>
                    ) : null}
                </div>
            </div>
        </div>
    );
}