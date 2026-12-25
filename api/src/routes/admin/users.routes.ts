import { Router } from 'express';
import { Prisma } from '@prisma/client';
import { z } from 'zod';
import bcrypt from 'bcryptjs';
import { prisma } from '../../lib/prisma';
import { requirePermission, requireRole } from '../../middleware/auth';
import { validate } from '../../middleware/validate';
import { asyncHandler } from '../../utils/asyncHandler';
import { parseId } from './permissions';

const router = Router();
const roleSchema = z.object({ role: z.string().regex(/^[A-Z][A-Z0-9_]{1,63}$/) });
const createUserSchema = z.object({
  name: z.string().min(2),
  email: z.string().email(),
  password: z.string().min(6),
  role: z.enum(['ADMIN', 'INSTRUCTOR', 'STUDENT']),
});
const updateUserSchema = z.object({
  name: z.string().min(2),
  email: z.string().email(),
  role: z.enum(['ADMIN', 'INSTRUCTOR', 'STUDENT']),
});
const enrollmentSchema = z.object({
  userId: z.number().int().positive(),
  courseId: z.number().int().positive(),
  completedAt: z.string().datetime().nullable().optional(),
});

const publicUserSelect = {
  id: true,
  name: true,
  email: true,
  role: { select: { name: true } },
  createdAt: true,
} as const;

const publicUser = <T extends { role: { name: string } }>(user: T) => ({
  ...user,
  role: user.role.name,
});

/**
 * @openapi
 * /admin/users:
 *   get:
 *     tags: [Admin - Users]
 *     summary: List users
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: User profiles without password data
 *       401:
 *         description: Missing or invalid token
 *       403:
 *         description: Admin role required
 */
router.get(
  '/users',
  requireRole('ADMIN'),
  requirePermission('read:user'),
  asyncHandler(async (_req, res) => {
    const users = await prisma.user.findMany({
      orderBy: { createdAt: 'desc' },
      select: publicUserSelect,
    });
    res.json(users.map(publicUser));
  })
);

router.post(
  '/users',
  requireRole('ADMIN'),
  requirePermission('update:user_role'),
  validate(createUserSchema),
  asyncHandler(async (req, res) => {
    const { name, email, password, role } = req.body;
    const existing = await prisma.user.findUnique({ where: { email } });
    if (existing) return res.status(409).json({ message: 'Email is already registered' });

    const registrationRole = await prisma.role.findUnique({ where: { name: role } });
    if (!registrationRole) return res.status(404).json({ message: 'Role not found' });

    try {
      const passwordHash = await bcrypt.hash(password, 10);
      const user = await prisma.user.create({
        data: { name, email, passwordHash, roleId: registrationRole.id },
        select: publicUserSelect,
      });
      res.status(201).json({ message: 'User created successfully', user: publicUser(user) });
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
        return res.status(409).json({ message: 'Email is already registered' });
      }
      throw error;
    }
  })
);

/**
 * @openapi
 * /admin/users/{id}:
 *   get:
 *     tags: [Admin - Users]
 *     summary: Get a user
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
 *         description: User profile without password data
 *       400:
 *         description: Invalid user id
 *       401:
 *         description: Missing or invalid token
 *       403:
 *         description: Admin role required
 *       404:
 *         description: User not found
 */
router.get(
  '/users/:id',
  requireRole('ADMIN'),
  requirePermission('read:user'),
  asyncHandler(async (req, res) => {
    const id = parseId(req.params.id);
    if (!id) return res.status(400).json({ message: 'Invalid user id' });

    const user = await prisma.user.findUnique({ where: { id }, select: publicUserSelect });
    if (!user) return res.status(404).json({ message: 'User not found' });
    res.json(publicUser(user));
  })
);

router.put(
  '/users/:id',
  requireRole('ADMIN'),
  requirePermission('update:user_role'),
  validate(updateUserSchema),
  asyncHandler(async (req, res) => {
    const id = parseId(req.params.id);
    if (!id) return res.status(400).json({ message: 'Invalid user id' });

    const [existing, role] = await Promise.all([
      prisma.user.findUnique({ where: { id } }),
      prisma.role.findUnique({ where: { name: req.body.role } }),
    ]);
    if (!existing) return res.status(404).json({ message: 'User not found' });
    if (!role) return res.status(404).json({ message: 'Role not found' });
    if (id === req.user!.id && role.name !== 'ADMIN') {
      return res.status(409).json({ message: 'You cannot change your own admin role' });
    }

    try {
      const user = await prisma.user.update({
        where: { id },
        data: { name: req.body.name, email: req.body.email, roleId: role.id },
        select: publicUserSelect,
      });
      res.json({ message: 'User updated successfully', user: publicUser(user) });
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
        return res.status(409).json({ message: 'Email is already registered' });
      }
      throw error;
    }
  })
);

