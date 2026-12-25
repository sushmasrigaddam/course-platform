"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const client_1 = require("@prisma/client");
const zod_1 = require("zod");
const bcryptjs_1 = __importDefault(require("bcryptjs"));
const prisma_1 = require("../../lib/prisma");
const auth_1 = require("../../middleware/auth");
const validate_1 = require("../../middleware/validate");
const asyncHandler_1 = require("../../utils/asyncHandler");
const permissions_1 = require("./permissions");
const router = (0, express_1.Router)();
const roleSchema = zod_1.z.object({ role: zod_1.z.string().regex(/^[A-Z][A-Z0-9_]{1,63}$/) });
const createUserSchema = zod_1.z.object({
    name: zod_1.z.string().min(2),
    email: zod_1.z.string().email(),
    password: zod_1.z.string().min(6),
    role: zod_1.z.enum(['ADMIN', 'INSTRUCTOR', 'STUDENT']),
});
const updateUserSchema = zod_1.z.object({
    name: zod_1.z.string().min(2),
    email: zod_1.z.string().email(),
    role: zod_1.z.enum(['ADMIN', 'INSTRUCTOR', 'STUDENT']),
});
const enrollmentSchema = zod_1.z.object({
    userId: zod_1.z.number().int().positive(),
    courseId: zod_1.z.number().int().positive(),
    completedAt: zod_1.z.string().datetime().nullable().optional(),
});
const publicUserSelect = {
    id: true,
    name: true,
    email: true,
    role: { select: { name: true } },
    createdAt: true,
};
const publicUser = (user) => ({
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
router.get('/users', (0, auth_1.requireRole)('ADMIN'), (0, auth_1.requirePermission)('read:user'), (0, asyncHandler_1.asyncHandler)(async (_req, res) => {
    const users = await prisma_1.prisma.user.findMany({
        orderBy: { createdAt: 'desc' },
        select: publicUserSelect,
    });
    res.json(users.map(publicUser));
}));
router.post('/users', (0, auth_1.requireRole)('ADMIN'), (0, auth_1.requirePermission)('update:user_role'), (0, validate_1.validate)(createUserSchema), (0, asyncHandler_1.asyncHandler)(async (req, res) => {
    const { name, email, password, role } = req.body;
    const existing = await prisma_1.prisma.user.findUnique({ where: { email } });
    if (existing)
        return res.status(409).json({ message: 'Email is already registered' });
    const registrationRole = await prisma_1.prisma.role.findUnique({ where: { name: role } });
    if (!registrationRole)
        return res.status(404).json({ message: 'Role not found' });
    try {
        const passwordHash = await bcryptjs_1.default.hash(password, 10);
        const user = await prisma_1.prisma.user.create({
            data: { name, email, passwordHash, roleId: registrationRole.id },
            select: publicUserSelect,
        });
        res.status(201).json({ message: 'User created successfully', user: publicUser(user) });
    }
    catch (error) {
        if (error instanceof client_1.Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
            return res.status(409).json({ message: 'Email is already registered' });
        }
        throw error;
    }
}));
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
router.get('/users/:id', (0, auth_1.requireRole)('ADMIN'), (0, auth_1.requirePermission)('read:user'), (0, asyncHandler_1.asyncHandler)(async (req, res) => {
    const id = (0, permissions_1.parseId)(req.params.id);
    if (!id)
        return res.status(400).json({ message: 'Invalid user id' });
    const user = await prisma_1.prisma.user.findUnique({ where: { id }, select: publicUserSelect });
    if (!user)
        return res.status(404).json({ message: 'User not found' });
    res.json(publicUser(user));
}));
router.put('/users/:id', (0, auth_1.requireRole)('ADMIN'), (0, auth_1.requirePermission)('update:user_role'), (0, validate_1.validate)(updateUserSchema), (0, asyncHandler_1.asyncHandler)(async (req, res) => {
    const id = (0, permissions_1.parseId)(req.params.id);
    if (!id)
        return res.status(400).json({ message: 'Invalid user id' });
    const [existing, role] = await Promise.all([
        prisma_1.prisma.user.findUnique({ where: { id } }),
        prisma_1.prisma.role.findUnique({ where: { name: req.body.role } }),
    ]);
    if (!existing)
        return res.status(404).json({ message: 'User not found' });
    if (!role)
        return res.status(404).json({ message: 'Role not found' });
    if (id === req.user.id && role.name !== 'ADMIN') {
        return res.status(409).json({ message: 'You cannot change your own admin role' });
    }
    try {
        const user = await prisma_1.prisma.user.update({
            where: { id },
            data: { name: req.body.name, email: req.body.email, roleId: role.id },
            select: publicUserSelect,
        });
        res.json({ message: 'User updated successfully', user: publicUser(user) });
    }
    catch (error) {
        if (error instanceof client_1.Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
            return res.status(409).json({ message: 'Email is already registered' });
        }
        throw error;
    }
}));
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
router.get('/enrollments', (0, auth_1.requireRole)('ADMIN'), (0, auth_1.requirePermission)('read:user'), (0, asyncHandler_1.asyncHandler)(async (req, res) => {
    const page = Math.max(Number(req.query.page) || 1, 1);
    const limit = Math.min(Math.max(Number(req.query.limit) || 10, 1), 100);
    const [total, enrollments] = await Promise.all([
        prisma_1.prisma.enrollment.count(),
        prisma_1.prisma.enrollment.findMany({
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
}));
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
router.get('/users/:id/enrollments', (0, auth_1.requireRole)('ADMIN'), (0, auth_1.requirePermission)('read:user'), (0, asyncHandler_1.asyncHandler)(async (req, res) => {
    const id = (0, permissions_1.parseId)(req.params.id);
    if (!id)
        return res.status(400).json({ message: 'Invalid user id' });
    const user = await prisma_1.prisma.user.findUnique({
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
    if (!user)
        return res.status(404).json({ message: 'User not found' });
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
}));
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
router.patch('/users/:id/role', (0, auth_1.requireRole)('ADMIN'), (0, auth_1.requirePermission)('update:user_role'), (0, validate_1.validate)(roleSchema), (0, asyncHandler_1.asyncHandler)(async (req, res) => {
    const id = (0, permissions_1.parseId)(req.params.id);
    if (!id)
        return res.status(400).json({ message: 'Invalid user id' });
    const [existing, role] = await Promise.all([
        prisma_1.prisma.user.findUnique({ where: { id }, select: { id: true } }),
        prisma_1.prisma.role.findUnique({ where: { name: req.body.role }, select: { id: true, name: true } }),
    ]);
    if (!existing)
        return res.status(404).json({ message: 'User not found' });
    if (!role)
        return res.status(404).json({ message: 'Role not found' });
    if (id === req.user.id && role.name !== 'ADMIN') {
        return res.status(409).json({ message: 'You cannot change your own admin role' });
    }
    const user = await prisma_1.prisma.user.update({
        where: { id },
        data: { roleId: role.id },
        select: publicUserSelect,
    });
    res.json({ message: 'User role updated successfully', user: publicUser(user) });
}));
router.post('/enrollments', (0, auth_1.requireRole)('ADMIN'), (0, auth_1.requirePermission)('create:enrollment'), (0, validate_1.validate)(enrollmentSchema), (0, asyncHandler_1.asyncHandler)(async (req, res) => {
    const { userId, courseId, completedAt } = req.body;
    const [user, course] = await Promise.all([
        prisma_1.prisma.user.findUnique({ where: { id: userId }, select: { id: true } }),
        prisma_1.prisma.course.findUnique({ where: { id: courseId }, select: { id: true } }),
    ]);
    if (!user)
        return res.status(404).json({ message: 'User not found' });
    if (!course)
        return res.status(404).json({ message: 'Course not found' });
    try {
        const enrollment = await prisma_1.prisma.enrollment.create({
            data: {
                userId,
                courseId,
                completedAt: completedAt ? new Date(completedAt) : null,
            },
        });
        res.status(201).json({ message: 'Enrollment created successfully', enrollment });
    }
    catch (error) {
        if (error instanceof client_1.Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
            return res.status(409).json({ message: 'User is already enrolled in this course' });
        }
        throw error;
    }
}));
router.put('/enrollments/:id', (0, auth_1.requireRole)('ADMIN'), (0, auth_1.requirePermission)('create:enrollment'), (0, validate_1.validate)(enrollmentSchema), (0, asyncHandler_1.asyncHandler)(async (req, res) => {
    const id = (0, permissions_1.parseId)(req.params.id);
    if (!id)
        return res.status(400).json({ message: 'Invalid enrollment id' });
    const existing = await prisma_1.prisma.enrollment.findUnique({ where: { id } });
    if (!existing)
        return res.status(404).json({ message: 'Enrollment not found' });
    const { userId, courseId, completedAt } = req.body;
    const [user, course] = await Promise.all([
        prisma_1.prisma.user.findUnique({ where: { id: userId }, select: { id: true } }),
        prisma_1.prisma.course.findUnique({ where: { id: courseId }, select: { id: true } }),
    ]);
    if (!user)
        return res.status(404).json({ message: 'User not found' });
    if (!course)
        return res.status(404).json({ message: 'Course not found' });
    try {
        const enrollment = await prisma_1.prisma.enrollment.update({
            where: { id },
            data: {
                userId,
                courseId,
                completedAt: completedAt ? new Date(completedAt) : null,
            },
        });
        res.json({ message: 'Enrollment updated successfully', enrollment });
    }
    catch (error) {
        if (error instanceof client_1.Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
            return res.status(409).json({ message: 'User is already enrolled in this course' });
        }
        throw error;
    }
}));
router.delete('/enrollments/:id', (0, auth_1.requireRole)('ADMIN'), (0, auth_1.requirePermission)('delete:enrollment'), (0, asyncHandler_1.asyncHandler)(async (req, res) => {
    const id = (0, permissions_1.parseId)(req.params.id);
    if (!id)
        return res.status(400).json({ message: 'Invalid enrollment id' });
    const existing = await prisma_1.prisma.enrollment.findUnique({ where: { id } });
    if (!existing)
        return res.status(404).json({ message: 'Enrollment not found' });
    await prisma_1.prisma.enrollment.delete({ where: { id } });
    res.json({ message: 'Enrollment deleted successfully' });
}));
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
router.delete('/users/:id', (0, auth_1.requireRole)('ADMIN'), (0, auth_1.requirePermission)('delete:user'), (0, asyncHandler_1.asyncHandler)(async (req, res) => {
    const id = (0, permissions_1.parseId)(req.params.id);
    if (!id)
        return res.status(400).json({ message: 'Invalid user id' });
    if (id === req.user.id)
        return res.status(403).json({ message: 'You cannot delete your own admin account here' });
    try {
        await prisma_1.prisma.user.delete({ where: { id } });
        res.json({ message: 'User deleted successfully' });
    }
    catch (error) {
        if (error instanceof client_1.Prisma.PrismaClientKnownRequestError) {
            if (error.code === 'P2025')
                return res.status(404).json({ message: 'User not found' });
            if (error.code === 'P2003')
                return res.status(409).json({ message: 'User owns courses and cannot be deleted' });
        }
        throw error;
    }
}));
exports.default = router;
