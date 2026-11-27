// utils.js — Pure helpers, validation, sanitization, and Bangladesh college starter catalog

export const ASSET_IMAGES = {
  adminAvatar: '/src/assets/images/admin_founder_avatar_1795816724820.jpg',
  campusBanner: '/src/assets/images/campus_dhaka_banner_1795816725000.jpg',
  studyPost: '/src/assets/images/student_study_post_1795816725401.jpg',
  brandCrest: '/src/assets/images/tgc_brand_crest_1795816724835.jpg',
};

export const BANGLADESH_COLLEGES = [
  {
    id: 'dhaka-college',
    name: 'Dhaka College',
    shortName: 'DC',
    division: 'Dhaka',
    address: 'Mirpur Road, New Market, Dhaka 1205',
    website: 'https://dhakacollege.edu.bd',
    established: '1841',
    eiin: '108126',
    logo: '',
    description: 'One of the oldest and most prestigious government colleges in Bangladesh, offering HSC, Honours, and Masters programmes across Science, Humanities, and Business Studies.',
    admissionInfo: 'HSC admission runs centrally via XI Class Admission System (xiclassadmission.gov.bd) based on SSC GPA. Science minimum GPA 5.00; Business Studies 4.75; Humanities 4.50. Honours & Masters follow National University & Dhaka University affiliated seven-college admission tests.'
  },
  {
    id: 'notre-dame-college',
    name: 'Notre Dame College, Dhaka',
    shortName: 'NDC',
    division: 'Dhaka',
    address: '2 Toyenbee Circular Road, Motijheel, Dhaka 1000',
    website: 'https://ndc.edu.bd',
    established: '1949',
    eiin: '108150',
    logo: '',
    description: 'Renowned higher secondary institution run by the Congregation of Holy Cross, celebrated for academic excellence, debate, science clubs, and disciplined campus life.',
    admissionInfo: 'Notre Dame College conducts its own written and viva admission test after SSC results. Applicants apply online through ndc.edu.bd with SSC transcript and recent photograph.'
  },
  {
    id: 'viqarunnisa-noon-college',
    name: 'Viqarunnisa Noon School & College',
    shortName: 'VNSC',
    division: 'Dhaka',
    address: '1/A New Bailey Road, Ramna, Dhaka 1000',
    website: 'https://vnsc.edu.bd',
    established: '1952',
    eiin: '108357',
    logo: '',
    description: 'Leading girls institution in Bangladesh known for top HSC board merit positions, cultural clubs, and STEM olympiad winners.',
    admissionInfo: 'XI Class Admission through central board portal for Bangla and English versions across Science, Business Studies, and Humanities.'
  },
  {
    id: 'holy-cross-college',
    name: 'Holy Cross College, Dhaka',
    shortName: 'HCC',
    division: 'Dhaka',
    address: 'Tejgaon, Dhaka 1215',
    website: 'https://hcc.edu.bd',
    established: '1950',
    eiin: '108533',
    logo: '',
    description: 'Premier missionary girls college in Tejgaon dedicated to holistic education, leadership, and community service.',
    admissionInfo: 'Independent written and oral admission evaluation following SSC publication; application forms open online on the official college portal.'
  },
  {
    id: 'rajuk-uttara-model-college',
    name: 'RAJUK Uttara Model College',
    shortName: 'RUMC',
    division: 'Dhaka',
    address: 'Sector 6, Uttara Model Town, Dhaka 1230',
    website: 'https://rajukcollege.edu.bd',
    established: '1994',
    eiin: '108573',
    logo: '',
    description: 'Autonomous model college in Uttara offering Morning and Day shifts across Bangla and English mediums.',
    admissionInfo: 'Central XI Class online merit selection; high SSC GPA cutoffs in Science and Business Studies.'
  },
  {
    id: 'dhaka-city-college',
    name: 'Dhaka City College',
    shortName: 'DCC',
    division: 'Dhaka',
    address: 'Road 2, Dhanmondi R/A, Dhaka 1205',
    website: 'https://dhakacitycollege.edu.bd',
    established: '1957',
    eiin: '107977',
    logo: '',
    description: 'Prominent college in Dhanmondi offering HSC, BBA, CSE, and Honours degrees under National University.',
    admissionInfo: 'HSC admission via central education board portal; Honours & BBA professional programmes via National University admission portal.'
  },
  {
    id: 'eden-mohila-college',
    name: 'Eden Mohila College',
    shortName: 'EMC',
    division: 'Dhaka',
    address: 'Azimpur Road, Lalbagh, Dhaka 1205',
    website: 'https://eden.gov.bd',
    established: '1873',
    eiin: '108131',
    logo: '',
    description: 'Historic women’s higher education institution in South Asia offering undergraduate and postgraduate degrees across 22 departments.',
    admissionInfo: 'Undergraduate Honours admission conducted under Dhaka University Affiliated Seven Colleges admission cycle.'
  },
  {
    id: 'govt-titumir-college',
    name: 'Government Titumir College',
    shortName: 'GTC',
    division: 'Dhaka',
    address: 'AK Khandakar Road, Mohakhali, Dhaka 1213',
    website: 'https://titumircollege.gov.bd',
    established: '1968',
    eiin: '107965',
    logo: '',
    description: 'One of the largest public colleges in Dhaka by enrollment, offering Honours and Masters across Arts, Science, and Commerce.',
    admissionInfo: 'Admission follows Dhaka University Affiliated Seven Colleges test schedule.'
  },
  {
    id: 'chittagong-college',
    name: 'Chittagong College',
    shortName: 'CC',
    division: 'Chattogram',
    address: 'College Road, Chawkbazar, Chattogram 4203',
    website: 'https://ctgcollege.gov.bd',
    established: '1869',
    eiin: '104300',
    logo: '',
    description: 'Flagship government college of Chattogram division with a rich heritage in science, literature, and National University honours programmes.',
    admissionInfo: 'HSC admission through Chattogram Education Board central portal; Honours via National University merit list.'
  },
  {
    id: 'mohsin-college-ctg',
    name: 'Govt. Hazi Mohammad Mohsin College',
    shortName: 'GHMMC',
    division: 'Chattogram',
    address: 'College Road, Chawkbazar, Chattogram 4203',
    website: 'https://mohsincollege.gov.bd',
    established: '1874',
    eiin: '104302',
    logo: '',
    description: 'Iconic hilltop heritage campus in Chattogram offering HSC and Honours degrees.',
    admissionInfo: 'HSC admission through central board merit ranking; Honours under National University guidelines.'
  },
  {
    id: 'rajshahi-college',
    name: 'Rajshahi College',
    shortName: 'RC',
    division: 'Rajshahi',
    address: 'Shaheb Bazar, Boalia, Rajshahi 6000',
    website: 'https://rc.gov.bd',
    established: '1873',
    eiin: '126474',
    logo: '',
    description: 'Consistently top-ranked National University college in Bangladesh overlooking the Padma river corridor.',
    admissionInfo: 'HSC admission through Rajshahi Board central system; Honours & Masters admission via NU central portal.'
  },
  {
    id: 'sylhet-mc-college',
    name: 'Murari Chand (MC) College, Sylhet',
    shortName: 'MCC',
    division: 'Sylhet',
    address: 'Tilagarh, Sylhet 3100',
    website: 'https://mccollege.edu.bd',
    established: '1892',
    eiin: '130443',
    logo: '',
    description: 'Historic scenic college in Tilagarh, Sylhet, famed for its lush green campus and academic leadership in Sylhet division.',
    admissionInfo: 'HSC admission via Sylhet Board portal; Honours and Masters under National University.'
  },
  {
    id: 'bl-college-khulna',
    name: 'Govt. Brajalal (BL) College, Khulna',
    shortName: 'BLC',
    division: 'Khulna',
    address: 'Daulatpur, Khulna 9202',
    website: 'https://blcollege.edu.bd',
    established: '1902',
    eiin: '117033',
    logo: '',
    description: 'Premier higher education institution in Khulna located along the Bhairab river.',
    admissionInfo: 'Honours & Masters admission via National University merit system.'
  },
  {
    id: 'bm-college-barishal',
    name: 'Govt. Brojomohun (BM) College, Barishal',
    shortName: 'BMC',
    division: 'Barishal',
    address: 'BM College Road, Barishal 8200',
    website: 'https://bmcollege.gov.bd',
    established: '1889',
    eiin: '100772',
    logo: '',
    description: 'Historic seat of learning in southern Bangladesh founded by Mahatma Aswini Kumar Dutta.',
    admissionInfo: 'HSC admission via Barishal Board central portal; Honours via National University.'
  },
  {
    id: 'carmichael-college-rangpur',
    name: 'Carmichael College, Rangpur',
    shortName: 'CCR',
    division: 'Rangpur',
    address: 'Lalbagh, Rangpur 5400',
    website: 'https://ccr.gov.bd',
    established: '1916',
    eiin: '127488',
    logo: '',
    description: 'Architectural landmark and leading educational hub in northern Bangladesh set across a 300-acre green campus.',
    admissionInfo: 'HSC & Honours admissions follow Dinajpur Board and National University central schedules.'
  },
  {
    id: 'ananda-mohan-college',
    name: 'Ananda Mohan College, Mymensingh',
    shortName: 'AMC',
    division: 'Mymensingh',
    address: 'College Road, Mymensingh 2200',
    website: 'https://amc.gov.bd',
    established: '1908',
    eiin: '111895',
    logo: '',
    description: 'Distinguished public college serving Mymensingh division with HSC, Honours, and Masters faculties.',
    admissionInfo: 'HSC via Mymensingh Board online admission; Honours via National University.'
  },
  {
    id: 'comilla-victoria-college',
    name: 'Cumilla Victoria Government College',
    shortName: 'CVGC',
    division: 'Chattogram',
    address: 'Kandirpar / Dharmapur, Cumilla 3500',
    website: 'https://cvgc.edu.bd',
    established: '1899',
    eiin: '105824',
    logo: '',
    description: 'Dual-campus heritage institution in Cumilla serving HSC and University-level students.',
    admissionInfo: 'HSC via Cumilla Education Board; Honours via National University.'
  },
  {
    id: 'azizul-haque-college',
    name: 'Govt. Azizul Haque College, Bogura',
    shortName: 'GAHC',
    division: 'Rajshahi',
    address: 'Satmatha / Kamaragari, Bogura 5800',
    website: 'https://ahcollege.gov.bd',
    established: '1939',
    eiin: '119248',
    logo: '',
    description: 'Leading northern academic centre renowned for consistent board & honours distinctions.',
    admissionInfo: 'HSC via Rajshahi Board; Honours & Masters via National University.'
  }
];

