const { normalizeStringArray } = require('../utils/sanitize');

const DEGREE_ALIASES = {
  btech: ['b.tech', 'btech', 'b.e', 'be', 'bachelor of technology', 'bachelor of engineering'],
  be: ['b.tech', 'btech', 'b.e', 'be', 'bachelor of technology', 'bachelor of engineering'],
  mtech: ['m.tech', 'mtech', 'm.e', 'me', 'master of technology'],
  mca: ['mca', 'master of computer applications'],
  bsc: ['b.sc', 'bsc', 'bachelor of science'],
  bca: ['bca', 'bachelor of computer applications'],
};

const DEPARTMENT_ALIASES = {
  cse: ['cse', 'computer science', 'computer science and engineering', 'cs', 'comp sci', 'cs&e'],
  it: ['it', 'information technology', 'ise', 'information science'],
  ece: ['ece', 'electronics and communication', 'electronics and communication engineering', 'electronics'],
  eee: ['eee', 'electrical and electronics', 'electrical engineering', 'electrical'],
  aiml: ['aiml', 'ai & ml', 'ai/ml', 'artificial intelligence and machine learning', 'artificial intelligence'],
  ds: ['ds', 'data science', 'cse (data science)'],
  mech: ['mech', 'mechanical', 'mechanical engineering'],
  civil: ['civil', 'civil engineering'],
};

