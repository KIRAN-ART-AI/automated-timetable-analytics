import { DatasetState, LiteratureEntry } from '../types/timetable';

export const DEFAULT_PERIOD_LABELS = [
  '09:00–09:50',
  '09:50–10:40',
  '11:00–11:50',
  '11:50–12:40',
  '01:40–02:30',
  '02:30–03:20',
  '03:20–04:10',
  '04:10–05:00',
];

export const ALL_WEEK_DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

export const DEFAULT_DATASET: DatasetState = {
  config: {
    workingDays: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri'],
    periodsPerDay: 6,
    periodLabels: DEFAULT_PERIOD_LABELS.slice(0, 6),
  },
  sections: [
    { id: 'sec-a', name: 'CSE-A', semester: 5, studentCount: 60 },
    { id: 'sec-b', name: 'CSE-B', semester: 5, studentCount: 60 },
    { id: 'sec-c', name: 'CSE-C', semester: 3, studentCount: 58 },
    { id: 'sec-d', name: 'CSE-D', semester: 3, studentCount: 56 },
  ],
  faculty: [
    { id: 'fac-1', name: 'Ms. P. Anusha', shortName: 'P. Anusha', department: 'CSE', maxPeriodsPerWeek: 20 },
    { id: 'fac-2', name: 'Dr. R. Srinivas', shortName: 'R. Srinivas', department: 'CSE', maxPeriodsPerWeek: 18 },
    { id: 'fac-3', name: 'Mr. K. Venkatesh', shortName: 'K. Venkatesh', department: 'CSE', maxPeriodsPerWeek: 20 },
    { id: 'fac-4', name: 'Mrs. S. Lakshmi', shortName: 'S. Lakshmi', department: 'CSE', maxPeriodsPerWeek: 20 },
    { id: 'fac-5', name: 'Dr. M. Prasad', shortName: 'M. Prasad', department: 'CSE', maxPeriodsPerWeek: 18 },
    { id: 'fac-6', name: 'Mr. T. Rajesh', shortName: 'T. Rajesh', department: 'CSE', maxPeriodsPerWeek: 20 },
    { id: 'fac-7', name: 'Ms. N. Kavitha', shortName: 'N. Kavitha', department: 'CSE', maxPeriodsPerWeek: 20 },
    { id: 'fac-8', name: 'Mr. B. Naveen', shortName: 'B. Naveen', department: 'CSE', maxPeriodsPerWeek: 18 },
  ],
  rooms: [
    { id: 'rm-301', name: 'Room 301', type: 'lecture', capacity: 65 },
    { id: 'rm-302', name: 'Room 302', type: 'lecture', capacity: 65 },
    { id: 'rm-303', name: 'Room 303', type: 'lecture', capacity: 60 },
    { id: 'rm-304', name: 'Room 304', type: 'lecture', capacity: 60 },
    { id: 'lab-1', name: 'CSE Lab 1', type: 'lab', capacity: 60 },
    { id: 'lab-2', name: 'CSE Lab 2', type: 'lab', capacity: 60 },
  ],
  subjects: [
    // CSE-A (26 periods/week)
    { id: 'sub-a1', code: 'CS501', name: 'Database Systems', sectionId: 'sec-a', facultyId: 'fac-1', periodsPerWeek: 4, roomType: 'lecture' },
    { id: 'sub-a2', code: 'CS502', name: 'Computer Networks', sectionId: 'sec-a', facultyId: 'fac-2', periodsPerWeek: 4, roomType: 'lecture' },
    { id: 'sub-a3', code: 'CS503', name: 'Design & Analysis of Algorithms', sectionId: 'sec-a', facultyId: 'fac-3', periodsPerWeek: 4, roomType: 'lecture' },
    { id: 'sub-a4', code: 'CS504', name: 'Software Engineering', sectionId: 'sec-a', facultyId: 'fac-4', periodsPerWeek: 3, roomType: 'lecture' },
    { id: 'sub-a5', code: 'CS505', name: 'Compiler Design', sectionId: 'sec-a', facultyId: 'fac-5', periodsPerWeek: 4, roomType: 'lecture' },
    { id: 'sub-a6', code: 'CS506', name: 'Web Technologies', sectionId: 'sec-a', facultyId: 'fac-6', periodsPerWeek: 3, roomType: 'lecture' },
    { id: 'sub-a7', code: 'CS507L', name: 'DBMS Lab', sectionId: 'sec-a', facultyId: 'fac-1', periodsPerWeek: 2, roomType: 'lab' },
    { id: 'sub-a8', code: 'CS508L', name: 'Networks Lab', sectionId: 'sec-a', facultyId: 'fac-2', periodsPerWeek: 2, roomType: 'lab' },

    // CSE-B (26 periods/week)
    { id: 'sub-b1', code: 'CS501', name: 'Database Systems', sectionId: 'sec-b', facultyId: 'fac-1', periodsPerWeek: 4, roomType: 'lecture' },
    { id: 'sub-b2', code: 'CS502', name: 'Computer Networks', sectionId: 'sec-b', facultyId: 'fac-2', periodsPerWeek: 4, roomType: 'lecture' },
    { id: 'sub-b3', code: 'CS503', name: 'Design & Analysis of Algorithms', sectionId: 'sec-b', facultyId: 'fac-3', periodsPerWeek: 4, roomType: 'lecture' },
    { id: 'sub-b4', code: 'CS504', name: 'Software Engineering', sectionId: 'sec-b', facultyId: 'fac-4', periodsPerWeek: 3, roomType: 'lecture' },
    { id: 'sub-b5', code: 'CS505', name: 'Compiler Design', sectionId: 'sec-b', facultyId: 'fac-5', periodsPerWeek: 4, roomType: 'lecture' },
    { id: 'sub-b6', code: 'CS506', name: 'Web Technologies', sectionId: 'sec-b', facultyId: 'fac-6', periodsPerWeek: 3, roomType: 'lecture' },
    { id: 'sub-b7', code: 'CS507L', name: 'DBMS Lab', sectionId: 'sec-b', facultyId: 'fac-7', periodsPerWeek: 2, roomType: 'lab' },
    { id: 'sub-b8', code: 'CS508L', name: 'Networks Lab', sectionId: 'sec-b', facultyId: 'fac-8', periodsPerWeek: 2, roomType: 'lab' },

    // CSE-C (25 periods/week)
    { id: 'sub-c1', code: 'CS301', name: 'Operating Systems', sectionId: 'sec-c', facultyId: 'fac-7', periodsPerWeek: 4, roomType: 'lecture' },
    { id: 'sub-c2', code: 'CS302', name: 'Data Structures', sectionId: 'sec-c', facultyId: 'fac-8', periodsPerWeek: 4, roomType: 'lecture' },
    { id: 'sub-c3', code: 'CS303', name: 'Discrete Mathematics', sectionId: 'sec-c', facultyId: 'fac-4', periodsPerWeek: 4, roomType: 'lecture' },
    { id: 'sub-c4', code: 'CS304', name: 'Computer Organization', sectionId: 'sec-c', facultyId: 'fac-6', periodsPerWeek: 4, roomType: 'lecture' },
    { id: 'sub-c5', code: 'CS305', name: 'Object-Oriented Programming', sectionId: 'sec-c', facultyId: 'fac-3', periodsPerWeek: 3, roomType: 'lecture' },
    { id: 'sub-c6', code: 'CS306L', name: 'Data Structures Lab', sectionId: 'sec-c', facultyId: 'fac-8', periodsPerWeek: 3, roomType: 'lab' },
    { id: 'sub-c7', code: 'CS307L', name: 'OS Lab', sectionId: 'sec-c', facultyId: 'fac-7', periodsPerWeek: 3, roomType: 'lab' },

    // CSE-D (25 periods/week)
    { id: 'sub-d1', code: 'CS301', name: 'Operating Systems', sectionId: 'sec-d', facultyId: 'fac-5', periodsPerWeek: 4, roomType: 'lecture' },
    { id: 'sub-d2', code: 'CS302', name: 'Data Structures', sectionId: 'sec-d', facultyId: 'fac-8', periodsPerWeek: 4, roomType: 'lecture' },
    { id: 'sub-d3', code: 'CS303', name: 'Discrete Mathematics', sectionId: 'sec-d', facultyId: 'fac-4', periodsPerWeek: 4, roomType: 'lecture' },
    { id: 'sub-d4', code: 'CS304', name: 'Computer Organization', sectionId: 'sec-d', facultyId: 'fac-6', periodsPerWeek: 4, roomType: 'lecture' },
    { id: 'sub-d5', code: 'CS305', name: 'Object-Oriented Programming', sectionId: 'sec-d', facultyId: 'fac-1', periodsPerWeek: 3, roomType: 'lecture' },
    { id: 'sub-d6', code: 'CS306L', name: 'Data Structures Lab', sectionId: 'sec-d', facultyId: 'fac-3', periodsPerWeek: 3, roomType: 'lab' },
    { id: 'sub-d7', code: 'CS307L', name: 'OS Lab', sectionId: 'sec-d', facultyId: 'fac-5', periodsPerWeek: 3, roomType: 'lab' },
  ],
};