export const SEED_WELCOME = {
  enabled: true,
  adminName: 'Tanvir Ahmed',
  adminPhoto: ASSET_IMAGES.adminAvatar,
  adminIntro: 'Founder & Lead Administrator of TG College — building a safe, connected digital campus for every college student across Bangladesh.',
  facebookUrl: 'https://www.facebook.com/',
  welcomeMessage: 'Welcome to TG College. Connect with classmates across all 64 districts, follow verified college notices, share study notes, and explore class & exam routines in one place.'
};

export const SEED_BRANDING = {
  siteName: 'TG College',
  tagline: 'Bangladesh Student Social Network',
  logoUrl: ASSET_IMAGES.brandCrest,
  primaryColor: '#1877F2',
  allowPublicRegistration: true,
  allowVideoUploads: true,
  maintenanceMode: false,
  announcementBanner: ''
};

export const SEED_USERS = [
  {
    uid: 'seed-admin-1',
    fullName: 'Tanvir Ahmed',
    email: 'admin@tgcollege.edu.bd',
    role: 'super_admin',
    verified: true,
    status: 'active',
    collegeId: 'dhaka-college',
    collegeName: 'Dhaka College',
    department: 'Computer Science & ICT',
    academicYear: 'Alumni · Batch 2020',
    studentId: 'DC-2020-001',
    bio: 'Founder of TG College. Helping Bangladeshi college students collaborate across campuses.',
    photoURL: ASSET_IMAGES.adminAvatar,
    coverURL: ASSET_IMAGES.campusBanner,
    privacyProfile: 'public',
    privacyFriends: 'public',
    onlineStatus: true,
    friends: ['seed-student-1', 'seed-student-2']
  },
  {
    uid: 'seed-student-1',
    fullName: 'Nusrat Jahan Mim',
    email: 'nusrat.mim@example.com',
    role: 'student',
    verified: true,
    status: 'active',
    collegeId: 'viqarunnisa-noon-college',
    collegeName: 'Viqarunnisa Noon School & College',
    department: 'Science',
    academicYear: 'HSC 2nd Year',
    studentId: 'VNSC-24-412',
    bio: 'HSC Science student · Physics Olympiad regional finalist · Sharing higher math & ICT notes.',
    photoURL: '',
    coverURL: ASSET_IMAGES.campusBanner,
    privacyProfile: 'public',
    privacyFriends: 'public',
    onlineStatus: true,
    friends: ['seed-admin-1', 'seed-student-2']
  },
  {
    uid: 'seed-student-2',
    fullName: 'Mahmudul Hasan Rafi',
    email: 'mahmudul.rafi@example.com',
    role: 'student',
    verified: true,
    status: 'active',
    collegeId: 'notre-dame-college',
    collegeName: 'Notre Dame College, Dhaka',
    department: 'Science',
    academicYear: 'HSC 1st Year',
    studentId: 'NDC-25-108',
    bio: 'Notre Dame Debating Club member · Interested in robotics and university admission prep.',
    photoURL: '',
    coverURL: '',
    privacyProfile: 'public',
    privacyFriends: 'friends',
    onlineStatus: false,
    friends: ['seed-admin-1', 'seed-student-1']
  },
  {
    uid: 'seed-student-3',
    fullName: 'Farhana Yasmin',
    email: 'farhana.y@example.com',
    role: 'student',
    verified: false,
    status: 'active',
    collegeId: 'rajshahi-college',
    collegeName: 'Rajshahi College',
    department: 'Economics',
    academicYear: 'Honours 3rd Year',
    studentId: 'RC-ECO-309',
    bio: 'Honours in Economics at Rajshahi College. Exploring data analytics and public policy.',
    photoURL: '',
    coverURL: '',
    privacyProfile: 'public',
    privacyFriends: 'public',
    onlineStatus: true,
    friends: []
  },
  {
    uid: 'seed-student-4',
    fullName: 'Sajidul Islam Chowdhury',
    email: 'sajid.ctg@example.com',
    role: 'student',
    verified: true,
    status: 'active',
    collegeId: 'chittagong-college',
    collegeName: 'Chittagong College',
    department: 'Business Studies',
    academicYear: 'HSC 2nd Year',
    studentId: 'CC-BS-219',
    bio: 'Accounting & Finance enthusiast from Chattogram. Organizing inter-college quiz meets.',
    photoURL: '',
    coverURL: '',
    privacyProfile: 'public',
    privacyFriends: 'public',
    onlineStatus: false,
    friends: []
  }
];

