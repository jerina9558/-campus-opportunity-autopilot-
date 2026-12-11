const express = require('express');
const prisma = require('../config/prisma');
const { authenticate, requireRole } = require('../middleware/auth');
const { studentProfileSchema } = require('../utils/validators');
const { normalizeStringArray } = require('../utils/sanitize');

const router = express.Router();

router.use(authenticate, requireRole('STUDENT'));

router.get('/', async (req, res, next) => {
  try {
    const profile = await prisma.studentProfile.findUnique({
      where: { userId: req.user.id },
    });
    return res.json({ profile });
  } catch (err) {
    next(err);
  }
});

router.put('/', async (req, res, next) => {
  try {
    const parsed = studentProfileSchema.parse(req.body);
    const technicalSkills = normalizeStringArray(parsed.technicalSkills);
    const preferredJobRoles = normalizeStringArray(parsed.preferredJobRoles);

    const profile = await prisma.studentProfile.upsert({
      where: { userId: req.user.id },
      update: {
        studentName: parsed.studentName,
        email: parsed.email.toLowerCase(),
        degree: parsed.degree,
        department: parsed.department,
        graduationYear: parsed.graduationYear,
        cgpa: parsed.cgpa,
        tenthPercentage: parsed.tenthPercentage,
        twelfthPercentage: parsed.twelfthPercentage,
        activeBacklogs: parsed.activeBacklogs,
        technicalSkills,
        preferredJobRoles,
      },
      create: {
        userId: req.user.id,
        studentName: parsed.studentName,
        email: parsed.email.toLowerCase(),
        degree: parsed.degree,
        department: parsed.department,
        graduationYear: parsed.graduationYear,
        cgpa: parsed.cgpa,
        tenthPercentage: parsed.tenthPercentage,
        twelfthPercentage: parsed.twelfthPercentage,
        activeBacklogs: parsed.activeBacklogs,
        technicalSkills,
        preferredJobRoles,
      },
    });

    // Keep user display name synced
    await prisma.user.update({
      where: { id: req.user.id },
      data: { name: parsed.studentName },
    });

    return res.json({ profile, message: 'Student profile updated successfully.' });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
