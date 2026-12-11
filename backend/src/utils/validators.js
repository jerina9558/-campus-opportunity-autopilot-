const { z } = require('zod');

const registerSchema = z.object({
  name: z.string().trim().min(2, 'Name must be at least 2 characters').max(120),
  email: z.string().trim().email('Valid email is required').max(180),
  password: z.string().min(6, 'Password must be at least 6 characters').max(100),
});

const loginSchema = z.object({
  email: z.string().trim().email('Valid email is required'),
  password: z.string().min(1, 'Password is required'),
});

const optionalNullableNumber = (min, max) =>
  z.preprocess((val) => {
    if (val === undefined || val === null) return null;
    if (typeof val === 'string') {
      const trimmed = val.trim();
      if (trimmed === '' || trimmed.toLowerCase() === 'not specified') return null;
      const num = Number(trimmed);
      return Number.isNaN(num) ? val : num;
    }
    return val;
  }, z.number().min(min).max(max).nullable().optional().transform((v) => (v === undefined ? null : v)));

const studentProfileSchema = z.object({
  studentName: z.string().trim().min(2, 'Student name is required').max(120),
  email: z.string().trim().email('Valid email is required').max(180),
  degree: z.string().trim().min(1, 'Degree is required').max(80),
  department: z.string().trim().min(1, 'Department is required').max(120),
  graduationYear: z.coerce.number().int().min(2000).max(2040),
  cgpa: optionalNullableNumber(0, 10),
  tenthPercentage: optionalNullableNumber(0, 100),
  twelfthPercentage: optionalNullableNumber(0, 100),
  activeBacklogs: z.coerce.number().int().min(0).max(50).default(0),
  technicalSkills: z.union([z.array(z.string()), z.string()]),
  preferredJobRoles: z.union([z.array(z.string()), z.string()]),
});

const opportunityDataSchema = z.object({
  companyName: z.string().trim().min(1, 'Company name is required').max(180),
  jobTitle: z.string().trim().min(1, 'Job title is required').max(180),
  jobDescription: z.string().trim().default('Not specified'),
  jobLocation: z.string().trim().default('Not specified'),
  requiredDegree: z.string().trim().default('Not specified'),
  eligibleDepartments: z.union([z.array(z.string()), z.string()]).default([]),
  minCgpa: optionalNullableNumber(0, 10),
  minTenthPercentage: optionalNullableNumber(0, 100),
  minTwelfthPercentage: optionalNullableNumber(0, 100),
  backlogRequirement: z.string().trim().default('Not specified'),
  maxActiveBacklogs: optionalNullableNumber(0, 50),
  requiredSkills: z.union([z.array(z.string()), z.string()]).default([]),
  salaryOrStipend: z.string().trim().default('Not specified'),
  deadlineText: z.string().trim().default('Not specified'),
  applicationDeadline: z.union([z.string(), z.date(), z.null()]).optional().nullable(),
  assessmentInfo: z.string().trim().default('Not specified'),
  otherConditions: z.string().trim().default('Not specified'),
});

const applicationStatusSchema = z.object({
  status: z.enum([
    'NEW',
    'ELIGIBLE',
    'NOT_ELIGIBLE',
    'INTERESTED',
    'APPLIED',
    'ASSESSMENT_SCHEDULED',
    'INTERVIEW_SCHEDULED',
    'SELECTED',
    'REJECTED',
  ]),
  notes: z.string().max(2000).optional().nullable(),
});

module.exports = {
  registerSchema,
  loginSchema,
  studentProfileSchema,
  opportunityDataSchema,
  applicationStatusSchema,
};
