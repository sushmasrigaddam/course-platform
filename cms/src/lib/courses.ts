import type {
    AdminCourse,
    AdminCourseDetail,
    AdminCourseList,
    AdminLesson,
    AdminModule,
    CategorySummary,
    CourseInput,
} from '../types';

const apiBaseUrl = process.env.NEXT_PUBLIC_API_URL;

function isRecord(value: unknown): value is Record<string, unknown> {
    return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function getResponseMessage(body: unknown): string | undefined {
    return isRecord(body) && typeof body.message === 'string' ? body.message : undefined;
}

async function requestJson(token: string, path: string, options: RequestInit = {}) {
    if (!apiBaseUrl) throw new Error('NEXT_PUBLIC_API_URL is not configured.');
    if (!token) throw new Error('An authentication token is required.');

    const response = await fetch(`${apiBaseUrl.replace(/\/+$/, '')}${path}`, {
        ...options,
        cache: 'no-store',
        headers: {
            Accept: 'application/json',
            Authorization: `Bearer ${token}`,
            ...(options.body ? { 'Content-Type': 'application/json' } : {}),
        },
    });

    let body: unknown = null;
    if (response.status !== 204) {
        try {
            body = await response.json();
        } catch {
            throw new Error(`Course request failed (${response.status}).`);
        }
    }
    if (!response.ok) {
        throw new Error(getResponseMessage(body) ?? `Course request failed (${response.status}).`);
    }
    return body;
}

export async function getAdminCourses(
    token: string,
    page = 1,
    limit = 10,
    q = '',
    status = '',
    categoryId?: number,
): Promise<AdminCourseList> {
    const query = new URLSearchParams({ page: String(page), limit: String(limit) });
    if (q.trim()) query.set('q', q.trim());
    if (status) query.set('status', status);
    if (categoryId) query.set('categoryId', String(categoryId));
    const body = await requestJson(token, `/admin/courses?${query}`);
    if (
        !isRecord(body) ||
        !Array.isArray(body.items) ||
        typeof body.total !== 'number' ||
        typeof body.page !== 'number' ||
        typeof body.limit !== 'number' ||
        typeof body.totalPages !== 'number'
    ) {
        throw new Error('Courses API returned an unexpected response.');
    }
    return body as unknown as AdminCourseList;
}

export async function getAdminCategories(token: string): Promise<CategorySummary[]> {
    const body = await requestJson(token, '/admin/categories');
    if (!Array.isArray(body)) throw new Error('Categories API returned an unexpected response.');
    return body as CategorySummary[];
}

export async function createAdminCategory(token: string, input: { name: string; slug?: string }): Promise<CategorySummary> {
    const body = await requestJson(token, '/admin/categories', {
        method: 'POST',
        body: JSON.stringify(input),
    });
    if (!isRecord(body) || !isRecord(body.category)) throw new Error('Categories API returned an unexpected response.');
    return body.category as unknown as CategorySummary;
}

export async function updateAdminCategory(token: string, id: number, input: { name?: string; slug?: string }): Promise<CategorySummary> {
    const body = await requestJson(token, `/admin/categories/${id}`, {
        method: 'PUT',
        body: JSON.stringify(input),
    });
    if (!isRecord(body) || !isRecord(body.category)) throw new Error('Categories API returned an unexpected response.');
    return body.category as unknown as CategorySummary;
}

export async function deleteAdminCategory(token: string, id: number): Promise<void> {
    await requestJson(token, `/admin/categories/${id}`, { method: 'DELETE' });
}

export async function createAdminCourse(token: string, input: CourseInput): Promise<AdminCourse> {
    return await requestJson(token, '/admin/courses', {
        method: 'POST',
        body: JSON.stringify(input),
    }) as AdminCourse;
}

export async function updateAdminCourse(token: string, id: number, input: CourseInput): Promise<AdminCourse> {
    return await requestJson(token, `/admin/courses/${id}`, {
        method: 'PUT',
        body: JSON.stringify(input),
    }) as AdminCourse;
}

export async function updateAdminCourseStatus(
    token: string,
    id: number,
    status: 'DRAFT' | 'PUBLISHED',
): Promise<AdminCourse> {
    return await requestJson(token, `/admin/courses/${id}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status }),
    }) as AdminCourse;
}

export async function deleteAdminCourse(token: string, id: number): Promise<void> {
    await requestJson(token, `/admin/courses/${id}`, { method: 'DELETE' });
}

export async function getAdminCourse(token: string, id: number): Promise<AdminCourseDetail> {
    return await requestJson(token, `/admin/courses/${id}`) as AdminCourseDetail;
}

export async function getAdminUsers(token: string): Promise<Array<{ id: number; name: string; email: string; role: string }>> {
    const body = await requestJson(token, '/admin/users');
    if (!Array.isArray(body)) throw new Error('Users API returned an unexpected response.');
    return body as Array<{ id: number; name: string; email: string; role: string }>;
}

export async function getAdminModules(token: string, courseId: number): Promise<AdminModule[]> {
    const body = await requestJson(token, `/admin/courses/${courseId}/modules`);
    if (!Array.isArray(body)) throw new Error('Modules API returned an unexpected response.');
    return body as AdminModule[];
}

export async function createAdminModule(token: string, courseId: number, title: string, position: number): Promise<unknown> {
    return await requestJson(token, `/admin/courses/${courseId}/modules`, {
        method: 'POST',
        body: JSON.stringify({ title, position }),
    });
}

export async function updateAdminModule(token: string, id: number, title: string, position: number): Promise<unknown> {
    return await requestJson(token, `/admin/modules/${id}`, {
        method: 'PUT',
        body: JSON.stringify({ title, position }),
    });
}

export async function deleteAdminModule(token: string, id: number): Promise<void> {
    await requestJson(token, `/admin/modules/${id}`, { method: 'DELETE' });
}

export async function createAdminLesson(
    token: string,
    moduleId: number,
    input: { title: string; content: string; videoUrl: string | null; durationMin: number; position: number },
): Promise<AdminLesson> {
    return await requestJson(token, `/admin/modules/${moduleId}/lessons`, {
        method: 'POST',
        body: JSON.stringify(input),
    }) as AdminLesson;
}

export async function updateAdminLesson(
    token: string,
    lessonId: number,
    input: { title: string; content: string; videoUrl: string | null; durationMin: number; position: number },
): Promise<AdminLesson> {
    return await requestJson(token, `/admin/lessons/${lessonId}`, {
        method: 'PUT',
        body: JSON.stringify(input),
    }) as AdminLesson;
}

export async function deleteAdminLesson(token: string, lessonId: number): Promise<void> {
    await requestJson(token, `/admin/lessons/${lessonId}`, { method: 'DELETE' });
}

export async function createAdminSection(
    token: string,
    courseId: number,
    title: string,
    position: number,
): Promise<unknown> {
    return await requestJson(token, `/admin/courses/${courseId}/sections`, {
        method: 'POST',
        body: JSON.stringify({ title, position }),
    });
}

export async function updateAdminSection(
    token: string,
    sectionId: number,
    title: string,
    position: number,
): Promise<unknown> {
    return await requestJson(token, `/admin/sections/${sectionId}`, {
        method: 'PUT',
        body: JSON.stringify({ title, position }),
    });
}

export async function deleteAdminSection(token: string, sectionId: number): Promise<void> {
    await requestJson(token, `/admin/sections/${sectionId}`, { method: 'DELETE' });
}
