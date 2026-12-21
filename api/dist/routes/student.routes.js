"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const client_1 = require("@prisma/client");
const zod_1 = require("zod");
const prisma_1 = require("../lib/prisma");
const auth_1 = require("../middleware/auth");
const validate_1 = require("../middleware/validate");
const asyncHandler_1 = require("../utils/asyncHandler");
const router = (0, express_1.Router)();
const idSchema = zod_1.z.coerce.number().int().positive();
function isDuplicateKey(error) {
    return error instanceof client_1.Prisma.PrismaClientKnownRequestError && error.code === 'P2002';
}
const profileSchema = zod_1.z
    .object({
    name: zod_1.z.string().min(2).optional(),
    email: zod_1.z.string().email().optional(),
})
    .refine((profile) => Object.keys(profile).length > 0, {
    message: 'Provide a name or email to update',
    path: ['name'],
});
const publicUser = (user) => ({
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role.name,
});
function getCourseSummary(enrollments, completedLessonIds) {
    const courseProgress = enrollments.map(({ course }) => {
        const lessonIds = course.modules.flatMap((module) => module.lessons.map((lesson) => lesson.id));
        const completedLessons = lessonIds.filter((lessonId) => completedLessonIds.has(lessonId)).length;
        return { totalLessons: lessonIds.length, completedLessons };
    });
    return {
        enrolledCourses: courseProgress.length,
        completedLessons: courseProgress.reduce((total, course) => total + course.completedLessons, 0),
        inProgressCourses: courseProgress.filter((course) => course.completedLessons > 0 && course.completedLessons < course.totalLessons).length,
        completedCourses: courseProgress.filter((course) => course.totalLessons > 0 && course.completedLessons === course.totalLessons).length,
    };
}
/**
 * @openapi
 * /profile:
 *   get:
 *     tags: [Student]
 *     summary: Get the current student's profile
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Student profile
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/StudentProfileResponse'
 *       401:
 *         description: Missing or invalid token
 *       403:
 *         description: Student role required
 *       404:
 *         description: User not found
 */
router.get('/profile', auth_1.authenticate, (0, auth_1.requireRole)('STUDENT'), (0, auth_1.requirePermission)('read:profile'), (0, asyncHandler_1.asyncHandler)(async (req, res) => {
    const userId = req.user.id;
    const [user, enrollments, progressRows] = await Promise.all([
        prisma_1.prisma.user.findUnique({ where: { id: userId }, include: { role: true } }),
        prisma_1.prisma.enrollment.findMany({
            where: { userId },
            select: {
                course: {
                    select: {
                        modules: {
                            select: { lessons: { select: { id: true } } },
                        },
                    },
                },
            },
        }),
        prisma_1.prisma.lessonProgress.findMany({
            where: { userId },
            select: { lessonId: true },
        }),
    ]);
    if (!user)
        return res.status(404).json({ message: 'User not found' });
    const summary = getCourseSummary(enrollments, new Set(progressRows.map(({ lessonId }) => lessonId)));
    res.json({ message: 'Profile retrieved successfully', user: publicUser(user), summary });
}));
/**
 * @openapi
 * /profile:
 *   put:
 *     tags: [Student]
 *     summary: Update the current student's name or email
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             $ref: '#/components/schemas/UpdateProfileInput'
 *     responses:
 *       200:
 *         description: Profile updated successfully
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/UserResponse'
 *       400:
 *         description: Invalid profile
 *       401:
 *         description: Missing or invalid token
 *       403:
 *         description: Student role required
 *       404:
 *         description: User not found
 *       409:
 *         description: Email is already registered
 */
router.put('/profile', auth_1.authenticate, (0, auth_1.requireRole)('STUDENT'), (0, auth_1.requirePermission)('update:profile'), (0, validate_1.validate)(profileSchema), (0, asyncHandler_1.asyncHandler)(async (req, res) => {
    const userId = req.user.id;
    const { name, email } = req.body;
    if (email) {
        const existing = await prisma_1.prisma.user.findUnique({ where: { email } });
        if (existing && existing.id !== userId) {
            return res.status(409).json({ message: 'Email is already registered' });
        }
    }
    try {
        const user = await prisma_1.prisma.user.update({
            where: { id: userId },
            data: { name, email },
            include: { role: true },
        });
        res.json({ message: 'Profile updated successfully', user: publicUser(user) });
    }
    catch (error) {
        if (isDuplicateKey(error))
            return res.status(409).json({ message: 'Email is already registered' });
        throw error;
    }
}));
/**
 * @openapi
 * /profile:
 *   delete:
 *     tags: [Student]
 *     summary: Delete the current student's account
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Account deleted successfully
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/MessageResponse'
 *       401:
 *         description: Missing or invalid token
 *       403:
 *         description: Student role required
 *       404:
 *         description: User not found
 *       409:
 *         description: Account cannot be deleted while it owns courses
 */