export const SEED_POSTS = [
  {
    id: 'seed-post-1',
    authorId: 'seed-student-1',
    authorName: 'Nusrat Jahan Mim',
    authorPhoto: '',
    authorVerified: true,
    collegeId: 'viqarunnisa-noon-college',
    collegeName: 'Viqarunnisa Noon School & College',
    text: 'Compiled a complete formula sheet for HSC Physics 2nd Paper (Thermodynamics & Modern Physics) during today’s library study session with friends. Drop a comment if you want our group study schedule for next week!',
    media: [{ type: 'image', url: ASSET_IMAGES.studyPost }],
    likes: ['seed-admin-1', 'seed-student-2'],
    likeCount: 24,
    commentCount: 2,
    shareCount: 5,
    visibility: 'public',
    createdAtMs: Date.now() - 1000 * 60 * 48
  },
  {
    id: 'seed-post-2',
    authorId: 'seed-admin-1',
    authorName: 'Tanvir Ahmed',
    authorPhoto: ASSET_IMAGES.adminAvatar,
    authorVerified: true,
    collegeId: 'dhaka-college',
    collegeName: 'Dhaka College',
    text: 'All updated HSC Test Exam routines and official campus notices for Dhaka, Chattogram, Rajshahi, and Sylhet colleges are now organized inside the Colleges Directory. Students can check their department routine directly from the Colleges tab.',
    media: [{ type: 'image', url: ASSET_IMAGES.campusBanner }],
    likes: ['seed-student-1'],
    likeCount: 41,
    commentCount: 1,
    shareCount: 12,
    visibility: 'public',
    createdAtMs: Date.now() - 1000 * 60 * 60 * 4
  },
  {
    id: 'seed-post-3',
    authorId: 'seed-student-2',
    authorName: 'Mahmudul Hasan Rafi',
    authorPhoto: '',
    authorVerified: true,
    collegeId: 'notre-dame-college',
    collegeName: 'Notre Dame College, Dhaka',
    text: 'Inter-college Parliamentary Debate registration is open until Friday! Teams from Dhaka College, VNSC, Holy Cross, and Rajuk Uttara are already confirmed. Best of luck to every speaker representing their campus.',
    media: [],
    likes: ['seed-student-1'],
    likeCount: 18,
    commentCount: 0,
    shareCount: 3,
    visibility: 'public',
    createdAtMs: Date.now() - 1000 * 60 * 60 * 11
  }
];