/**
 * @openapi
 * /admin/enrollments:
 *   get:
 *     tags: [Admin - Users]
 *     summary: List every course enrollment with user and course details
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: query
 *         name: page
 *         schema: { type: integer, minimum: 1, default: 1 }
 *       - in: query
 *         name: limit
 *         schema: { type: integer, minimum: 1, maximum: 100, default: 10 }
 *     responses:
 *       200:
 *         description: Total enrollment count and enrollment records
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/AdminEnrollmentList'
 *       401:
 *         description: Missing or invalid token
 *       403:
 *         description: Admin role or read:user permission required
 */
router.get(
  '/enrollments',
  requireRole('ADMIN'),
  requirePermission('read:user'),
  asyncHandler(async (req, res) => {
    const page = Math.max(Number(req.query.page) || 1, 1);
    const limit = Math.min(Math.max(Number(req.query.limit) || 10, 1), 100);

    const [total, enrollments] = await Promise.all([
      prisma.enrollment.count(),
      prisma.enrollment.findMany({
        orderBy: { enrolledAt: 'desc' },
        skip: (page - 1) * limit,
        take: limit,
        select: {
          id: true,
          userId: true,
          courseId: true,
          enrolledAt: true,
          completedAt: true,
          user: {
            select: {
              id: true,
              name: true,
              email: true,
              role: { select: { name: true } },
            },
          },
          course: {
            select: {
              id: true,
              title: true,
              slug: true,
              level: true,
              price: true,
              status: true,
              category: { select: { id: true, name: true, slug: true } },
              instructor: { select: { id: true, name: true, email: true } },
              _count: { select: { modules: true, enrollments: true } },
            },
          },
        },
      }),
    ]);

    res.json({
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit),
      enrollments: enrollments.map((enrollment) => ({
        ...enrollment,
        user: {
          ...enrollment.user,
          role: enrollment.user.role.name,
        },
      })),
    });
  })
);

/**
 * @openapi
 * /admin/users/{id}/enrollments:
 *   get:
 *     tags: [Admin - Users]
 *     summary: List course enrollments for one user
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
 *         description: User details and enrolled course details
 *       400:
 *         description: Invalid user id
 *       401:
 *         description: Missing or invalid token
 *       403:
 *         description: Admin role or read:user permission required
 *       404:
 *         description: User not found
 */
router.get(
  '/users/:id/enrollments',
  requireRole('ADMIN'),
  requirePermission('read:user'),
  asyncHandler(async (req, res) => {
    const id = parseId(req.params.id);
    if (!id) return res.status(400).json({ message: 'Invalid user id' });

    const user = await prisma.user.findUnique({
      where: { id },
      select: {
        id: true,
        name: true,
        email: true,
        role: { select: { name: true } },
        enrollments: {
          orderBy: { enrolledAt: 'desc' },
          select: {
            id: true,
            enrolledAt: true,
            completedAt: true,
            course: {
              select: {
                id: true,
                title: true,
                slug: true,
                level: true,
                price: true,
                status: true,
                category: { select: { id: true, name: true, slug: true } },
                instructor: { select: { id: true, name: true, email: true } },
              },
            },
          },
        },
      },
    });
    if (!user) return res.status(404).json({ message: 'User not found' });

    res.json({
      total: user.enrollments.length,
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role.name,
      },
      enrollments: user.enrollments,
    });
  })
);

/**
 * @openapi
 * /admin/users/{id}/role:
 *   patch:
 *     tags: [Admin - Users]
 *     summary: Change a user's role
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
 *             required: [role]
 *             properties:
 *               role:
 *                 type: string
 *                 example: INSTRUCTOR
 *     responses:
 *       200:
 *         description: User role updated
 *       400:
 *         description: Invalid user id or role
 *       401:
 *         description: Missing or invalid token
 *       403:
 *         description: Admin role required
 *       404:
 *         description: User not found
 *       409:
 *         description: You cannot change your own admin role
 */