router.delete('/profile', auth_1.authenticate, (0, auth_1.requireRole)('STUDENT'), (0, auth_1.requirePermission)('delete:profile'), (0, asyncHandler_1.asyncHandler)(async (req, res) => {
    try {
        await prisma_1.prisma.user.delete({ where: { id: req.user.id } });
        res.json({ message: 'Account deleted successfully' });
    }
    catch (error) {
        if (error instanceof client_1.Prisma.PrismaClientKnownRequestError) {
            if (error.code === 'P2025')
                return res.status(404).json({ message: 'User not found' });
            if (error.code === 'P2003') {
                return res.status(409).json({ message: 'Cannot delete an account that owns courses' });
            }
        }
        throw error;
    }
}));
/**
 * @openapi
 * /courses/{courseId}/enroll:
 *   post:
 *     tags: [Student]
 *     summary: Enroll in a published course
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: courseId
 *         required: true
 *         schema:
 *           type: integer
 *     responses:
 *       201:
 *         description: Enrollment created
 *       400:
 *         description: Invalid course id
 *       401:
 *         description: Missing or invalid token
 *       403:
 *         description: Student role required
 *       404:
 *         description: Published course not found
 *       409:
 *         description: Already enrolled
 */
router.post('/courses/:courseId/enroll', auth_1.authenticate, (0, auth_1.requireRole)('STUDENT'), (0, auth_1.requirePermission)('create:enrollment'), (0, asyncHandler_1.asyncHandler)(async (req, res) => {
    const parsedId = idSchema.safeParse(req.params.courseId);
    if (!parsedId.success)
        return res.status(400).json({ message: 'Invalid course id' });
    const courseId = parsedId.data;
    const userId = req.user.id;
    const course = await prisma_1.prisma.course.findFirst({
        where: { id: courseId, status: 'PUBLISHED' },
        select: { id: true },
    });
    if (!course)
        return res.status(404).json({ message: 'Published course not found' });
    const existing = await prisma_1.prisma.enrollment.findUnique({
        where: { userId_courseId: { userId, courseId } },
        select: { id: true },
    });
    if (existing)
        return res.status(409).json({ message: 'You are already enrolled' });
    try {
        const enrollment = await prisma_1.prisma.enrollment.create({ data: { userId, courseId } });
        res.status(201).json({ message: 'Enrolled successfully', enrollment });
    }
    catch (error) {
        if (isDuplicateKey(error))
            return res.status(409).json({ message: 'You are already enrolled' });
        throw error;
    }
}));
/**
 * @openapi
 * /courses/{courseId}/enroll:
 *   delete:
 *     tags: [Student]
 *     summary: Leave an enrolled course
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: courseId
 *         required: true
 *         schema:
 *           type: integer
 *     responses:
 *       200:
 *         description: Course enrollment removed
 *       400:
 *         description: Invalid course id
 *       401:
 *         description: Missing or invalid token
 *       403:
 *         description: Student role required
 *       404:
 *         description: Enrollment not found
 */
router.delete('/courses/:courseId/enroll', auth_1.authenticate, (0, auth_1.requireRole)('STUDENT'), (0, auth_1.requirePermission)('delete:enrollment'), (0, asyncHandler_1.asyncHandler)(async (req, res) => {
    const parsedId = idSchema.safeParse(req.params.courseId);
    if (!parsedId.success)
        return res.status(400).json({ message: 'Invalid course id' });
    const enrollment = await prisma_1.prisma.enrollment.findUnique({
        where: { userId_courseId: { userId: req.user.id, courseId: parsedId.data } },
        select: { id: true },
    });
    if (!enrollment)
        return res.status(404).json({ message: 'Enrollment not found' });
    await prisma_1.prisma.enrollment.delete({ where: { id: enrollment.id } });
    res.json({ message: 'Course enrollment removed successfully' });
}));
/**
 * @openapi
 * /my-courses:
 *   get:
 *     tags: [Student]
 *     summary: List the current student's enrolled courses and progress
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Enrolled courses with course metadata, progress, and aggregate counts
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/StudentCourseList'
 *       401:
 *         description: Missing or invalid token
 *       403:
 *         description: Student role or read:enrollment permission required
 */