export const SEED_COMMENTS = [
  {
    id: 'seed-comment-1',
    postId: 'seed-post-1',
    parentId: null,
    authorId: 'seed-student-2',
    authorName: 'Mahmudul Hasan Rafi',
    authorVerified: true,
    text: 'Please share the Thermodynamics summary! Our pre-test is next Sunday.',
    createdAtMs: Date.now() - 1000 * 60 * 32
  },
  {
    id: 'seed-comment-2',
    postId: 'seed-post-1',
    parentId: 'seed-comment-1',
    authorId: 'seed-student-1',
    authorName: 'Nusrat Jahan Mim',
    authorVerified: true,
    text: 'Sure Rafi! Posting the PDF notes right after evening class.',
    createdAtMs: Date.now() - 1000 * 60 * 21
  },
  {
    id: 'seed-comment-3',
    postId: 'seed-post-2',
    parentId: null,
    authorId: 'seed-student-3',
    authorName: 'Farhana Yasmin',
    authorVerified: false,
    text: 'Super helpful having Rajshahi College notices in one place.',
    createdAtMs: Date.now() - 1000 * 60 * 60 * 2
  }
];

export const SEED_TEACHERS = [
  {
    id: 'seed-teacher-1',
    collegeId: 'dhaka-college',
    name: 'Prof. Dr. AKM Rashidul Haque',
    designation: 'Professor & Head',
    department: 'Physics',
    qualification: 'PhD in Condensed Matter Physics (DU), MSc (First Class First)',
    bio: 'Over 22 years of teaching HSC and Honours Physics at Dhaka College. Author of multiple university admission reference guides.',
    contact: 'physics@dhakacollege.edu.bd',
    photoURL: ''
  },
  {
    id: 'seed-teacher-2',
    collegeId: 'dhaka-college',
    name: 'Shabnam Sultana',
    designation: 'Associate Professor',
    department: 'Information & Communication Technology',
    qualification: 'MSc in CSE (BUET), BSc (Hons)',
    bio: 'Mentors college programming clubs and national ICT olympiad teams.',
    contact: 'ict@dhakacollege.edu.bd',
    photoURL: ''
  },
  {
    id: 'seed-teacher-3',
    collegeId: 'notre-dame-college',
    name: 'Fr. Hemanto Pius Rozario',
    designation: 'Senior Lecturer',
    department: 'Chemistry',
    qualification: 'MSc in Applied Chemistry (DU)',
    bio: 'Dedicated educator focusing on organic chemistry problem solving and practical lab mentoring.',
    contact: 'chemistry@ndc.edu.bd',
    photoURL: ''
  },
  {
    id: 'seed-teacher-4',
    collegeId: 'viqarunnisa-noon-college',
    name: 'Taslima Akter Chowdhury',
    designation: 'Assistant Professor',
    department: 'Higher Mathematics',
    qualification: 'MSc in Mathematics (Jahangirnagar University)',
    bio: 'Coordinates calculus and coordinate geometry workshops for HSC Science cohorts.',
    contact: 'math@vnsc.edu.bd',
    photoURL: ''
  }
];

