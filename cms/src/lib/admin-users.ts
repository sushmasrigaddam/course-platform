import type { AdminUser, AdminEnrollment } from '../types';

const apiBaseUrl = process.env.NEXT_PUBLIC_API_URL;

function getMessage(body: unknown): string | undefined {
    if (typeof body === 'object' && body !== null && 'message' in body && typeof (body as { message?: unknown }).message === 'string') {
        return (body as { message: string }).message;
    }
    return undefined;
}

async function requestJson(token: string, path: string, options: RequestInit = {}) {
    if (!apiBaseUrl) throw new Error('NEXT_PUBLIC_API_URL is not configured.');
    const response = await fetch(`${apiBaseUrl.replace(/\/+$/, '')}${path}`, {
        ...options,
        cache: 'no-store',
        headers: {
            Accept: 'application/json',
            Authorization: `Bearer ${token}`,
            ...(options.body ? { 'Content-Type': 'application/json' } : {}),
        },
    });
    const body = response.status === 204 ? null : await response.json().catch(() => null);
    if (!response.ok) throw new Error(getMessage(body) ?? `Request failed (${response.status}).`);
    return body;
}

export async function getAdminUsers(token: string): Promise<AdminUser[]> {
    const body = await requestJson(token, '/admin/users');
    return Array.isArray(body) ? body as AdminUser[] : [];
}

export async function createAdminUser(token: string, input: { name: string; email: string; password: string; role: string }) {
    return await requestJson(token, '/admin/users', { method: 'POST', body: JSON.stringify(input) });
}

export async function updateAdminUser(token: string, id: number, input: { name: string; email: string; role: string }) {
    return await requestJson(token, `/admin/users/${id}`, { method: 'PUT', body: JSON.stringify(input) });
}

export async function deleteAdminUser(token: string, id: number) {
    return await requestJson(token, `/admin/users/${id}`, { method: 'DELETE' });
}

export async function createAdminEnrollment(token: string, input: { userId: number; courseId: number; completedAt?: string | null }) {
    return await requestJson(token, '/admin/enrollments', { method: 'POST', body: JSON.stringify(input) });
}

export async function updateAdminEnrollment(token: string, id: number, input: { userId: number; courseId: number; completedAt?: string | null }) {
    return await requestJson(token, `/admin/enrollments/${id}`, { method: 'PUT', body: JSON.stringify(input) });
}

export async function deleteAdminEnrollment(token: string, id: number) {
    return await requestJson(token, `/admin/enrollments/${id}`, { method: 'DELETE' });
}
