const express = require('express');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const prisma = require('../config/prisma');
const env = require('../config/env');
const { authenticate } = require('../middleware/auth');
const { registerSchema, loginSchema } = require('../utils/validators');

const router = express.Router();

function signToken(user) {
  return jwt.sign(
    { userId: user.id, role: user.role, email: user.email },
    env.jwtSecret,
    { expiresIn: env.jwtExpiresIn }
  );
}

router.post('/register', async (req, res, next) => {
  try {
    const parsed = registerSchema.parse(req.body);
    const name = parsed.name.trim();
    const email = parsed.email.trim().toLowerCase();

    const existing = await prisma.user.findUnique({ where: { email } });
    if (existing) {
      return res.status(409).json({ error: 'An account with this email already exists.' });
    }

    const passwordHash = await bcrypt.hash(parsed.password, 10);

    const user = await prisma.$transaction(async (tx) => {
      return tx.user.create({
        data: {
          name,
          email,
          passwordHash,
          role: 'STUDENT',
          studentProfile: {
            create: {
              studentName: name,
              email,
              degree: 'B.Tech',
              department: 'CSE',
              graduationYear: new Date().getFullYear() + 1,
              cgpa: null,
              tenthPercentage: null,
              twelfthPercentage: null,
              activeBacklogs: 0,
              technicalSkills: [],
              preferredJobRoles: [],
            },
          },
        },
        select: {
          id: true,
          name: true,
          email: true,
          role: true,
          studentProfile: true,
        },
      });
    });

    const token = signToken(user);
    return res.status(201).json({ token, user });
  } catch (err) {
    if (err.code === 'P2002') {
      return res.status(409).json({ error: 'An account with this email already exists.' });
    }
    next(err);
  }
});

router.post('/login', async (req, res, next) => {
  try {
    const parsed = loginSchema.parse(req.body);
    const email = parsed.email.trim().toLowerCase();

    const user = await prisma.user.findUnique({
      where: { email },
      include: { studentProfile: true },
    });

    if (!user) {
      return res.status(401).json({ error: 'Invalid email or password.' });
    }

    const isMatch = await bcrypt.compare(parsed.password, user.passwordHash);
    if (!isMatch) {
      return res.status(401).json({ error: 'Invalid email or password.' });
    }

    const token = signToken(user);
    return res.json({
      token,
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role,
        studentProfile: user.studentProfile,
      },
    });
  } catch (err) {
    next(err);
  }
});

router.get('/me', authenticate, async (req, res, next) => {
  try {
    const user = await prisma.user.findUnique({
      where: { id: req.user.id },
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        createdAt: true,
        studentProfile: true,
      },
    });
    if (!user) {
      return res.status(401).json({ error: 'User account not found.' });
    }
    return res.json({ user });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