export const SEED_NOTICES = [
  {
    id: 'seed-notice-1',
    collegeId: 'dhaka-college',
    title: 'HSC 2nd Year Pre-Test Practical Lab Schedule',
    category: 'Academic',
    date: '2026-12-03',
    body: 'Physics, Chemistry, Biology, and ICT practical sessions for HSC 2nd Year Science sections A–F will be held from 9:30 AM to 1:00 PM in the North Science Building.',
    important: true
  },
  {
    id: 'seed-notice-2',
    collegeId: 'notre-dame-college',
    title: 'National Science & Debate Carnival Registration',
    category: 'Co-Curricular',
    date: '2026-12-08',
    body: 'Students wishing to volunteer or compete in the annual NDC Science & Debate Carnival should submit team rosters at the Student Council desk.',
    important: false
  },
  {
    id: 'seed-notice-3',
    collegeId: 'viqarunnisa-noon-college',
    title: 'Library Card Renewal & Book Return Notice',
    category: 'Administration',
    date: '2026-12-01',
    body: 'All HSC 1st and 2nd year students must renew their central library membership before the winter break.',
    important: false
  }
];

export const SEED_CLASS_ROUTINES = [
  {
    id: 'seed-cr-1',
    collegeId: 'dhaka-college',
    department: 'Science',
    academicYear: 'HSC 2nd Year',
    day: 'Sunday',
    timeSlot: '08:30 AM - 09:20 AM',
    subject: 'Physics 2nd Paper',
    room: 'Science Room 204',
    teacherName: 'Prof. Dr. AKM Rashidul Haque'
  },
  {
    id: 'seed-cr-2',
    collegeId: 'dhaka-college',
    department: 'Science',
    academicYear: 'HSC 2nd Year',
    day: 'Sunday',
    timeSlot: '09:30 AM - 10:20 AM',
    subject: 'Higher Mathematics',
    room: 'Science Room 204',
    teacherName: 'Md. Rafiqul Islam'
  },
  {
    id: 'seed-cr-3',
    collegeId: 'dhaka-college',
    department: 'Science',
    academicYear: 'HSC 2nd Year',
    day: 'Monday',
    timeSlot: '10:30 AM - 11:20 AM',
    subject: 'ICT (C Programming & SQL)',
    room: 'ICT Lab 01',
    teacherName: 'Shabnam Sultana'
  },
  {
    id: 'seed-cr-4',
    collegeId: 'viqarunnisa-noon-college',
    department: 'Science',
    academicYear: 'HSC 2nd Year',
    day: 'Sunday',
    timeSlot: '08:00 AM - 08:50 AM',
    subject: 'Higher Mathematics',
    room: 'Bailey Bhaban 302',
    teacherName: 'Taslima Akter Chowdhury'
  }
];