export const LITERATURE_SURVEY: LiteratureEntry[] = [
  {
    id: 1,
    authors: 'M. C. Chen, S. N. Sze, S. L. Goh, N. R. Sabar, G. Kendall',
    year: 2021,
    title: 'A survey of university course timetabling problem: Perspectives, trends and opportunities',
    venue: 'IEEE Access, vol. 9, pp. 106515–106529',
    focus: 'Surveys university course timetabling methods; finds them under-used in real settings.',
    projectLink: 'Practical web application for everyday departmental data.',
    isBasePaper: true,
  },
  {
    id: 2,
    authors: 'J. S. Tan, S. L. Goh, G. Kendall, N. R. Sabar',
    year: 2021,
    title: 'A survey of the state-of-the-art of optimisation methodologies in school timetabling problems',
    venue: 'Expert Syst. Appl., vol. 165, Art. no. 113943',
    focus: 'Surveys optimization methods for school timetabling.',
    projectLink: 'Working interface with real-time clash checking.',
  },
  {
    id: 3,
    authors: 'T. Thepphakorn, P. Pongcharoen',
    year: 2020,
    title: 'Performance improvement strategies on cuckoo search algorithms for solving the university course timetabling problem',
    venue: 'Expert Syst. Appl., vol. 161, Art. no. 113732',
    focus: 'Improves cuckoo search for course timetabling to reduce operating cost.',
    projectLink: 'Lightweight constraint-based backtracking scheduler.',
  },
  {
    id: 4,
    authors: 'J.-P. Boufflet, T. Arbaoui, A. Moukrim',
    year: 2021,
    title: 'The student scheduling problem at Université de Technologie de Compiègne',
    venue: 'Expert Syst. Appl., vol. 175, Art. no. 114735',
    focus: 'Model to schedule students who choose their own courses at one university.',
    projectLink: 'Configurable institutional data management.',
  },
  {
    id: 5,
    authors: 'S. Ceschia, L. Di Gaspero, A. Schaerf',
    year: 2023,
    title: 'Educational timetabling: Problems, benchmarks, and state-of-the-art results',
    venue: 'Eur. J. Oper. Res., vol. 308, no. 1, pp. 1–18',
    focus: 'Reviews standard formulations, benchmarks, and best results.',
    projectLink: 'Practical generation, visualization, and review dashboard.',
  },
  {
    id: 6,
    authors: 'M. Davison, A. Kheiri, K. G. Zografos',
    year: 2025,
    title: 'Modelling and solving the university course timetabling problem with hybrid teaching considerations',
    venue: 'J. Sched., vol. 28, no. 2, pp. 195–215',
    focus: 'Multi-objective model for hybrid online and in-person teaching.',
    projectLink: 'Focused, clash-free in-person academic scheduling.',
  },
];
