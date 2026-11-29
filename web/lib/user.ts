import type { AuthUser } from '../types';

const apiBaseUrl = process.env.NEXT_PUBLIC_API_URL;

function isRecord(value: unknown): value is Record<string, unknown> {
    return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isAuthUser(value: unknown): value is AuthUser {
    return (
        isRecord(value) &&
        typeof value.id === 'number' &&
        typeof value.name === 'string' &&
        typeof value.email === 'string' &&
        typeof value.role === 'string'
    );
}

export type EnrolledCourse = {
    id: number;
    title: string;
    slug: string;
    thumbnailUrl: string | null;
    level: string;
    category: { id: number; name: string; slug: string } | null;
    instructor: { name: string };
    totalLessons: number;
    completedLessons: number;
    progress: number;
}; 

export type EnrolledCourseSummary = {
    enrolledCourses: number;
    completedLessons: number;
    inProgressCourses: number;
    completedCourses: number;
};

export type EnrolledCoursesResponse = {
    courses: EnrolledCourse[];
    summary: EnrolledCourseSummary;
};

export type StudentProfileResponse = {
    user: AuthUser;
    summary: EnrolledCourseSummary;
};

function isEnrolledCourse(value: unknown): value is EnrolledCourse {
    return (
        isRecord(value) &&
        typeof value.id === 'number' &&
        typeof value.title === 'string' &&
        typeof value.slug === 'string' &&
        (typeof value.thumbnailUrl === 'string' || value.thumbnailUrl === null) &&
        typeof value.level === 'string' &&
        (value.category === null ||
            (isRecord(value.category) &&
                typeof value.category.id === 'number' &&
                typeof value.category.name === 'string' &&
                typeof value.category.slug === 'string')) &&
        isRecord(value.instructor) &&
        typeof value.instructor.name === 'string' &&
        typeof value.totalLessons === 'number' &&
        typeof value.completedLessons === 'number' &&
        typeof value.progress === 'number'
    );
}

function isEnrolledCourseSummary(value: unknown): value is EnrolledCourseSummary {
    return (
        isRecord(value) &&
        typeof value.enrolledCourses === 'number' &&
        typeof value.completedLessons === 'number' &&
        typeof value.inProgressCourses === 'number' &&
        typeof value.completedCourses === 'number'
    );
}

export async function getProfile(token: string): Promise<StudentProfileResponse> {
    if (!apiBaseUrl) {
        throw new Error('NEXT_PUBLIC_API_URL is not configured.');
    }
    if (!token) {
        throw new Error('An authentication token is required.');
    }

    const response = await fetch(`${apiBaseUrl.replace(/\/+$/, '')}/profile`, {
        headers: {
            Accept: 'application/json',
            Authorization: `Bearer ${token}`,
        },
    });
    let responseBody: unknown;
    try {
        responseBody = await response.json();
    } catch {
        throw new Error(`Profile API returned an invalid response (${response.status}).`);
    }

    if (!response.ok) {
        const message = isRecord(responseBody) && typeof responseBody.message === 'string'
            ? responseBody.message
            : `Profile request failed (${response.status}).`;
        throw new Error(message);
    }

    if (
        !isRecord(responseBody) ||
        !isAuthUser(responseBody.user) ||
        !isEnrolledCourseSummary(responseBody.summary)
    ) {
        throw new Error('Profile API returned an unexpected response.');
    }

    return { user: responseBody.user, summary: responseBody.summary };
}

export async function enrollCourse(token: string, courseId: number): Promise<string> {
    if (!apiBaseUrl) {
        throw new Error('NEXT_PUBLIC_API_URL is not configured.');
    }
    if (!token) {
        throw new Error('An authentication token is required.');
    }

    const response = await fetch(`${apiBaseUrl.replace(/\/+$/, '')}/courses/${courseId}/enroll`, {
        method: 'POST',
        headers: {
            Accept: 'application/json',
            Authorization: `Bearer ${token}`,
        },
    });
    let responseBody: unknown;
    try {
        responseBody = await response.json();
    } catch {
        throw new Error(`Enroll API returned an invalid response (${response.status}).`);
    }

    const responseMessage = isRecord(responseBody) && typeof responseBody.message === 'string'
        ? responseBody.message
        : undefined;

    if (!response.ok) {
        if (response.status === 409 && responseMessage?.toLowerCase().includes('already enrolled')) {
            return 'You are already enrolled in this course.';
        }
        throw new Error(responseMessage ?? `Enroll request failed (${response.status}).`);
    }

    if (!responseMessage) {
        throw new Error('Enroll API returned an unexpected response.');
    }

    return responseMessage;
}

export async function getEnrolledCourse(token: string): Promise<EnrolledCoursesResponse> {
    if (!apiBaseUrl) {
        throw new Error('NEXT_PUBLIC_API_URL is not configured.');
    }
    if (!token) {
        throw new Error('An authentication token is required.');
    }

    const response = await fetch(`${apiBaseUrl.replace(/\/+$/, '')}/my-courses`, {
        cache: 'no-store',
        headers: {
            Accept: 'application/json',
            Authorization: `Bearer ${token}`,
        },
    });

    let responseBody: unknown;
    try {
        responseBody = await response.json();
    } catch {
        throw new Error(`My courses API returned an invalid response (${response.status}).`);
    }

    if (!response.ok) {
        const message = isRecord(responseBody) && typeof responseBody.message === 'string'
            ? responseBody.message
            : `My courses request failed (${response.status}).`;
        throw new Error(message);
    }

    if (!isRecord(responseBody) || !Array.isArray(responseBody.courses)) {
        throw new Error('My courses API returned an unexpected response.');
    }

    const courses: EnrolledCourse[] = [];
    for (const course of responseBody.courses) {
        if (!isEnrolledCourse(course)) {
            throw new Error('My courses API returned an unexpected response.');
        }
        courses.push(course);
    }

    if (!isEnrolledCourseSummary(responseBody.summary)) {
        throw new Error('My courses API returned an unexpected response.');
    }

    return { courses, summary: responseBody.summary };
}