router.get('/my-courses', auth_1.authenticate, (0, auth_1.requireRole)('STUDENT'), (0, auth_1.requirePermission)('read:enrollment'), (0, asyncHandler_1.asyncHandler)(async (req, res) => {
    const enrollments = await prisma_1.prisma.enrollment.findMany({
        where: { userId: req.user.id },
        orderBy: { enrolledAt: 'desc' },
        include: {
            course: {
                include: {
                    category: true,
                    instructor: { select: { name: true } },
                    modules: { include: { lessons: { select: { id: true } } } },
                },
            },
        },
    });
    const progressRows = await prisma_1.prisma.lessonProgress.findMany({
        where: { userId: req.user.id },
        select: { lessonId: true },
    });
    const completedIds = new Set(progressRows.map((row) => row.lessonId));
    const courses = enrollments.map(({ course }) => {
        const lessonIds = course.modules.flatMap((module) => module.lessons.map((lesson) => lesson.id));
        const completedLessons = lessonIds.filter((lessonId) => completedIds.has(lessonId)).length;
        return {
            id: course.id,
            title: course.title,
            slug: course.slug,
            thumbnailUrl: course.thumbnailUrl,
            category: course.category,
            instructor: course.instructor,
            level: course.level,
            totalLessons: lessonIds.length,
            completedLessons,
            progress: lessonIds.length ? Math.round((completedLessons / lessonIds.length) * 100) : 0,
        };
    });
    const summary = getCourseSummary(enrollments, completedIds);
    res.json({ courses, summary });
}));
/**
 * @openapi
 * /courses/{courseId}/learn:
 *   get:
 *     tags: [Student]
 *     summary: Get full lesson content for an enrolled course
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: courseId
 *         required: true
 *         schema:
 *           type: integer
 *     responses:
 *       200:
 *         description: Course curriculum including full lesson content
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/CourseLearnResponse'
 *       400:
 *         description: Invalid course id
 *       401:
 *         description: Missing or invalid token
 *       403:
 *         description: Student role required or course not enrolled
 *       404:
 *         description: Course not found
 */
router.get('/courses/:courseId/learn', auth_1.authenticate, (0, auth_1.requireRole)('STUDENT'), (0, auth_1.requirePermission)('read:course'), (0, auth_1.requirePermission)('read:module'), (0, auth_1.requirePermission)('read:lesson'), (0, asyncHandler_1.asyncHandler)(async (req, res) => {
    const parsedId = idSchema.safeParse(req.params.courseId);
    if (!parsedId.success)
        return res.status(400).json({ message: 'Invalid course id' });
    const courseId = parsedId.data;
    const course = await prisma_1.prisma.course.findUnique({
        where: { id: courseId },
        include: {
            category: true,
            instructor: { select: { name: true } },
            sections: { orderBy: { position: 'asc' } },
            modules: {
                orderBy: { position: 'asc' },
                include: { lessons: { orderBy: { position: 'asc' } } },
            },
        },
    });
    if (!course)
        return res.status(404).json({ message: 'Course not found' });
    const enrollment = await prisma_1.prisma.enrollment.findUnique({
        where: { userId_courseId: { userId: req.user.id, courseId } },
        select: { id: true },
    });
    if (!enrollment)
        return res.status(403).json({ message: 'You are not enrolled in this course' });
    const lessonIds = course.modules.flatMap((module) => module.lessons.map((lesson) => lesson.id));
    const totalLessons = lessonIds.length;
    const completedLessonRows = await prisma_1.prisma.lessonProgress.findMany({
        where: {
            userId: req.user.id,
            lessonId: { in: lessonIds },
        },
        select: { lessonId: true },
    });
    const completedLessonIds = completedLessonRows.map(({ lessonId }) => lessonId);
    const completedLessons = completedLessonIds.length;
    const progress = totalLessons ? Math.round((completedLessons / totalLessons) * 100) : 0;
    res.json({ ...course, totalLessons, completedLessons, completedLessonIds, progress });
}));
/**
 * @openapi
 * /courses/{courseId}/sections:
 *   get:
 *     tags: [Student]
 *     summary: List sections in an enrolled course
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: courseId
 *         required: true
 *         schema:
 *           type: integer
 *     responses:
 *       200:
 *         description: Sections ordered by position
 *         content:
 *           application/json:
 *             schema:
 *               type: array
 *               items:
 *                 $ref: '#/components/schemas/Section'
 *       400:
 *         description: Invalid course id
 *       401:
 *         description: Missing or invalid token
 *       403:
 *         description: Student role required or course not enrolled
 *       404:
 *         description: Course not found
 */
