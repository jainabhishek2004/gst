import { z } from 'zod';
import { HttpError } from './http.js';
import { ROLES } from './config.js';

const password = z
  .string()
  .min(8, 'Use at least 8 characters')
  .max(100)
  .regex(/[A-Za-z]/, 'Include at least one letter')
  .regex(/[0-9]/, 'Include at least one number');

const email = z.string().trim().email('Enter a valid email').max(160).transform((value) => value.toLowerCase());
const objectId = z.string().regex(/^[a-f\d]{24}$/i, 'Invalid id');
const day = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Use a YYYY-MM-DD due date');

export const signupSchema = z.object({
  body: z.object({
    name: z.string().trim().min(2).max(120),
    email,
    password,
    inviteToken: z.string().trim().min(20).max(200).optional(),
  }),
  query: z.object({}).passthrough(),
  params: z.object({}).passthrough(),
});

export const loginSchema = z.object({
  body: z.object({ email, password: z.string().min(1).max(100) }),
  query: z.object({}).passthrough(),
  params: z.object({}).passthrough(),
});

export const forgotSchema = z.object({
  body: z.object({ email }),
  query: z.object({}).passthrough(),
  params: z.object({}).passthrough(),
});

export const resetSchema = z.object({
  body: z.object({ token: z.string().min(20).max(200), password }),
  query: z.object({}).passthrough(),
  params: z.object({}).passthrough(),
});

export const profileSchema = z.object({
  body: z.object({
    name: z.string().trim().min(2).max(120).optional(),
    currentPassword: z.string().min(1).max(100).optional(),
    newPassword: password.optional(),
  }),
  query: z.object({}).passthrough(),
  params: z.object({}).passthrough(),
});

export const gstLookupSchema = z.object({
  body: z.object({
    sessionId: z.string().trim().min(16).max(200),
    gstin: z.string().trim().min(15).max(15),
    captcha: z.string().trim().min(1).max(12),
  }),
  query: z.object({}).passthrough(),
  params: z.object({}).passthrough(),
});

export const confirmSchema = z.object({
  body: z.object({ lookupId: objectId }),
  query: z.object({}).passthrough(),
  params: z.object({}).passthrough(),
});

export const employeeCreateSchema = z.object({
  body: z.object({
    name: z.string().trim().min(2).max(120),
    email,
    password,
    role: z.enum(ROLES),
    department: z.string().trim().max(80).optional().default(''),
    managerId: z.union([objectId, z.literal('')]).optional().nullable(),
  }),
  query: z.object({}).passthrough(),
  params: z.object({}).passthrough(),
});

export const employeePatchSchema = z.object({
  body: z.object({
    name: z.string().trim().min(2).max(120).optional(),
    role: z.enum(ROLES).optional(),
    department: z.string().trim().max(80).optional(),
    managerId: z.union([objectId, z.literal(''), z.null()]).optional(),
    newPassword: password.optional(),
  }),
  query: z.object({}).passthrough(),
  params: z.object({ id: objectId }),
});

export const idSchema = z.object({
  body: z.object({}).passthrough(),
  query: z.object({}).passthrough(),
  params: z.object({ id: objectId }),
});

export const inviteSchema = z.object({
  body: z.object({
    email,
    role: z.enum(ROLES),
    department: z.string().trim().max(80).optional().default(''),
    managerId: z.union([objectId, z.literal('')]).optional().nullable(),
  }),
  query: z.object({}).passthrough(),
  params: z.object({}).passthrough(),
});

export const acceptInviteSchema = z.object({
  body: z.object({
    token: z.string().trim().min(20).max(200),
    name: z.string().trim().min(2).max(120).optional(),
    password: password.optional(),
  }),
  query: z.object({}).passthrough(),
  params: z.object({}).passthrough(),
});

export const taskCreateSchema = z.object({
  body: z.object({
    title: z.string().trim().min(3).max(140),
    description: z.string().trim().max(5000).optional().default(''),
    assigneeId: objectId,
    priority: z.enum(['low', 'medium', 'high', 'urgent']).optional().default('medium'),
    dueDate: day,
  }),
  query: z.object({}).passthrough(),
  params: z.object({}).passthrough(),
});

export const taskPatchSchema = z.object({
  body: z.object({
    title: z.string().trim().min(3).max(140).optional(),
    description: z.string().trim().max(5000).optional(),
    assigneeId: objectId.optional(),
    priority: z.enum(['low', 'medium', 'high', 'urgent']).optional(),
    dueDate: day.optional(),
    status: z.enum(['todo', 'in_progress', 'in_review', 'completed', 'cancelled']).optional(),
    evidenceUrl: z.string().trim().max(500).optional(),
    evidenceLabel: z.string().trim().max(120).optional(),
  }),
  query: z.object({}).passthrough(),
  params: z.object({ id: objectId }),
});

export const commentSchema = z.object({
  body: z.object({ content: z.string().trim().min(1).max(2000) }),
  query: z.object({}).passthrough(),
  params: z.object({ id: objectId }),
});

export function validate(schema) {
  return (req, _res, next) => {
    const parsed = schema.safeParse({
      body: req.body ?? {},
      query: req.query ?? {},
      params: req.params ?? {},
    });
    if (!parsed.success) {
      return next(new HttpError(400, 'Check the form and try again.', 'validation_error', parsed.error.issues.map((issue) => ({
        path: issue.path.join('.'),
        message: issue.message,
      }))));
    }
    req.valid = parsed.data;
    return next();
  };
}
