import type {
    AuthUser,
    CourseInfo,
    CourseLearningInfo,
    EnrolledCourse,
    EnrolledCourseSummary,
    EnrolledCoursesResponse,
    StudentProfileResponse,
} from '../types';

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

function isCourseSection(value: unknown): value is CourseInfo['sections'][number] {
    return (
        isRecord(value) &&
        typeof value.id === 'number' &&
        typeof value.title === 'string' &&
        typeof value.position === 'number' &&
        typeof value.courseId === 'number'
    );
}

function isCourseLesson(value: unknown): value is CourseInfo['modules'][number]['lessons'][number] {
    return (
        isRecord(value) &&
        typeof value.id === 'number' &&
        typeof value.title === 'string' &&
        typeof value.durationMin === 'number' &&
        typeof value.position === 'number' &&
        typeof value.content === 'string' &&
        (typeof value.videoUrl === 'string' || value.videoUrl === null)
    );
}

function isCourseModule(value: unknown): value is CourseInfo['modules'][number] {
    return (
        isRecord(value) &&
        typeof value.id === 'number' &&
        typeof value.title === 'string' &&
        typeof value.position === 'number' &&
        typeof value.courseId === 'number' &&
        Array.isArray(value.lessons) &&
        value.lessons.every(isCourseLesson)
    );
}

function isCourseInfo(value: unknown): value is CourseInfo {
    return (
        isRecord(value) &&
        typeof value.id === 'number' &&
        typeof value.title === 'string' &&
        typeof value.slug === 'string' &&
        typeof value.description === 'string' &&
        typeof value.level === 'string' &&
        (typeof value.price === 'number' || typeof value.price === 'string') &&
        (typeof value.thumbnailUrl === 'string' || value.thumbnailUrl === null) &&
        (value.status === 'DRAFT' || value.status === 'PUBLISHED') &&
        (typeof value.categoryId === 'number' || value.categoryId === null) &&
        typeof value.instructorId === 'number' &&
        typeof value.createdAt === 'string' &&
        typeof value.updatedAt === 'string' &&
        (value.category === null ||
            (isRecord(value.category) &&
                typeof value.category.id === 'number' &&
                typeof value.category.name === 'string' &&
                typeof value.category.slug === 'string')) &&
        isRecord(value.instructor) &&
        typeof value.instructor.name === 'string' &&
        Array.isArray(value.sections) &&
        value.sections.every(isCourseSection) &&
        Array.isArray(value.modules) &&
        value.modules.every(isCourseModule)
    );
}

function isCourseLearningInfo(value: unknown): value is CourseLearningInfo {
    if (!isRecord(value)) return false;
    if (
        typeof value.totalLessons !== 'number' ||
        typeof value.completedLessons !== 'number' ||
        typeof value.progress !== 'number' ||
        !Array.isArray(value.completedLessonIds) ||
        !value.completedLessonIds.every((lessonId) => typeof lessonId === 'number')
    ) return false;
    return isCourseInfo(value);
}

async function requestJson(
    token: string,
    path: string,
    endpoint: string,
    options: Pick<RequestInit, 'method' | 'cache' | 'body'> = {},
) {
    if (!apiBaseUrl) {
        throw new Error('NEXT_PUBLIC_API_URL is not configured.');
    }
    if (!token) {
        throw new Error('An authentication token is required.');
    }

    const response = await fetch(`${apiBaseUrl.replace(/\/+$/, '')}${path}`, {
        ...options,
        headers: {
            Accept: 'application/json',
            Authorization: `Bearer ${token}`,
            ...(options.body ? { 'Content-Type': 'application/json' } : {}),
        },
    });
    let body: unknown;
    try {
        body = await response.json();
    } catch {
        throw new Error(`${endpoint} API returned an invalid response (${response.status}).`);
    }

    return { response, body };
}

function getResponseMessage(body: unknown): string | undefined {
    return isRecord(body) && typeof body.message === 'string' ? body.message : undefined;
}

export async function getProfile(token: string): Promise<StudentProfileResponse> {
    const { response, body } = await requestJson(token, '/profile', 'Profile');

    if (!response.ok) {
        throw new Error(getResponseMessage(body) ?? `Profile request failed (${response.status}).`);
    }

    if (
        !isRecord(body) ||
        typeof body.message !== 'string' ||
        !isAuthUser(body.user) ||
        !isEnrolledCourseSummary(body.summary)
    ) {
        throw new Error('Profile API returned an unexpected response.');
    }

    return { message: body.message, user: body.user, summary: body.summary };
}