router.get('/courses/:courseId/sections', auth_1.authenticate, (0, auth_1.requireRole)('STUDENT'), (0, auth_1.requirePermission)('read:module'), (0, asyncHandler_1.asyncHandler)(async (req, res) => {
    const parsedId = idSchema.safeParse(req.params.courseId);
    if (!parsedId.success)
        return res.status(400).json({ message: 'Invalid course id' });
    const courseId = parsedId.data;
    const course = await prisma_1.prisma.course.findUnique({ where: { id: courseId }, select: { id: true } });
    if (!course)
        return res.status(404).json({ message: 'Course not found' });
    const enrollment = await prisma_1.prisma.enrollment.findUnique({
        where: { userId_courseId: { userId: req.user.id, courseId } },
        select: { id: true },
    });
    if (!enrollment)
        return res.status(403).json({ message: 'You are not enrolled in this course' });
    const sections = await prisma_1.prisma.section.findMany({ where: { courseId }, orderBy: { position: 'asc' } });
    res.json(sections);
}));
/**
 * @openapi
 * /lessons/{lessonId}/complete:
 *   post:
 *     tags: [Student]
 *     summary: Mark an enrolled course lesson complete
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: lessonId
 *         required: true
 *         schema:
 *           type: integer
 *     responses:
 *       200:
 *         description: Lesson marked complete
 *       400:
 *         description: Invalid lesson id
 *       401:
 *         description: Missing or invalid token
 *       403:
 *         description: Student role required or course not enrolled
 *       404:
 *         description: Lesson not found
 */
router.post('/lessons/:lessonId/complete', auth_1.authenticate, (0, auth_1.requireRole)('STUDENT'), (0, auth_1.requirePermission)('complete:lesson'), (0, asyncHandler_1.asyncHandler)(async (req, res) => {
    const parsedId = idSchema.safeParse(req.params.lessonId);
    if (!parsedId.success)
        return res.status(400).json({ message: 'Invalid lesson id' });
    const lessonId = parsedId.data;
    const lesson = await prisma_1.prisma.lesson.findUnique({
        where: { id: lessonId },
        select: { id: true, module: { select: { courseId: true } } },
    });
    if (!lesson)
        return res.status(404).json({ message: 'Lesson not found' });
    const enrollment = await prisma_1.prisma.enrollment.findUnique({
        where: { userId_courseId: { userId: req.user.id, courseId: lesson.module.courseId } },
        select: { id: true },
    });
    if (!enrollment)
        return res.status(403).json({ message: 'You are not enrolled in this course' });
    await prisma_1.prisma.lessonProgress.upsert({
        where: { userId_lessonId: { userId: req.user.id, lessonId } },
        update: {},
        create: { userId: req.user.id, lessonId },
    });
    res.json({ message: 'Lesson marked complete' });
}));
/**
 * @openapi
 * /lessons/{lessonId}/complete:
 *   delete:
 *     tags: [Student]
 *     summary: Undo lesson completion
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: lessonId
 *         required: true
 *         schema:
 *           type: integer
 *     responses:
 *       200:
 *         description: Lesson completion removed
 *       400:
 *         description: Invalid lesson id
 *       401:
 *         description: Missing or invalid token
 *       403:
 *         description: Student role required or course not enrolled
 *       404:
 *         description: Lesson or completion record not found
 */
router.delete('/lessons/:lessonId/complete', auth_1.authenticate, (0, auth_1.requireRole)('STUDENT'), (0, auth_1.requirePermission)('uncomplete:lesson'), (0, asyncHandler_1.asyncHandler)(async (req, res) => {
    const parsedId = idSchema.safeParse(req.params.lessonId);
    if (!parsedId.success)
        return res.status(400).json({ message: 'Invalid lesson id' });
    const lessonId = parsedId.data;
    const lesson = await prisma_1.prisma.lesson.findUnique({
        where: { id: lessonId },
        select: { id: true, module: { select: { courseId: true } } },
    });
    if (!lesson)
        return res.status(404).json({ message: 'Lesson not found' });
    const enrollment = await prisma_1.prisma.enrollment.findUnique({
        where: { userId_courseId: { userId: req.user.id, courseId: lesson.module.courseId } },
        select: { id: true },
    });
    if (!enrollment)
        return res.status(403).json({ message: 'You are not enrolled in this course' });
    const removed = await prisma_1.prisma.lessonProgress.deleteMany({
        where: { userId: req.user.id, lessonId },
    });
    if (!removed.count)
        return res.status(404).json({ message: 'Lesson completion not found' });
    res.json({ message: 'Lesson completion removed successfully' });
}));
exports.default = router;
