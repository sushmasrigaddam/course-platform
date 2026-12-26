import type { AdminPermission, AdminRole } from '../types';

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

export async function getAdminRoles(token: string): Promise<AdminRole[]> {
    const body = await requestJson(token, '/admin/roles');
    return Array.isArray(body) ? body as AdminRole[] : [];
}

export async function createAdminRole(token: string, input: { name: string; description: string | null; permissions: string[] }) {
    return await requestJson(token, '/admin/roles', { method: 'POST', body: JSON.stringify(input) });
}

export async function updateAdminRole(token: string, id: number, input: { name?: string; description?: string | null; permissions?: string[] }) {
    return await requestJson(token, `/admin/roles/${id}`, { method: 'PUT', body: JSON.stringify(input) });
}

export async function deleteAdminRole(token: string, id: number) {
    return await requestJson(token, `/admin/roles/${id}`, { method: 'DELETE' });
}

export async function getAdminPermissions(token: string): Promise<AdminPermission[]> {
    const body = await requestJson(token, '/admin/permissions');
    return Array.isArray(body) ? body as AdminPermission[] : [];
}

export async function createAdminPermission(token: string, input: { key: string; description: string | null }) {
    return await requestJson(token, '/admin/permissions', { method: 'POST', body: JSON.stringify(input) });
}

export async function updateAdminPermission(token: string, id: number, input: { key?: string; description?: string | null }) {
    return await requestJson(token, `/admin/permissions/${id}`, { method: 'PUT', body: JSON.stringify(input) });
}

export async function deleteAdminPermission(token: string, id: number) {
    return await requestJson(token, `/admin/permissions/${id}`, { method: 'DELETE' });
}
