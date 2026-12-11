const fs = require('fs');
const path = require('path');
const PDFDocument = require('../backend/node_modules/pdfkit');

const OUT_DIR = __dirname;

function createPdf(filename, title, lines) {
  return new Promise((resolve, reject) => {
    const filePath = path.join(OUT_DIR, filename);
    const doc = new PDFDocument({ margin: 50, compress: false, pdfVersion: '1.4' });
    const stream = fs.createWriteStream(filePath);
    stream.on('finish', () => resolve(filePath));
    stream.on('error', reject);
    doc.pipe(stream);

    doc.fontSize(18).fillColor('#0F2A4A').text(title, { underline: true });
    doc.moveDown(0.8);
    doc.fontSize(11).fillColor('#1E293B');

    for (const line of lines) {
      if (line === '') {
        doc.moveDown(0.5);
      } else {
        doc.text(line, { lineGap: 4 });
      }
    }

    doc.end();
  });
}

async function run() {
  const futureDate1 = new Date(Date.now() + 10 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
  const futureDate2 = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);

  await createPdf(
    '01_ABC_Technologies_Software_Developer_Eligible.pdf',
    'CAMPUS PLACEMENT NOTIFICATION - 2027 BATCH',
    [
      'Company Name: ABC Technologies',
      'Job Title: Software Developer',
      'Job Location: Pune, India',
      'Salary: 10.5 LPA CTC',
      `Application Deadline: ${futureDate1}`,
      '',
      'Job Description: Join our core engineering team to build enterprise Java and React web applications, design relational databases, and deliver clean RESTful microservices.',
      '',
      'Required Degree: B.Tech',
      'Eligible Departments: CSE, IT',
      'Minimum CGPA: 7.0',
      '10th Percentage: 75%',
      '12th Percentage: 75%',
      'Active Backlogs: No active backlogs allowed',
      'Required Technical Skills: Java, SQL, React, JavaScript, Data Structures',
      'Assessment Information: Online Coding Test (Java/DSA + SQL MCQs) followed by 2 Technical Interviews and 1 HR round.',
      'Other Eligibility Conditions: Must be available for full-time joining in June 2027.',
    ]
  );

  await createPdf(
    '02_Vertex_Quant_Systems_Analyst_NotEligible.pdf',
    'CAMPUS RECRUITMENT DRIVE - SYSTEMS ANALYST',
    [
      'Company Name: Vertex Quant Solutions',
      'Job Title: Systems Analyst',
      'Job Location: Bengaluru, India',
      'CTC: 18 LPA',
      `Application Deadline: ${futureDate2}`,
      '',
      'Job Description: Work on high-frequency analytics systems, distributed C++ services, and algorithmic performance profiling.',
      '',
      'Required Degree: B.Tech',
      'Eligible Departments: CSE',
      'Minimum CGPA: 8.5',
      '10th Percentage: 90%',
      '12th Percentage: 85%',
      'Active Backlogs: No active backlogs allowed',
      'Required Technical Skills: C++, Python, SQL, Algorithms',
      'Assessment Information: 2-hour proctored algorithmic test followed by technical panel.',
      'Other Eligibility Conditions: Candidates must strictly satisfy all academic cutoffs.',
    ]
  );

  await createPdf(
    '03_NovaCloud_Intern_NeedsReview.pdf',
    'INTERNSHIP NOTIFICATION - NOVACLOUD INC.',
    [
      'Company Name: NovaCloud Inc.',
      'Job Title: Cloud Platform Intern',
      'Job Location: Remote / Hyderabad',
      'Stipend: 35,000 per month',
      'Application Deadline: Not specified',
      '',
      'Job Description: Collaborate with cloud platform engineers on Kubernetes tooling, Docker automation, and Python monitoring scripts.',
      '',
      'Required Degree: B.Tech',
      'Eligible Departments: To be announced',
      'Active Backlogs: Not specified',
      'Required Technical Skills: Python, Docker, Linux, AWS',
      'Assessment Information: Resume shortlisting and technical interview.',
      'Other Eligibility Conditions: CGPA and department cutoffs are TBD and will be confirmed during the pre-placement talk.',
    ]
  );

  console.log('[Demo PDFs] Generated 3 synthetic placement PDFs in demo-pdfs/.');
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
