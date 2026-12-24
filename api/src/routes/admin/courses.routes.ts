import { Router, Request, Response } from 'express';
import { Prisma } from '@prisma/client';
import { z } from 'zod';
import { prisma } from '../../lib/prisma';
import { requirePermission } from '../../middleware/auth';
import { validate } from '../../middleware/validate';
import { asyncHandler } from '../../utils/asyncHandler';
import { slugify } from '../../utils/slugify';

const router = Router();

const thumbnailUrlSchema = z.union([
  z.string().url(),
  z.string().regex(/^\/course-images\/[A-Za-z0-9][A-Za-z0-9._-]*$/),
]);

const courseSchema = z.object({
  title: z.string().min(3),
  description: z.string().min(10),
  level: z.enum(['Beginner', 'Intermediate', 'Advanced']),
  price: z.number().min(0),
  thumbnailUrl: thumbnailUrlSchema.nullable(),
  categoryId: z.number().int().nullable(),
  status: z.enum(['DRAFT', 'PUBLISHED']),
  instructorId: z.number().int().positive().optional(),
});

const statusSchema = z.object({ status: z.enum(['DRAFT', 'PUBLISHED']) });
const sectionSchema = z.object({
  title: z.string().min(1),
  position: z.number().int().positive(),
});

// Finds the course and checks the user may edit it. Admins can edit all; instructors only their own.
async function getEditableCourse(req: Request, res: Response) {
  const courseId = Number(req.params.id);
  if (!Number.isInteger(courseId) || courseId < 1) {
    res.status(400).json({ message: 'Invalid course id' });
    return null;
  }
  const course = await prisma.course.findUnique({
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
  if (req.user!.role !== 'ADMIN' && course.instructorId !== req.user!.id) {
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
router.get(
  '/courses',
  requirePermission('read:course'),
  asyncHandler(async (req, res) => {
    const page = Math.max(Number(req.query.page) || 1, 1);
    const limit = Math.min(Math.max(Number(req.query.limit) || 10, 1), 50);
    const q = String(req.query.q || '').trim();
    const status = String(req.query.status || '').trim().toUpperCase();
    const categoryId = req.query.categoryId ? Number(req.query.categoryId) : undefined;
    const where: Prisma.CourseWhereInput = req.user!.role === 'ADMIN' ? {} : { instructorId: req.user!.id };

    if (q) where.title = { contains: q };
    if (status === 'DRAFT' || status === 'PUBLISHED') where.status = status;
    if (categoryId !== undefined && Number.isInteger(categoryId) && categoryId > 0) {
      where.categoryId = categoryId;
    }

    const [items, total] = await Promise.all([
      prisma.course.findMany({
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
      prisma.course.count({ where }),
    ]);

    res.json({ items, total, page, limit, totalPages: Math.ceil(total / limit) });
  })
);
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
router.get(
  '/courses/:id',
  requirePermission('read:course'),
  asyncHandler(async (req, res) => {
    const course = await getEditableCourse(req, res);
    if (course) res.json(course);
  })
);

router.post(
  '/courses',
  requirePermission('create:course'),
  validate(courseSchema),
  asyncHandler(async (req, res) => {
    const { title, description, level, price, thumbnailUrl, categoryId, instructorId, status } = req.body;

    // Make the slug unique: add a suffix if the same title already exists
    let slug = slugify(title);
    if (await prisma.course.findUnique({ where: { slug } })) {
      slug = `${slug}-${Date.now().toString(36)}`;
    }

    const course = await prisma.course.create({
      data: {
        title,
        slug,
        description,
        level,
        price,
        thumbnailUrl,
        categoryId,
        status,
        instructorId: req.user!.role === 'ADMIN' && instructorId ? instructorId : req.user!.id,
      },
    });
    res.status(201).json(course);
  })
);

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
router.put(
  '/courses/:id',
  requirePermission('update:course'),
  validate(courseSchema),
  asyncHandler(async (req, res) => {
    const existing = await getEditableCourse(req, res);
    if (!existing) return;
    const { title, description, level, price, thumbnailUrl, categoryId, instructorId, status } = req.body;
    let slug = existing.slug;
    const generatedSlug = slugify(title);
    if (generatedSlug !== existing.slug) {
      const duplicate = await prisma.course.findUnique({ where: { slug: generatedSlug } });
      slug = duplicate && duplicate.id !== existing.id ? `${generatedSlug}-${Date.now().toString(36)}` : generatedSlug;
    }
    const course = await prisma.course.update({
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
        ...(req.user!.role === 'ADMIN' && instructorId ? { instructorId } : {}),
      },
    });
    res.json(course);
  })
);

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
router.patch(
  '/courses/:id/status',
  requirePermission('update:course'),
  validate(statusSchema),
  asyncHandler(async (req, res) => {
    const existing = await getEditableCourse(req, res);
    if (!existing) return;
    const course = await prisma.course.update({
      where: { id: existing.id },
      data: { status: req.body.status },
    });
    res.json(course);
  })
);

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
router.delete(
  '/courses/:id',
  requirePermission('delete:course'),
  asyncHandler(async (req, res) => {
    const existing = await getEditableCourse(req, res);
    if (!existing) return;
    await prisma.course.delete({ where: { id: existing.id } });
    res.status(204).send();
  })
);

router.post(
  '/courses/:courseId/sections',
  requirePermission('update:course'),
  validate(sectionSchema),
  asyncHandler(async (req, res) => {
    const courseId = Number(req.params.courseId);
    if (!Number.isInteger(courseId) || courseId < 1) {
      return res.status(400).json({ message: 'Invalid course id' });
    }
    const course = await prisma.course.findUnique({ where: { id: courseId } });
    if (!course) return res.status(404).json({ message: 'Course not found' });
    if (req.user!.role !== 'ADMIN' && course.instructorId !== req.user!.id) {
      return res.status(403).json({ message: 'This is not your course' });
    }
    const section = await prisma.section.create({ data: { ...req.body, courseId } });
    res.status(201).json(section);
  })
);

router.put(
  '/sections/:id',
  requirePermission('update:course'),
  validate(sectionSchema),
  asyncHandler(async (req, res) => {
    const sectionId = Number(req.params.id);
    if (!Number.isInteger(sectionId) || sectionId < 1) {
      return res.status(400).json({ message: 'Invalid section id' });
    }
    const section = await prisma.section.findUnique({ where: { id: sectionId }, include: { course: true } });
    if (!section) return res.status(404).json({ message: 'Section not found' });
    if (req.user!.role !== 'ADMIN' && section.course.instructorId !== req.user!.id) {
      return res.status(403).json({ message: 'This is not your course' });
    }
    const updated = await prisma.section.update({ where: { id: sectionId }, data: req.body });
    res.json(updated);
  })
);

router.delete(
  '/sections/:id',
  requirePermission('update:course'),
  asyncHandler(async (req, res) => {
    const sectionId = Number(req.params.id);
    if (!Number.isInteger(sectionId) || sectionId < 1) {
      return res.status(400).json({ message: 'Invalid section id' });
    }
    const section = await prisma.section.findUnique({ where: { id: sectionId }, include: { course: true } });
    if (!section) return res.status(404).json({ message: 'Section not found' });
    if (req.user!.role !== 'ADMIN' && section.course.instructorId !== req.user!.id) {
      return res.status(403).json({ message: 'This is not your course' });
    }
    await prisma.section.delete({ where: { id: sectionId } });
    res.status(204).send();
  })
);

export default router;