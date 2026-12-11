const { normalizeStringArray } = require('../utils/sanitize');

const SKILL_TASK_TEMPLATES = {
  java: [
    { title: 'Revise Java OOP concepts (abstraction, encapsulation, inheritance, polymorphism)', category: 'Core Language', priority: 'HIGH' },
    { title: 'Practise Java Collections Framework, Streams API, and exception handling', category: 'Core Language', priority: 'MEDIUM' },
  ],
  'spring boot': [
    { title: 'Review Spring Boot REST controllers, dependency injection, and JPA repositories', category: 'Framework', priority: 'HIGH' },
  ],
  python: [
    { title: 'Revise Python data structures, list comprehensions, and OOP patterns', category: 'Core Language', priority: 'HIGH' },
  ],
  javascript: [
    { title: 'Revise JavaScript closures, promises, async/await, and event loop', category: 'Core Language', priority: 'HIGH' },
  ],
  react: [
    { title: 'Review React hooks (useState, useEffect), component state flow, and API integration', category: 'Frontend', priority: 'HIGH' },
  ],
  'node.js': [
    { title: 'Practise Node.js Express routing, middleware, and async error handling', category: 'Backend', priority: 'HIGH' },
  ],
  sql: [
    { title: 'Revise SQL joins (INNER, LEFT, RIGHT), GROUP BY, subqueries, and indexing', category: 'Database', priority: 'HIGH' },
  ],
  mysql: [
    { title: 'Practise MySQL relational schema design, normalization, and query optimization', category: 'Database', priority: 'MEDIUM' },
  ],
  'c++': [
    { title: 'Revise C++ STL containers, pointers, memory management, and OOP', category: 'Core Language', priority: 'HIGH' },
  ],
  docker: [
    { title: 'Review Docker container lifecycle, Dockerfiles, and image layering basics', category: 'DevOps', priority: 'MEDIUM' },
  ],
  aws: [
    { title: 'Review core AWS services (EC2, S3, IAM, RDS) and deployment fundamentals', category: 'Cloud', priority: 'MEDIUM' },
  ],
};

/**
 * Generate a focused, relevant preparation checklist tailored to the opportunity's
 * required skills, role title, assessment info, and the student's current skill gaps.
 */
function buildPreparationPlan(opportunity, studentProfile) {
  const reqSkills = normalizeStringArray(opportunity.requiredSkills);
  const studentSkills = normalizeStringArray(studentProfile?.technicalSkills || []).map((s) =>
    s.toLowerCase()
  );

  const tasks = [];
  const seenTitles = new Set();

  const addTask = (title, category, priority) => {
    const key = title.toLowerCase();
    if (!seenTitles.has(key)) {
      seenTitles.add(key);
      tasks.push({ title, category, priority });
    }
  };

  // Skill-specific tasks
  for (const skill of reqSkills) {
    const lower = skill.toLowerCase();
    const isGap = !studentSkills.some((ss) => ss === lower || ss.includes(lower) || lower.includes(ss));

    let matchedTemplate = false;
    for (const [templateKey, templateTasks] of Object.entries(SKILL_TASK_TEMPLATES)) {
      if (lower.includes(templateKey) || templateKey.includes(lower)) {
        matchedTemplate = true;
        for (const t of templateTasks) {
          const title = isGap ? `[Skill Gap] ${t.title}` : t.title;
          addTask(title, t.category, isGap ? 'HIGH' : t.priority);
        }
      }
    }

    if (!matchedTemplate) {
      addTask(
        isGap
          ? `[Skill Gap] Learn fundamentals and build a small practice exercise in ${skill}`
          : `Review core concepts and common interview questions in ${skill}`,
        'Technical Skills',
        isGap ? 'HIGH' : 'MEDIUM'
      );
    }
  }

  // Role & DSA fundamentals (targeted to software/engineering/analyst roles)
  const roleLower = `${opportunity.jobTitle || ''} ${opportunity.jobDescription || ''}`.toLowerCase();
  if (/developer|engineer|software|sde|intern|full[\s-]*stack|backend|frontend/i.test(roleLower)) {
    addTask('Practise arrays, strings, hash maps, and recursion coding problems', 'DSA & Coding', 'HIGH');
  }
  if (/analyst|quant|data/i.test(roleLower)) {
    addTask('Practise quantitative aptitude, probability, and analytical problem-solving', 'Aptitude & Analytics', 'HIGH');
  }

  // Assessment-specific task if specified
  if (
    opportunity.assessmentInfo &&
    opportunity.assessmentInfo.toLowerCase() !== 'not specified'
  ) {
    addTask(
      `Prepare specifically for stated assessment format: ${opportunity.assessmentInfo.slice(0, 140)}`,
      'Assessment Prep',
      'HIGH'
    );
  }

  // Universal relevant interview readiness tasks
  addTask(
    `Prepare crisp 2-minute walkthroughs of your top academic projects relevant to ${opportunity.companyName}`,
    'Project Explanation',
    'MEDIUM'
  );
  addTask(
    `Practise technical & behavioral interview questions for ${opportunity.jobTitle} at ${opportunity.companyName}`,
    'Interview Readiness',
    'MEDIUM'
  );

  return tasks.slice(0, 8);
}

module.exports = { buildPreparationPlan };