export async function updateProfile(
    token: string,
    name: string,
    email: string,
): Promise<{ message: string; user: AuthUser }> {
    const { response, body } = await requestJson(token, '/profile', 'Update profile', {
        method: 'PUT',
        body: JSON.stringify({ name, email }),
    });

    if (!response.ok) {
        throw new Error(getResponseMessage(body) ?? `Profile update failed (${response.status}).`);
    }

    if (!isRecord(body) || typeof body.message !== 'string' || !isAuthUser(body.user)) {
        throw new Error('Profile update API returned an unexpected response.');
    }

    return { message: body.message, user: body.user };
}

export async function enrollCourse(token: string, courseId: number): Promise<string> {
    const { response, body } = await requestJson(
        token,
        `/courses/${courseId}/enroll`,
        'Enroll',
        { method: 'POST' },
    );
    const responseMessage = getResponseMessage(body);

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
    const { response, body } = await requestJson(token, '/my-courses', 'My courses', {
        cache: 'no-store',
    });

    if (!response.ok) {
        throw new Error(getResponseMessage(body) ?? `My courses request failed (${response.status}).`);
    }

    if (!isRecord(body) || !Array.isArray(body.courses)) {
        throw new Error('My courses API returned an unexpected response.');
    }

    const courses: EnrolledCourse[] = [];
    for (const course of body.courses) {
        if (!isEnrolledCourse(course)) {
            throw new Error('My courses API returned an unexpected response.');
        }
        courses.push(course);
    }

    if (!isEnrolledCourseSummary(body.summary)) {
        throw new Error('My courses API returned an unexpected response.');
    }

    return { courses, summary: body.summary };
}

export async function updatePassword(token: string, currentPassword: string, newPassword: string): Promise<string> {
    const { response, body } = await requestJson(
        token,
        '/auth/change-password',
        'Update Password',
        {
            method: 'POST',
            body: JSON.stringify({ currentPassword, newPassword }),
        },
    );
    const responseMessage = getResponseMessage(body);

    if (!response.ok) {
        throw new Error(responseMessage ?? `Password update failed (${response.status}).`);
    }

    if (!responseMessage) {
        throw new Error('Password update API returned an unexpected response.');
    }

    return responseMessage;

}

export async function deleteProfile(token: string): Promise<string> {
    const { response, body } = await requestJson(token, '/profile', 'Delete profile', {
        method: 'DELETE',
    });

    if (!response.ok) {
        throw new Error(getResponseMessage(body) ?? `Profile deletion failed (${response.status}).`);
    }

    const message = getResponseMessage(body);
    if (!message) {
        throw new Error('Profile deletion API returned an unexpected response.');
    }

    return message;
}

export async function learnLesson(token: string, courseId: number): Promise<CourseLearningInfo> {
    const { response, body } = await requestJson(token, `/courses/${courseId}/learn`, 'Course content');
    if (!response.ok) {
        throw new Error(getResponseMessage(body) ?? `Course content request failed (${response.status}).`);
    }

    if (!isCourseLearningInfo(body)) {
        throw new Error('Course content API returned an unexpected response.');
    }

    return body;
}

export async function markLesson(token: string, lessonId: number): Promise<string> {
    const { response, body } = await requestJson(
        token,
        `/lessons/${lessonId}/complete`,
        'Mark lesson complete',
        { method: 'POST' },
    );
    const responseMessage = getResponseMessage(body);

    if (!response.ok) {
        throw new Error(responseMessage ?? `Mark lesson complete failed (${response.status}).`);
    }

    if (!responseMessage) {
        throw new Error('Mark lesson complete API returned an unexpected response.');
    }

    return responseMessage;
}
export async function markDeleteLesson(token: string, lessonId: number): Promise<string> {
    const { response, body } = await requestJson(
        token,
        `/lessons/${lessonId}/complete`,
        'Undo lesson completion',
        { method: 'DELETE' },
    );
    const responseMessage = getResponseMessage(body);

    if (!response.ok) {
        throw new Error(responseMessage ?? `Undo lesson completion failed (${response.status}).`);
    }

    if (!responseMessage) {
        throw new Error('Undo lesson completion API returned an unexpected response.');
    }

    return responseMessage;
}