export const SEED_EXAM_ROUTINES = [
  {
    id: 'seed-er-1',
    collegeId: 'dhaka-college',
    examTitle: 'HSC Pre-Test Examination 2026',
    department: 'Science',
    date: '2026-12-14',
    timeSlot: '10:00 AM - 01:00 PM',
    subject: 'Bangla 1st Paper (101)',
    hall: 'Main Auditorium & Room 101-110'
  },
  {
    id: 'seed-er-2',
    collegeId: 'dhaka-college',
    examTitle: 'HSC Pre-Test Examination 2026',
    department: 'Science',
    date: '2026-12-17',
    timeSlot: '10:00 AM - 01:00 PM',
    subject: 'Physics 1st Paper (174)',
    hall: 'Science Gallery A & B'
  },
  {
    id: 'seed-er-3',
    collegeId: 'notre-dame-college',
    examTitle: 'Mid-Term Assessment 2026',
    department: 'Science',
    date: '2026-12-15',
    timeSlot: '09:30 AM - 12:30 PM',
    subject: 'Chemistry 1st Paper (176)',
    hall: 'Ganguly Bhaban Hall'
  }
];

// ---------- Pure Utility Functions ----------

export function escapeHtml(value) {
  if (value === null || value === undefined) return '';
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function sanitizeUrl(url) {
  if (!url || typeof url !== 'string') return '';
  const trimmed = url.trim();
  if (trimmed.startsWith('/')) return trimmed;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
      return parsed.href;
    }
    return '';
  } catch {
    return '';
  }
}

export function getInitials(name) {
  if (!name || typeof name !== 'string') return 'TG';
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'TG';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

export function filterColleges(colleges, query) {
  const list = Array.isArray(colleges) ? colleges : [];
  const q = (query || '').trim().toLowerCase();
  if (!q) return list;
  return list.filter((c) => {
    const hay = `${c.name || ''} ${c.shortName || ''} ${c.division || ''} ${c.address || ''}`.toLowerCase();
    return hay.includes(q);
  });
}

export function validateRegistration(data) {
  const errors = {};
  const fullName = (data?.fullName || '').trim();
  const email = (data?.email || '').trim();
  const password = data?.password || '';
  const collegeName = (data?.collegeName || '').trim();
  const department = (data?.department || '').trim();
  const academicYear = (data?.academicYear || '').trim();

  if (fullName.length < 2) errors.fullName = 'Enter your full name (at least 2 characters).';
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) errors.email = 'Enter a valid email address.';
  if (password.length < 6) errors.password = 'Password must be at least 6 characters.';
  if (!collegeName) errors.collegeName = 'Select or enter your college in Bangladesh.';
  if (!department) errors.department = 'Select your department or group.';
  if (!academicYear) errors.academicYear = 'Select your academic year.';

  return {
    valid: Object.keys(errors).length === 0,
    errors
  };
}

