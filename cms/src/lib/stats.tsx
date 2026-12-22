import type { AdminEnrollmentList, Stats } from '../types';

const apiBaseUrl = process.env.NEXT_PUBLIC_API_URL;

function isRecord(value: unknown): value is Record<string, unknown> {
    return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isStats(value: unknown): value is Stats {
    if (!isRecord(value)) return false;
    if (
        typeof value.courses !== 'number' ||
        typeof value.published !== 'number' ||
        typeof value.drafts !== 'number' ||
        typeof value.students !== 'number' ||
        typeof value.enrollments !== 'number' ||
        !Array.isArray(value.usersByRole) ||
        !value.usersByRole.every(
            (item) => isRecord(item) && typeof item.role === 'string' && typeof item.count === 'number',
        ) ||
        !Array.isArray(value.usersByCourse) ||
        !value.usersByCourse.every(
            (item) => isRecord(item) && typeof item.course === 'string' && typeof item.count === 'number',
        )
    ) {
        return false;
    }
    return true;
}

function getResponseMessage(body: unknown): string | undefined {
    return isRecord(body) && typeof body.message === 'string' ? body.message : undefined;
}

export async function getStats(token: string): Promise<Stats> {
    if (!apiBaseUrl) {
        throw new Error('NEXT_PUBLIC_API_URL is not configured.');
    }
    if (!token) {
        throw new Error('An authentication token is required.');
    }

    const response = await fetch(`${apiBaseUrl.replace(/\/+$/, '')}/admin/stats`, {
        headers: {
            Accept: 'application/json',
            Authorization: `Bearer ${token}`,
        },
        cache: 'no-store',
    });

    let body: unknown;
    try {
        body = await response.json();
    } catch {
        throw new Error(`Stats request failed (${response.status}).`);
    }

    if (!response.ok) {
        throw new Error(getResponseMessage(body) ?? `Stats request failed (${response.status}).`);
    }
    if (!isStats(body)) {
        throw new Error('Stats API returned an unexpected response.');
    }

    return body;
}

function isAdminEnrollmentList(value: unknown): value is AdminEnrollmentList {
    if (
        !isRecord(value) ||
        typeof value.total !== 'number' ||
        typeof value.page !== 'number' ||
        typeof value.limit !== 'number' ||
        typeof value.totalPages !== 'number' ||
        !Array.isArray(value.enrollments)
    ) {
        return false;
    }

    return value.enrollments.every((item) => {
        if (!isRecord(item) || !isRecord(item.user) || !isRecord(item.course)) return false;
        return (
            typeof item.id === 'number' &&
            typeof item.userId === 'number' &&
            typeof item.courseId === 'number' &&
            typeof item.enrolledAt === 'string' &&
            (typeof item.completedAt === 'string' || item.completedAt === null) &&
            typeof item.user.id === 'number' &&
            typeof item.user.name === 'string' &&
            typeof item.user.email === 'string' &&
            typeof item.user.role === 'string' &&
            typeof item.course.id === 'number' &&
            typeof item.course.title === 'string' &&
            typeof item.course.slug === 'string'
        );
    });
}

export async function getAdminEnrollments(
    token: string,
    page = 1,
    limit = 10,
): Promise<AdminEnrollmentList> {
    if (!apiBaseUrl) throw new Error('NEXT_PUBLIC_API_URL is not configured.');
    if (!token) throw new Error('An authentication token is required.');

    const query = new URLSearchParams({ page: String(page), limit: String(limit) });
    const response = await fetch(`${apiBaseUrl.replace(/\/+$/, '')}/admin/enrollments?${query}`, {
        headers: {
            Accept: 'application/json',
            Authorization: `Bearer ${token}`,
        },
        cache: 'no-store',
    });

    let body: unknown;
    try {
        body = await response.json();
    } catch {
        throw new Error(`Enrollments request failed (${response.status}).`);
    }

    if (!response.ok) {
        throw new Error(getResponseMessage(body) ?? `Enrollments request failed (${response.status}).`);
    }
    if (!isAdminEnrollmentList(body)) {
        throw new Error('Enrollments API returned an unexpected response.');
    }

    return body;
}