function normalizeToken(val) {
  return String(val || '')
    .toLowerCase()
    .replace(/\./g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function matchDepartment(studentDept, eligibleDepartments) {
  if (!eligibleDepartments || eligibleDepartments.length === 0) {
    return { status: 'NOT_SPECIFIED', detail: 'No specific department restriction stated.' };
  }

  const joined = eligibleDepartments.map(normalizeToken).join(' ');
  if (/\b(all|any)\b/.test(joined)) {
    return { status: 'PASS', detail: `All departments eligible (${eligibleDepartments.join(', ')}).` };
  }

  if (!studentDept || !studentDept.trim()) {
    return { status: 'MISSING_STUDENT_DATA', detail: 'Student department is missing from profile.' };
  }

  const normStudent = normalizeToken(studentDept);
  const studentSynonyms = new Set([normStudent]);
  for (const aliases of Object.values(DEPARTMENT_ALIASES)) {
    if (aliases.some((a) => normalizeToken(a) === normStudent || normStudent.includes(normalizeToken(a)))) {
      aliases.forEach((a) => studentSynonyms.add(normalizeToken(a)));
    }
  }

  const matched = eligibleDepartments.some((dept) => {
    const normDept = normalizeToken(dept);
    for (const syn of studentSynonyms) {
      if (normDept === syn || normDept.includes(syn) || syn.includes(normDept)) {
        return true;
      }
    }
    return false;
  });

  if (matched) {
    return {
      status: 'PASS',
      detail: `Student department (${studentDept}) is included in eligible departments (${eligibleDepartments.join(', ')}).`,
    };
  }

  return {
    status: 'FAIL',
    detail: `Student department (${studentDept}) is not in eligible departments (${eligibleDepartments.join(', ')}).`,
  };
}

function matchDegree(studentDegree, requiredDegree) {
  if (!requiredDegree || normalizeToken(requiredDegree) === 'not specified') {
    return { status: 'NOT_SPECIFIED', detail: 'No specific degree requirement stated.' };
  }

  const normReq = normalizeToken(requiredDegree);
  if (/\b(any|all)\b/.test(normReq)) {
    return { status: 'PASS', detail: `Any degree eligible (${requiredDegree}).` };
  }

  if (!studentDegree || !studentDegree.trim()) {
    return { status: 'MISSING_STUDENT_DATA', detail: 'Student degree is missing from profile.' };
  }

  const normStudent = normalizeToken(studentDegree);
  const studentAliases = new Set([normStudent]);
  for (const aliases of Object.values(DEGREE_ALIASES)) {
    if (aliases.some((a) => normalizeToken(a) === normStudent)) {
      aliases.forEach((a) => studentAliases.add(normalizeToken(a)));
    }
  }

  const reqTokens = normReq.split(/[,/|&]+|\bor\b/).map((s) => s.trim()).filter(Boolean);
  const matched = reqTokens.some((tok) => {
    for (const alias of studentAliases) {
      if (tok.includes(alias) || alias.includes(tok)) return true;
    }
    return false;
  });

  if (matched) {
    return { status: 'PASS', detail: `Student degree (${studentDegree}) matches requirement (${requiredDegree}).` };
  }

  return {
    status: 'FAIL',
    detail: `Student degree (${studentDegree}) does not match required degree (${requiredDegree}).`,
  };
}

/**
 * Evaluate student eligibility against extracted opportunity requirements.
 * Implements strict rules:
 * - Any failed mandatory condition => NOT_ELIGIBLE
 * - Missing/ambiguous required info (or incomplete student profile on required criteria) => NEEDS_REVIEW
 * - All specified mandatory conditions satisfied => ELIGIBLE
 * - Unspecified requirements are never treated as failures.
 */
function evaluateStudentEligibility(profile, opportunity) {
  const breakdown = [];
  const failedReasons = [];
  const reviewReasons = [];

  if (!profile) {
    return {
      status: 'NEEDS_REVIEW',
      explanation: 'Student profile is incomplete or missing. Please complete your academic profile to evaluate eligibility.',
      criteriaBreakdown: [],
      evaluationMode: 'DETERMINISTIC_RULES',
    };
  }

  // 1. CGPA
  if (opportunity.minCgpa !== null && opportunity.minCgpa !== undefined) {
    if (profile.cgpa === null || profile.cgpa === undefined) {
      const msg = `Student CGPA is missing; minimum required CGPA is ${opportunity.minCgpa}.`;
      breakdown.push({
        criterion: 'Minimum CGPA',
        required: `${opportunity.minCgpa}`,
        studentValue: 'Not provided',
        status: 'UNCERTAIN',
        detail: msg,
      });
      reviewReasons.push(msg);
    } else if (profile.cgpa >= opportunity.minCgpa) {
      breakdown.push({
        criterion: 'Minimum CGPA',
        required: `>= ${opportunity.minCgpa}`,
        studentValue: `${profile.cgpa}`,
        status: 'PASS',
        detail: `CGPA ${profile.cgpa} meets or exceeds minimum ${opportunity.minCgpa}.`,
      });
    } else {
      const msg = `CGPA ${profile.cgpa} is below the required minimum ${opportunity.minCgpa}.`;
      breakdown.push({
        criterion: 'Minimum CGPA',
        required: `>= ${opportunity.minCgpa}`,
        studentValue: `${profile.cgpa}`,
        status: 'FAIL',
        detail: msg,
      });
      failedReasons.push(msg);
    }
  } else {
    breakdown.push({
      criterion: 'Minimum CGPA',
      required: 'Not specified',
      studentValue: profile.cgpa !== null && profile.cgpa !== undefined ? `${profile.cgpa}` : 'Not provided',
      status: 'NOT_SPECIFIED',
      detail: 'No minimum CGPA requirement specified in notification.',
    });
  }

  // 2. Degree
  const degCheck = matchDegree(profile.degree, opportunity.requiredDegree);
  if (degCheck.status === 'PASS') {
    breakdown.push({
      criterion: 'Degree',
      required: opportunity.requiredDegree,
      studentValue: profile.degree,
      status: 'PASS',
      detail: degCheck.detail,
    });
  } else if (degCheck.status === 'FAIL') {
    breakdown.push({
      criterion: 'Degree',
      required: opportunity.requiredDegree,
      studentValue: profile.degree,
      status: 'FAIL',
      detail: degCheck.detail,
    });
    failedReasons.push(degCheck.detail);
  } else if (degCheck.status === 'MISSING_STUDENT_DATA') {
    breakdown.push({
      criterion: 'Degree',
      required: opportunity.requiredDegree,
      studentValue: 'Not provided',
      status: 'UNCERTAIN',
      detail: degCheck.detail,
    });
    reviewReasons.push(degCheck.detail);
  } else {
    breakdown.push({
      criterion: 'Degree',
      required: 'Not specified',
      studentValue: profile.degree || 'Not provided',
      status: 'NOT_SPECIFIED',
      detail: degCheck.detail,
    });
  }

  // 3. Department
  const eligibleDepts = normalizeStringArray(opportunity.eligibleDepartments);
  const deptCheck = matchDepartment(profile.department, eligibleDepts);
  if (deptCheck.status === 'PASS') {
    breakdown.push({
      criterion: 'Department',
      required: eligibleDepts.join(', '),
      studentValue: profile.department,
      status: 'PASS',
      detail: deptCheck.detail,
    });
  } else if (deptCheck.status === 'FAIL') {
    breakdown.push({
      criterion: 'Department',
      required: eligibleDepts.join(', '),
      studentValue: profile.department,
      status: 'FAIL',
      detail: deptCheck.detail,
    });
    failedReasons.push(deptCheck.detail);
  } else if (deptCheck.status === 'MISSING_STUDENT_DATA') {
    breakdown.push({
      criterion: 'Department',
      required: eligibleDepts.join(', '),
      studentValue: 'Not provided',
      status: 'UNCERTAIN',
      detail: deptCheck.detail,
    });
    reviewReasons.push(deptCheck.detail);
  } else {
    breakdown.push({
      criterion: 'Department',
      required: 'Not specified',
      studentValue: profile.department || 'Not provided',
      status: 'NOT_SPECIFIED',
      detail: deptCheck.detail,
    });
  }

  // 4. 10th Percentage
  if (opportunity.minTenthPercentage !== null && opportunity.minTenthPercentage !== undefined) {
    if (profile.tenthPercentage === null || profile.tenthPercentage === undefined) {
      const msg = `10th percentage is missing; minimum required is ${opportunity.minTenthPercentage}%.`;
      breakdown.push({
        criterion: '10th Percentage',
        required: `>= ${opportunity.minTenthPercentage}%`,
        studentValue: 'Not provided',
        status: 'UNCERTAIN',
        detail: msg,
      });
      reviewReasons.push(msg);
    } else if (profile.tenthPercentage >= opportunity.minTenthPercentage) {
      breakdown.push({
        criterion: '10th Percentage',
        required: `>= ${opportunity.minTenthPercentage}%`,
        studentValue: `${profile.tenthPercentage}%`,
        status: 'PASS',
        detail: `10th percentage (${profile.tenthPercentage}%) meets requirement (${opportunity.minTenthPercentage}%).`,
      });
    } else {
      const msg = `10th percentage (${profile.tenthPercentage}%) is below required ${opportunity.minTenthPercentage}%.`;
      breakdown.push({
        criterion: '10th Percentage',
        required: `>= ${opportunity.minTenthPercentage}%`,
        studentValue: `${profile.tenthPercentage}%`,
        status: 'FAIL',
        detail: msg,
      });
      failedReasons.push(msg);
    }
  } else {
    breakdown.push({
      criterion: '10th Percentage',
      required: 'Not specified',
      studentValue:
        profile.tenthPercentage !== null && profile.tenthPercentage !== undefined
          ? `${profile.tenthPercentage}%`
          : 'Not provided',
      status: 'NOT_SPECIFIED',
      detail: 'No 10th percentage requirement specified.',
    });
  }

  // 5. 12th Percentage
  if (opportunity.minTwelfthPercentage !== null && opportunity.minTwelfthPercentage !== undefined) {
    if (profile.twelfthPercentage === null || profile.twelfthPercentage === undefined) {
      const msg = `12th percentage is missing; minimum required is ${opportunity.minTwelfthPercentage}%.`;
      breakdown.push({
        criterion: '12th Percentage',
        required: `>= ${opportunity.minTwelfthPercentage}%`,
        studentValue: 'Not provided',
        status: 'UNCERTAIN',
        detail: msg,
      });
      reviewReasons.push(msg);
    } else if (profile.twelfthPercentage >= opportunity.minTwelfthPercentage) {
      breakdown.push({
        criterion: '12th Percentage',
        required: `>= ${opportunity.minTwelfthPercentage}%`,
        studentValue: `${profile.twelfthPercentage}%`,
        status: 'PASS',
        detail: `12th percentage (${profile.twelfthPercentage}%) meets requirement (${opportunity.minTwelfthPercentage}%).`,
      });
    } else {
      const msg = `12th percentage (${profile.twelfthPercentage}%) is below required ${opportunity.minTwelfthPercentage}%.`;
      breakdown.push({
        criterion: '12th Percentage',
        required: `>= ${opportunity.minTwelfthPercentage}%`,
        studentValue: `${profile.twelfthPercentage}%`,
        status: 'FAIL',
        detail: msg,
      });
      failedReasons.push(msg);
    }
  } else {
    breakdown.push({
      criterion: '12th Percentage',
      required: 'Not specified',
      studentValue:
        profile.twelfthPercentage !== null && profile.twelfthPercentage !== undefined
          ? `${profile.twelfthPercentage}%`
          : 'Not provided',
      status: 'NOT_SPECIFIED',
      detail: 'No 12th percentage requirement specified.',
    });
  }

  // 6. Active Backlogs
  const hasBacklogText =
    opportunity.backlogRequirement &&
    normalizeToken(opportunity.backlogRequirement) !== 'not specified';
  if (opportunity.maxActiveBacklogs !== null && opportunity.maxActiveBacklogs !== undefined) {
    const studentBacklogs = profile.activeBacklogs ?? 0;
    if (studentBacklogs <= opportunity.maxActiveBacklogs) {
      breakdown.push({
        criterion: 'Active Backlogs',
        required: `<= ${opportunity.maxActiveBacklogs}`,
        studentValue: `${studentBacklogs}`,
        status: 'PASS',
        detail: `Active backlogs (${studentBacklogs}) within allowed limit (${opportunity.maxActiveBacklogs}).`,
      });
    } else {
      const msg = `Student has ${studentBacklogs} active backlog(s), exceeding allowed maximum (${opportunity.maxActiveBacklogs}).`;
      breakdown.push({
        criterion: 'Active Backlogs',
        required: `<= ${opportunity.maxActiveBacklogs}`,
        studentValue: `${studentBacklogs}`,
        status: 'FAIL',
        detail: msg,
      });
      failedReasons.push(msg);
    }
  } else if (hasBacklogText && /tbd|unclear|verify|norms/i.test(opportunity.backlogRequirement)) {
    const msg = `Backlog policy is ambiguous ("${opportunity.backlogRequirement}").`;
    breakdown.push({
      criterion: 'Active Backlogs',
      required: opportunity.backlogRequirement,
      studentValue: `${profile.activeBacklogs ?? 0}`,
      status: 'UNCERTAIN',
      detail: msg,
    });
    reviewReasons.push(msg);
  } else {
    breakdown.push({
      criterion: 'Active Backlogs',
      required: 'Not specified',
      studentValue: `${profile.activeBacklogs ?? 0}`,
      status: 'NOT_SPECIFIED',
      detail: 'No backlog limit specified in notification.',
    });
  }

  // 7. Required Technical Skills (advisory/comparison + skill gap detection)
  const reqSkills = normalizeStringArray(opportunity.requiredSkills);
  const studentSkills = normalizeStringArray(profile.technicalSkills);
  if (reqSkills.length > 0) {
    const normStudentSkills = studentSkills.map(normalizeToken);
    const matchedSkills = reqSkills.filter((rs) =>
      normStudentSkills.some((ss) => ss === normalizeToken(rs) || ss.includes(normalizeToken(rs)) || normalizeToken(rs).includes(ss))
    );
    const missingSkills = reqSkills.filter((rs) => !matchedSkills.includes(rs));
    breakdown.push({
      criterion: 'Technical Skills',
      required: reqSkills.join(', '),
      studentValue: matchedSkills.length > 0 ? `Matched: ${matchedSkills.join(', ')}` : 'None matched',
      status: missingSkills.length === 0 ? 'PASS' : 'INFO',
      detail:
        missingSkills.length === 0
          ? `All ${reqSkills.length} listed skills matched.`
          : `Matched ${matchedSkills.length}/${reqSkills.length} listed skills. Skills to strengthen: ${missingSkills.join(', ')}.`,
    });
  } else {
    breakdown.push({
      criterion: 'Technical Skills',
      required: 'Not specified',
      studentValue: studentSkills.length > 0 ? studentSkills.join(', ') : 'None listed',
      status: 'NOT_SPECIFIED',
      detail: 'No specific technical skills listed.',
    });
  }

  // Check if academic criteria are missing or otherConditions indicate ambiguity
  const specifiedAcademicChecks = breakdown
    .slice(0, 6)
    .filter((item) => item.status !== 'NOT_SPECIFIED').length;

  const otherText = normalizeToken(opportunity.otherConditions);
  const hasAmbiguousOther =
    otherText &&
    otherText !== 'not specified' &&
    /(tbd|to be (?:announced|shared|finalized|confirmed)|unclear|pending|company norms|check with placement|pre-placement talk)/i.test(
      otherText
    );

  if (hasAmbiguousOther) {
    reviewReasons.push(`Additional eligibility notes require confirmation: "${opportunity.otherConditions}".`);
  }

  if (specifiedAcademicChecks === 0) {
    reviewReasons.push(
      'Core academic eligibility criteria (CGPA, degree, department, backlogs) were not specified in the notification.'
    );
  }

  // Final status decision
  let status = 'ELIGIBLE';
  let explanation = '';

  if (failedReasons.length > 0) {
    status = 'NOT_ELIGIBLE';
    explanation = `Not eligible because: ${failedReasons.join(' ')}`;
  } else if (reviewReasons.length > 0) {
    status = 'NEEDS_REVIEW';
    explanation = `Needs review because: ${reviewReasons.join(' ')}`;
  } else {
    status = 'ELIGIBLE';
    explanation = 'The student satisfies all specified academic and eligibility requirements.';
  }

  return {
    status,
    explanation,
    criteriaBreakdown: breakdown,
    evaluationMode: 'DETERMINISTIC_RULES',
  };
}

module.exports = { evaluateStudentEligibility };
