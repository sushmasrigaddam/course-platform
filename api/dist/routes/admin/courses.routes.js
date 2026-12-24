"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const zod_1 = require("zod");
const prisma_1 = require("../../lib/prisma");
const auth_1 = require("../../middleware/auth");
const validate_1 = require("../../middleware/validate");
const asyncHandler_1 = require("../../utils/asyncHandler");
const slugify_1 = require("../../utils/slugify");
const router = (0, express_1.Router)();
const thumbnailUrlSchema = zod_1.z.union([
    zod_1.z.string().url(),
    zod_1.z.string().regex(/^\/course-images\/[A-Za-z0-9][A-Za-z0-9._-]*$/),
]);
const courseSchema = zod_1.z.object({
    title: zod_1.z.string().min(3),
    description: zod_1.z.string().min(10),
    level: zod_1.z.enum(['Beginner', 'Intermediate', 'Advanced']),
    price: zod_1.z.number().min(0),
    thumbnailUrl: thumbnailUrlSchema.nullable(),
    categoryId: zod_1.z.number().int().nullable(),
    status: zod_1.z.enum(['DRAFT', 'PUBLISHED']),
    instructorId: zod_1.z.number().int().positive().optional(),
});
const statusSchema = zod_1.z.object({ status: zod_1.z.enum(['DRAFT', 'PUBLISHED']) });
const sectionSchema = zod_1.z.object({
    title: zod_1.z.string().min(1),
    position: zod_1.z.number().int().positive(),
});
// Finds the course and checks the user may edit it. Admins can edit all; instructors only their own.
async function getEditableCourse(req, res) {
    const courseId = Number(req.params.id);
    if (!Number.isInteger(courseId) || courseId < 1) {
        res.status(400).json({ message: 'Invalid course id' });
        return null;
    }
    const course = await prisma_1.prisma.course.findUnique({
        where: { id: courseId },
        include: {
            category: true,
            instructor: { select: { id: true, name: true, email: true } },
            sections: { orderBy: { position: 'asc' } },
            modules: {
                orderBy: { position: 'asc' },
                include: { lessons: { orderBy: { position: 'asc' } } },
            },
        },
    });
    if (!course) {
        res.status(404).json({ message: 'Course not found' });
        return null;
    }
    if (req.user.role !== 'ADMIN' && course.instructorId !== req.user.id) {
        res.status(403).json({ message: 'This is not your course' });
        return null;
    }
    return course;
}
/**
 * @openapi
 * /admin/courses:
 *   get:
 *     tags: [Admin - Courses]
 *     summary: List manageable courses
 *     description: Administrators see all courses; instructors see only their own.
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Courses with categories and enrollment counts
 *         content:
 *           application/json:
 *             schema:
 *               type: array
 *               items:
 *                 $ref: '#/components/schemas/CourseRecord'
 *       401:
 *         description: Missing or invalid token
 *       403:
 *         description: Admin or instructor role required
 */
router.get('/courses', (0, auth_1.requirePermission)('read:course'), (0, asyncHandler_1.asyncHandler)(async (req, res) => {
    const page = Math.max(Number(req.query.page) || 1, 1);
    const limit = Math.min(Math.max(Number(req.query.limit) || 10, 1), 50);
    const q = String(req.query.q || '').trim();
    const status = String(req.query.status || '').trim().toUpperCase();
    const categoryId = req.query.categoryId ? Number(req.query.categoryId) : undefined;
    const where = req.user.role === 'ADMIN' ? {} : { instructorId: req.user.id };
    if (q)
        where.title = { contains: q };
    if (status === 'DRAFT' || status === 'PUBLISHED')
        where.status = status;
    if (categoryId !== undefined && Number.isInteger(categoryId) && categoryId > 0) {
        where.categoryId = categoryId;
    }
    const [items, total] = await Promise.all([
        prisma_1.prisma.course.findMany({
            where,
            skip: (page - 1) * limit,
            take: limit,
            orderBy: { updatedAt: 'desc' },
            include: {
                category: true,
                instructor: { select: { id: true, name: true, email: true } },
                _count: { select: { enrollments: true, modules: true } },
            },
        }),
        prisma_1.prisma.course.count({ where }),
    ]);
    res.json({ items, total, page, limit, totalPages: Math.ceil(total / limit) });
}));
/**
 * @openapi
 * /admin/courses:
 *   post:
 *     tags: [Admin - Courses]
 *     summary: Create a course
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             $ref: '#/components/schemas/CourseInput'
 *     responses:
 *       201:
 *         description: Course created
 *       400:
 *         description: Validation failed
 *       401:
 *         description: Missing or invalid token
 *       403:
 *         description: Role not allowed
 */
