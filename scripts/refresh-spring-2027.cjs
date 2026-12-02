const fs = require('node:fs');
const path = require('node:path');

const TERM_CODE = 20271;
const YEAR = '2026-27';
const TERM = 'spring';
const PROGRAMS = ['ACAD', 'IDSN', 'PRIN'];
const API = 'https://classes.usc.edu/api/Courses/CoursesByTermSchoolProgram';
const SOURCE_URL = 'https://classes.usc.edu/term/20271/catalogue/school';
const ROOT = path.join(__dirname, '..');
const DATA_FILE = path.join(ROOT, 'data.json');

async function fetchProgram(program) {
  const url = new URL(API);
  url.searchParams.set('termCode', TERM_CODE);
  url.searchParams.set('school', 'ACAD');
  url.searchParams.set('program', program);
  const response = await fetch(url, { signal: AbortSignal.timeout(60_000) });
  if (!response.ok) throw new Error(`${program} request failed: ${response.status}`);
  const payload = await response.json();
  if (payload.termCode !== TERM_CODE || !Array.isArray(payload.courses) || !payload.courses.length) {
    throw new Error(`Invalid or empty ${program} response`);
  }
  return { program, courses: payload.courses };
}

function numberOrNull(value) {
  const number = Number(value);
  return Number.isFinite(number) ? number : null;
}

async function main() {
  const data = JSON.parse(fs.readFileSync(DATA_FILE, 'utf8'));
  if (!Array.isArray(data.records) || !Array.isArray(data.sources)) {
    throw new Error('data.json must contain records and sources arrays.');
  }

  const lists = await Promise.all(PROGRAMS.map(fetchProgram));
  const sections = new Map();
  for (const list of lists) {
    for (const course of list.courses) {
      const code = course.scheduledCourseCode;
      const prefix = code?.prefix;
      if (!PROGRAMS.includes(prefix)) continue;
      for (const section of course.sections || []) {
        if (section.termCode !== TERM_CODE) throw new Error(`Unexpected section term: ${section.sisSectionId}`);
        const id = String(section.sisSectionId || '');
        if (!id) throw new Error('USC response contains a section without sisSectionId.');
        // Cross-listed sections can occur in more than one program response.
        if (!sections.has(id) || list.program === prefix) sections.set(id, { course, section, code });
      }
    }
  }

  const records = [...sections.values()].map(({ course, section, code }) => {
    const capacity = numberOrNull(section.totalSeats);
    const enrolled = numberOrNull(section.registeredSeats);
    if (capacity === null || enrolled === null || capacity < 0 || enrolled < 0) {
      throw new Error(`Invalid seat counts for section ${section.sisSectionId}.`);
    }
    const units = (section.units || []).map(numberOrNull).filter(value => value !== null);
    // The dashboard's documented policy is to use one credit if USC reports no single fixed unit value.
    const credits = units.length === 1 ? units[0] : 1;
    return {
      capacity,
      course: code.courseSpace,
      credits,
      enrolled,
      number: code.number,
      prefix: code.prefix,
      section: String(section.sisSectionId),
      session: null,
      source: SOURCE_URL,
      term: TERM,
      title: course.name,
      unitType: null,
      year: YEAR,
    };
  }).sort((a, b) => a.course.localeCompare(b.course) || a.section.localeCompare(b.section));

  if (!records.length) throw new Error('No IYA sections returned; preserving the prior snapshot.');
  const now = new Date().toISOString();
  data.records = data.records.filter(record => !(record.year === YEAR && record.term === TERM)).concat(records);
  data.sources = data.sources.filter(source => !(source.year === YEAR && source.term === TERM)).concat({
    available: true,
    excluded: 0,
    originalAsOf: null,
    retrievedAt: now,
    sections: records.length,
    sourceType: 'USC API snapshot',
    term: TERM,
    url: SOURCE_URL,
    year: YEAR,
  });
  data.preparedAt = now;
  fs.writeFileSync(DATA_FILE, JSON.stringify(data, null, 2) + '\n');
  console.log(`Refreshed ${records.length} Spring 2027 IYA sections.`);
}

main().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