router.patch(
  '/users/:id/role',
  requireRole('ADMIN'),
  requirePermission('update:user_role'),
  validate(roleSchema),
  asyncHandler(async (req, res) => {
    const id = parseId(req.params.id);
    if (!id) return res.status(400).json({ message: 'Invalid user id' });

    const [existing, role] = await Promise.all([
      prisma.user.findUnique({ where: { id }, select: { id: true } }),
      prisma.role.findUnique({ where: { name: req.body.role }, select: { id: true, name: true } }),
    ]);
    if (!existing) return res.status(404).json({ message: 'User not found' });
    if (!role) return res.status(404).json({ message: 'Role not found' });
    if (id === req.user!.id && role.name !== 'ADMIN') {
      return res.status(409).json({ message: 'You cannot change your own admin role' });
    }
    const user = await prisma.user.update({
      where: { id },
      data: { roleId: role.id },
      select: publicUserSelect,
    });
    res.json({ message: 'User role updated successfully', user: publicUser(user) });
  })
);

router.post(
  '/enrollments',
  requireRole('ADMIN'),
  requirePermission('create:enrollment'),
  validate(enrollmentSchema),
  asyncHandler(async (req, res) => {
    const { userId, courseId, completedAt } = req.body;
    const [user, course] = await Promise.all([
      prisma.user.findUnique({ where: { id: userId }, select: { id: true } }),
      prisma.course.findUnique({ where: { id: courseId }, select: { id: true } }),
    ]);
    if (!user) return res.status(404).json({ message: 'User not found' });
    if (!course) return res.status(404).json({ message: 'Course not found' });

    try {
      const enrollment = await prisma.enrollment.create({
        data: {
          userId,
          courseId,
          completedAt: completedAt ? new Date(completedAt) : null,
        },
      });
      res.status(201).json({ message: 'Enrollment created successfully', enrollment });
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
        return res.status(409).json({ message: 'User is already enrolled in this course' });
      }
      throw error;
    }
  })
);

router.put(
  '/enrollments/:id',
  requireRole('ADMIN'),
  requirePermission('create:enrollment'),
  validate(enrollmentSchema),
  asyncHandler(async (req, res) => {
    const id = parseId(req.params.id);
    if (!id) return res.status(400).json({ message: 'Invalid enrollment id' });
    const existing = await prisma.enrollment.findUnique({ where: { id } });
    if (!existing) return res.status(404).json({ message: 'Enrollment not found' });

    const { userId, courseId, completedAt } = req.body;
    const [user, course] = await Promise.all([
      prisma.user.findUnique({ where: { id: userId }, select: { id: true } }),
      prisma.course.findUnique({ where: { id: courseId }, select: { id: true } }),
    ]);
    if (!user) return res.status(404).json({ message: 'User not found' });
    if (!course) return res.status(404).json({ message: 'Course not found' });

    try {
      const enrollment = await prisma.enrollment.update({
        where: { id },
        data: {
          userId,
          courseId,
          completedAt: completedAt ? new Date(completedAt) : null,
        },
      });
      res.json({ message: 'Enrollment updated successfully', enrollment });
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
        return res.status(409).json({ message: 'User is already enrolled in this course' });
      }
      throw error;
    }
  })
);

router.delete(
  '/enrollments/:id',
  requireRole('ADMIN'),
  requirePermission('delete:enrollment'),
  asyncHandler(async (req, res) => {
    const id = parseId(req.params.id);
    if (!id) return res.status(400).json({ message: 'Invalid enrollment id' });
    const existing = await prisma.enrollment.findUnique({ where: { id } });
    if (!existing) return res.status(404).json({ message: 'Enrollment not found' });
    await prisma.enrollment.delete({ where: { id } });
    res.json({ message: 'Enrollment deleted successfully' });
  })
);

/**
 * @openapi
 * /admin/users/{id}:
 *   delete:
 *     tags: [Admin - Users]
 *     summary: Delete a user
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
 *         description: User deleted
 *       400:
 *         description: Invalid user id
 *       401:
 *         description: Missing or invalid token
 *       403:
 *         description: Admin role required or cannot delete your own account
 *       404:
 *         description: User not found
 *       409:
 *         description: User owns courses and cannot be deleted
 */
router.delete(
  '/users/:id',
  requireRole('ADMIN'),
  requirePermission('delete:user'),
  asyncHandler(async (req, res) => {
    const id = parseId(req.params.id);
    if (!id) return res.status(400).json({ message: 'Invalid user id' });
    if (id === req.user!.id) return res.status(403).json({ message: 'You cannot delete your own admin account here' });

    try {
      await prisma.user.delete({ where: { id } });
      res.json({ message: 'User deleted successfully' });
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError) {
        if (error.code === 'P2025') return res.status(404).json({ message: 'User not found' });
        if (error.code === 'P2003') return res.status(409).json({ message: 'User owns courses and cannot be deleted' });
      }
      throw error;
    }
  })
);

export default router;