/**
 * @openapi
 * /admin/courses/{id}:
 *   get:
 *     tags: [Admin - Courses]
 *     summary: Get a manageable course
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: integer
 *     responses:
 *       200:
 *         description: Course details
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/CourseRecord'
 *       401:
 *         description: Missing or invalid token
 *       403:
 *         description: Course belongs to another instructor
 *       404:
 *         description: Course not found
 */
router.get('/courses/:id', (0, auth_1.requirePermission)('read:course'), (0, asyncHandler_1.asyncHandler)(async (req, res) => {
    const course = await getEditableCourse(req, res);
    if (course)
        res.json(course);
}));
router.post('/courses', (0, auth_1.requirePermission)('create:course'), (0, validate_1.validate)(courseSchema), (0, asyncHandler_1.asyncHandler)(async (req, res) => {
    const { title, description, level, price, thumbnailUrl, categoryId, instructorId, status } = req.body;
    // Make the slug unique: add a suffix if the same title already exists
    let slug = (0, slugify_1.slugify)(title);
    if (await prisma_1.prisma.course.findUnique({ where: { slug } })) {
        slug = `${slug}-${Date.now().toString(36)}`;
    }
    const course = await prisma_1.prisma.course.create({
        data: {
            title,
            slug,
            description,
            level,
            price,
            thumbnailUrl,
            categoryId,
            status,
            instructorId: req.user.role === 'ADMIN' && instructorId ? instructorId : req.user.id,
        },
    });
    res.status(201).json(course);
}));
/**
 * @openapi
 * /admin/courses/{id}:
 *   put:
 *     tags: [Admin - Courses]
 *     summary: Update a manageable course
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: integer
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             $ref: '#/components/schemas/CourseInput'
 *     responses:
 *       200:
 *         description: Updated course
 *       400:
 *         description: Validation failed
 *       401:
 *         description: Missing or invalid token
 *       403:
 *         description: Course belongs to another instructor
 *       404:
 *         description: Course not found
 */
router.put('/courses/:id', (0, auth_1.requirePermission)('update:course'), (0, validate_1.validate)(courseSchema), (0, asyncHandler_1.asyncHandler)(async (req, res) => {
    const existing = await getEditableCourse(req, res);
    if (!existing)
        return;
    const { title, description, level, price, thumbnailUrl, categoryId, instructorId, status } = req.body;
    let slug = existing.slug;
    const generatedSlug = (0, slugify_1.slugify)(title);
    if (generatedSlug !== existing.slug) {
        const duplicate = await prisma_1.prisma.course.findUnique({ where: { slug: generatedSlug } });
        slug = duplicate && duplicate.id !== existing.id ? `${generatedSlug}-${Date.now().toString(36)}` : generatedSlug;
    }
    const course = await prisma_1.prisma.course.update({
        where: { id: existing.id },
        data: {
            title,
            slug,
            description,
            level,
            price,
            thumbnailUrl,
            categoryId,
            status,
            ...(req.user.role === 'ADMIN' && instructorId ? { instructorId } : {}),
        },
    });
    res.json(course);
}));
/**
 * @openapi
 * /admin/courses/{id}/status:
 *   patch:
 *     tags: [Admin - Courses]
 *     summary: Change a course's publication status
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: integer
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [status]
 *             properties:
 *               status:
 *                 type: string
 *                 enum: [DRAFT, PUBLISHED]
 *     responses:
 *       200:
 *         description: Updated course
 *       400:
 *         description: Validation failed
 *       401:
 *         description: Missing or invalid token
 *       403:
 *         description: Course belongs to another instructor
 *       404:
 *         description: Course not found
 */