export function validateMediaMetadata(fileMeta, kind = 'post') {
  if (!fileMeta) return { valid: false, error: 'No file selected.' };
  const type = (fileMeta.type || '').toLowerCase();
  const size = Number(fileMeta.size || 0);

  if (kind === 'avatar' || kind === 'cover' || kind === 'chat-image' || kind === 'admin-image') {
    if (!type.startsWith('image/')) {
      return { valid: false, error: 'Only image files (JPG, PNG, WebP) are allowed.' };
    }
    const maxBytes = kind === 'chat-image' ? 10 * 1024 * 1024 : 5 * 1024 * 1024;
    if (size > maxBytes) {
      return { valid: false, error: `Image exceeds ${Math.round(maxBytes / (1024 * 1024))} MB limit.` };
    }
    return { valid: true, mediaType: 'image' };
  }

  if (type.startsWith('image/')) {
    if (size > 10 * 1024 * 1024) {
      return { valid: false, error: 'Post images must be 10 MB or smaller.' };
    }
    return { valid: true, mediaType: 'image' };
  }

  if (type.startsWith('video/')) {
    if (size > 50 * 1024 * 1024) {
      return { valid: false, error: 'Videos must be 50 MB or smaller for fast mobile playback.' };
    }
    return { valid: true, mediaType: 'video' };
  }

  return { valid: false, error: 'Unsupported file type. Upload an image or video.' };
}

export function validatePostInput(text, mediaList = []) {
  const cleanText = (text || '').trim();
  const hasMedia = Array.isArray(mediaList) && mediaList.length > 0;
  if (!cleanText && !hasMedia) {
    return { valid: false, error: 'Write something or attach a photo/video before posting.' };
  }
  if (cleanText.length > 5000) {
    return { valid: false, error: 'Post text cannot exceed 5,000 characters.' };
  }
  if (hasMedia && mediaList.length > 6) {
    return { valid: false, error: 'You can attach up to 6 media files per post.' };
  }
  return { valid: true };
}

export function buildConversationId(uidA, uidB) {
  if (!uidA || !uidB || uidA === uidB) return '';
  return [uidA, uidB].sort().join('__');
}

export function buildFriendRequestId(fromUid, toUid) {
  if (!fromUid || !toUid || fromUid === toUid) return '';
  return `${fromUid}_${toUid}`;
}

export function canModerate(role) {
  return role === 'super_admin' || role === 'moderator';
}

export function isSuperAdminRole(role) {
  return role === 'super_admin';
}

export function canEditResource(currentUser, ownerId) {
  if (!currentUser || !currentUser.uid) return false;
  if (currentUser.uid === ownerId) return true;
  return canModerate(currentUser.role);
}

export function paginateItems(items, pageSize = 8, pageIndex = 0) {
  const list = Array.isArray(items) ? items : [];
  const start = Math.max(0, pageIndex * pageSize);
  const end = start + pageSize;
  return {
    items: list.slice(0, end),
    hasMore: end < list.length,
    total: list.length
  };
}

export function formatRelativeTime(timestampMs, nowMs = Date.now()) {
  if (!timestampMs) return 'Just now';
  const diffSec = Math.max(0, Math.floor((nowMs - timestampMs) / 1000));
  if (diffSec < 60) return 'Just now';
  const mins = Math.floor(diffSec / 60);
  if (mins < 60) return `${mins}m`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h`;
  const days = Math.floor(hrs / 24);
  if (days < 7) return `${days}d`;
  try {
    return new Date(timestampMs).toLocaleDateString('en-BD', {
      month: 'short',
      day: 'numeric'
    });
  } catch {
    return `${days}d`;
  }
}

export function sortPostsTrending(posts) {
  return [...(posts || [])].sort((a, b) => {
    const scoreA = (a.likeCount || 0) * 2 + (a.commentCount || 0) * 3 + (a.shareCount || 0) * 4;
    const scoreB = (b.likeCount || 0) * 2 + (b.commentCount || 0) * 3 + (b.shareCount || 0) * 4;
    if (scoreB !== scoreA) return scoreB - scoreA;
    return (b.createdAtMs || 0) - (a.createdAtMs || 0);
  });
}
