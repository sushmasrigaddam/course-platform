import type { Stats } from '../types';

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