router.patch('/courses/:id/status', (0, auth_1.requirePermission)('update:course'), (0, validate_1.validate)(statusSchema), (0, asyncHandler_1.asyncHandler)(async (req, res) => {
    const existing = await getEditableCourse(req, res);
    if (!existing)
        return;
    const course = await prisma_1.prisma.course.update({
        where: { id: existing.id },
        data: { status: req.body.status },
    });
    res.json(course);
}));
/**
 * @openapi
 * /admin/courses/{id}:
 *   delete:
 *     tags: [Admin - Courses]
 *     summary: Delete a manageable course
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: integer
 *     responses:
 *       204:
 *         description: Course deleted
 *       401:
 *         description: Missing or invalid token
 *       403:
 *         description: Course belongs to another instructor
 *       404:
 *         description: Course not found
 */
router.delete('/courses/:id', (0, auth_1.requirePermission)('delete:course'), (0, asyncHandler_1.asyncHandler)(async (req, res) => {
    const existing = await getEditableCourse(req, res);
    if (!existing)
        return;
    await prisma_1.prisma.course.delete({ where: { id: existing.id } });
    res.status(204).send();
}));
router.post('/courses/:courseId/sections', (0, auth_1.requirePermission)('update:course'), (0, validate_1.validate)(sectionSchema), (0, asyncHandler_1.asyncHandler)(async (req, res) => {
    const courseId = Number(req.params.courseId);
    if (!Number.isInteger(courseId) || courseId < 1) {
        return res.status(400).json({ message: 'Invalid course id' });
    }
    const course = await prisma_1.prisma.course.findUnique({ where: { id: courseId } });
    if (!course)
        return res.status(404).json({ message: 'Course not found' });
    if (req.user.role !== 'ADMIN' && course.instructorId !== req.user.id) {
        return res.status(403).json({ message: 'This is not your course' });
    }
    const section = await prisma_1.prisma.section.create({ data: { ...req.body, courseId } });
    res.status(201).json(section);
}));
router.put('/sections/:id', (0, auth_1.requirePermission)('update:course'), (0, validate_1.validate)(sectionSchema), (0, asyncHandler_1.asyncHandler)(async (req, res) => {
    const sectionId = Number(req.params.id);
    if (!Number.isInteger(sectionId) || sectionId < 1) {
        return res.status(400).json({ message: 'Invalid section id' });
    }
    const section = await prisma_1.prisma.section.findUnique({ where: { id: sectionId }, include: { course: true } });
    if (!section)
        return res.status(404).json({ message: 'Section not found' });
    if (req.user.role !== 'ADMIN' && section.course.instructorId !== req.user.id) {
        return res.status(403).json({ message: 'This is not your course' });
    }
    const updated = await prisma_1.prisma.section.update({ where: { id: sectionId }, data: req.body });
    res.json(updated);
}));
router.delete('/sections/:id', (0, auth_1.requirePermission)('update:course'), (0, asyncHandler_1.asyncHandler)(async (req, res) => {
    const sectionId = Number(req.params.id);
    if (!Number.isInteger(sectionId) || sectionId < 1) {
        return res.status(400).json({ message: 'Invalid section id' });
    }
    const section = await prisma_1.prisma.section.findUnique({ where: { id: sectionId }, include: { course: true } });
    if (!section)
        return res.status(404).json({ message: 'Section not found' });
    if (req.user.role !== 'ADMIN' && section.course.instructorId !== req.user.id) {
        return res.status(403).json({ message: 'This is not your course' });
    }
    await prisma_1.prisma.section.delete({ where: { id: sectionId } });
    res.status(204).send();
}));
exports.default = router;
