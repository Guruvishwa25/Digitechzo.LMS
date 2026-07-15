import fs from 'fs';
import path from 'path';
import crypto from 'crypto';

const DB_FILE = path.join(process.cwd(), 'database.json');
const BACKUP_DIR = path.join(process.cwd(), 'backups');

// Default initial database state with 12 seeded roles and fully loaded tables
const DEFAULT_DB = {
  settings: {
    instituteName: "Vertex IIT-JEE & NEET Academy",
    logoUrl: "",
    faviconUrl: "",
    themeColor: "#0071e3", // Premium Apple Blue
    darkMode: false,
    emailConfig: { host: "smtp.vertexacademy.edu", port: 587, user: "notifications@vertexacademy.edu" },
    smsConfig: { apiKey: "VTX-SMS-KEY-89823", senderId: "VTXACD" },
    whatsappConfig: { apiKey: "VTX-WA-KEY-90231", phoneId: "919876543210" },
    modules: {
      aiTutor: false,
      aiChatbot: false,
      aiDoubtSolver: false,
      aiQuizGenerator: false,
      hostelManagement: false,
      transportManagement: false,
      libraryManagement: false,
      hrManagement: false,
      payroll: false,
      inventory: false,
      crm: false,
      admissionPipeline: false,
      placementCell: false,
      websiteCms: false,
      blog: false,
      alumniPortal: false,
      mobileApp: false,
      franchiseManagement: false,
      apiIntegration: false,
      whatsappBusinessApi: false,
      smsGateway: false,
      zoomPremiumIntegration: false,
      googleCalendar: false,
      microsoftTeams: false,
      multiLanguage: false,
      advancedAnalytics: false
    }
  },
  users: [
    { id: "u-superadmin", email: "superadmin@lms.com", passwordHash: "$2a$10$Q7eY4H8F3B9Z.HwV7pG3Oe1W8x9qQn8l.HwM9uR5aV7bCw2xT4yLu", role: "Super Admin", name: "Super Admin", phone: "9876543210", avatar: "", branch: "All Branches" },
    { id: "u-owner", email: "owner@lms.com", passwordHash: "$2a$10$Q7eY4H8F3B9Z.HwV7pG3Oe1W8x9qQn8l.HwM9uR5aV7bCw2xT4yLu", role: "Institute Owner", name: "Dr. Ramesh Verma", phone: "9876543211", avatar: "", branch: "All Branches" },
    { id: "u-principal", email: "principal@lms.com", passwordHash: "$2a$10$Q7eY4H8F3B9Z.HwV7pG3Oe1W8x9qQn8l.HwM9uR5aV7bCw2xT4yLu", role: "Principal", name: "Prof. Anita Sen", phone: "9876543212", avatar: "", branch: "Main Campus" },
    { id: "u-manager", email: "manager@lms.com", passwordHash: "$2a$10$Q7eY4H8F3B9Z.HwV7pG3Oe1W8x9qQn8l.HwM9uR5aV7bCw2xT4yLu", role: "Branch Manager", name: "Rajesh Kumar", phone: "9876543213", avatar: "", branch: "South Delhi Branch" },
    { id: "u-coordinator", email: "coordinator@lms.com", passwordHash: "$2a$10$Q7eY4H8F3B9Z.HwV7pG3Oe1W8x9qQn8l.HwM9uR5aV7bCw2xT4yLu", role: "Academic Coordinator", name: "Meera Nair", phone: "9876543214", avatar: "", branch: "Main Campus" },
    { id: "u-teacher", email: "teacher@lms.com", passwordHash: "$2a$10$Q7eY4H8F3B9Z.HwV7pG3Oe1W8x9qQn8l.HwM9uR5aV7bCw2xT4yLu", role: "Teacher", name: "Dr. Vikram Seth (Physics)", phone: "9876543215", avatar: "", branch: "Main Campus" },
    { id: "u-student", email: "student@lms.com", passwordHash: "$2a$10$Q7eY4H8F3B9Z.HwV7pG3Oe1W8x9qQn8l.HwM9uR5aV7bCw2xT4yLu", role: "Student", name: "Aarav Sharma", phone: "9876543216", avatar: "", branch: "Main Campus", rollNo: "VTX-2026-081", batchId: "b-neet-2027", parentId: "u-parent" },
    { id: "u-parent", email: "parent@lms.com", passwordHash: "$2a$10$Q7eY4H8F3B9Z.HwV7pG3Oe1W8x9qQn8l.HwM9uR5aV7bCw2xT4yLu", role: "Parent", name: "Suresh Sharma", phone: "9876543217", avatar: "", branch: "Main Campus", studentId: "u-student" },
    { id: "u-accountant", email: "accountant@lms.com", passwordHash: "$2a$10$Q7eY4H8F3B9Z.HwV7pG3Oe1W8x9qQn8l.HwM9uR5aV7bCw2xT4yLu", role: "Accountant", name: "Rohan Joshi", phone: "9876543218", avatar: "", branch: "Main Campus" },
    { id: "u-counsellor", email: "counsellor@lms.com", passwordHash: "$2a$10$Q7eY4H8F3B9Z.HwV7pG3Oe1W8x9qQn8l.HwM9uR5aV7bCw2xT4yLu", role: "Counsellor", name: "Neha Roy", phone: "9876543219", avatar: "", branch: "Main Campus" },
    { id: "u-receptionist", email: "receptionist@lms.com", passwordHash: "$2a$10$Q7eY4H8F3B9Z.HwV7pG3Oe1W8x9qQn8l.HwM9uR5aV7bCw2xT4yLu", role: "Receptionist", name: "Pooja Gupta", phone: "9876543220", avatar: "", branch: "Main Campus" },
    { id: "u-librarian", email: "librarian@lms.com", passwordHash: "$2a$10$Q7eY4H8F3B9Z.HwV7pG3Oe1W8x9qQn8l.HwM9uR5aV7bCw2xT4yLu", role: "Librarian", name: "Sanjay Mishra", phone: "9876543221", avatar: "", branch: "Main Campus" }
  ],
  courses: [
    { id: "c-neet-2027", name: "NEET Ultimate 2-Year Program (2027)", description: "Complete Physics, Chemistry & Biology preparation for NEET aspirants.", type: "Hybrid", code: "NEET27" },
    { id: "c-jee-2027", name: "JEE Prime Achievers Batch", description: "Comprehensive coaching for JEE Main & Advanced examinations.", type: "Offline", code: "JEE27" }
  ],
  batches: [
    { id: "b-neet-2027", courseId: "c-neet-2027", name: "NEET Elite-A", classroom: "Room 102 (Main)", timing: "09:00 AM - 01:00 PM", days: "Mon, Wed, Fri" }
  ],
  subjects: [
    { id: "s-phys", courseId: "c-neet-2027", name: "Physics", teacherId: "u-teacher" },
    { id: "s-chem", courseId: "c-neet-2027", name: "Chemistry", teacherId: "u-teacher" },
    { id: "s-bio", courseId: "c-neet-2027", name: "Biology", teacherId: "u-teacher" }
  ],
  chapters: [
    { id: "ch-electro", subjectId: "s-phys", name: "Electrostatics & Capacitance" },
    { id: "ch-carbonyl", subjectId: "s-chem", name: "Carbonyl Compounds" },
    { id: "ch-genetics", subjectId: "s-bio", name: "Principles of Inheritance" }
  ],
  lessons: [
    { id: "l-coulomb", chapterId: "ch-electro", name: "Coulomb's Law & Electric Fields", duration: "45 mins", type: "Video & Notes" },
    { id: "l-capacitors", chapterId: "ch-electro", name: "Parallel Plate Capacitors & Dielectrics", duration: "60 mins", type: "Video" },
    { id: "l-aldol", chapterId: "ch-carbonyl", name: "Aldol Condensation & Cannizzaro Reaction", duration: "50 mins", type: "Video & PDF" }
  ],
  liveClasses: [
    { id: "lc-1", subjectId: "s-phys", topic: "Electric Dipoles & Torque", date: "2026-07-15", time: "16:00", duration: "90 mins", status: "Upcoming", type: "Built-in", meetUrl: "", zoomId: "", teacherId: "u-teacher" },
    { id: "lc-2", subjectId: "s-chem", topic: "Nucleophilic Addition to Carbonyls", date: "2026-07-15", time: "11:00", duration: "90 mins", status: "Completed", type: "Zoom Integration", meetUrl: "https://zoom.us/j/987654321", zoomId: "987-654-321", teacherId: "u-teacher" }
  ],
  recordedLearning: [
    { id: "rl-1", lessonId: "l-coulomb", title: "Video: Electrostatics Basics Lecture 1", type: "video", url: "https://www.w3schools.com/html/mov_bbb.mp4" },
    { id: "rl-2", lessonId: "l-coulomb", title: "Handwritten Class Notes - Coulomb's Law", type: "pdf", url: "/uploads/notes_coulomb.pdf" }
  ],
  assignments: [
    { id: "asg-1", courseId: "c-neet-2027", title: "Electrostatics Assignment Sheets 1", dueDate: "2026-07-22", fileUrl: "", points: 100, description: "Submit all solved numericals of Chapter 1." }
  ],
  submissions: [
    { id: "sub-1", assignmentId: "asg-1", studentId: "u-student", fileUrl: "/uploads/aarav_electro_asg.pdf", status: "Graded", grade: "92/100", feedback: "Excellent problem solving in electric fluxes. Keep it up!", submittedAt: "2026-07-14T10:15:00Z" }
  ],
  exams: [
    { id: "ex-1", title: "Monthly Mock Test - Physics & Chem", type: "Online", duration: 180, totalMarks: 360, negativeMarks: -1, status: "Active", date: "2026-07-15" }
  ],
  questions: [
    { id: "q-1", examId: "ex-1", questionText: "Two charges +1uC and +5uC are placed at some distance. The ratio of the forces acting on them is:", options: ["1:5", "5:1", "1:1", "25:1"], correctAnswer: "1:1", explanation: "By Newton's Third Law, Coulomb forces are mutual action-reaction pairs." },
    { id: "q-2", examId: "ex-1", questionText: "Which of the following compounds will undergo Cannizzaro reaction?", options: ["Acetaldehyde", "Benzaldehyde", "Acetone", "Propionaldehyde"], correctAnswer: "Benzaldehyde", explanation: "Benzaldehyde does not contain alpha-hydrogens and hence undergoes Cannizzaro reaction in highly alkaline conditions." }
  ],
  examResults: [
    { id: "er-1", examId: "ex-1", studentId: "u-student", score: 280, rank: 3, percentage: 77.8, answers: { "q-1": "1:1", "q-2": "Benzaldehyde" }, evaluatedAt: "2026-07-14T18:30:00Z" }
  ],
  attendance: [
    { id: "att-1", studentId: "u-student", date: "2026-07-15", status: "Present", type: "Manual", markedBy: "u-teacher" },
    { id: "att-2", studentId: "u-student", date: "2026-07-14", status: "Present", type: "QR Code", markedBy: "u-receptionist" },
    { id: "att-3", studentId: "u-student", date: "2026-07-13", status: "Absent", type: "Manual", markedBy: "u-teacher" }
  ],
  fees: [
    { id: "inv-1", studentId: "u-student", amount: 45000, type: "Admission Fee & Tuition", dueDate: "2026-07-10", status: "Paid", amountPaid: 45000, paidAt: "2026-07-09T08:12:00Z", paymentMethod: "Online UPI", receipts: "INV-2026-01" },
    { id: "inv-2", studentId: "u-student", amount: 35000, type: "Second Installment Fee", dueDate: "2026-09-15", status: "Pending", amountPaid: 0, paidAt: null, paymentMethod: "", receipts: "" }
  ],
  certificates: [
    { id: "cert-1", studentId: "u-student", courseName: "1-Year NEET Foundation Course", issueDate: "2026-06-01", qrCodeUrl: "/verify/certificate/cert-1", digitalSignature: "SIG-VTX-RAMESH-882", template: "Classic Gold" }
  ],
  library: [
    { id: "lib-1", title: "NCERT Physics Class XII Exemplar Problems", category: "Book PDF", fileUrl: "/library/ncert_phys_12.pdf", downloads: 142 },
    { id: "lib-2", title: "NEET Previous Year Physics (2018-2025)", category: "Question Papers", fileUrl: "/library/neet_prev_phys.pdf", downloads: 358 }
  ],
  logs: [
    { id: "log-1", timestamp: "2026-07-15T10:10:00Z", userId: "u-superadmin", action: "System Config", details: "Enabled Light Mode toggling support" },
    { id: "log-2", timestamp: "2026-07-15T11:05:00Z", userId: "u-teacher", action: "Grade Submission", details: "Graded Aarav Sharma's Electrostatics Assignment" }
  ]
};

class JsonDb {
  constructor() {
    this.init();
  }

  init() {
    if (!fs.existsSync(DB_FILE)) {
      fs.writeFileSync(DB_FILE, JSON.stringify(DEFAULT_DB, null, 2), 'utf-8');
    }
    if (!fs.existsSync(BACKUP_DIR)) {
      fs.mkdirSync(BACKUP_DIR, { recursive: true });
    }
  }

  read() {
    try {
      const data = fs.readFileSync(DB_FILE, 'utf-8');
      return JSON.parse(data);
    } catch (e) {
      console.error("Database reading error, resetting database:", e);
      return DEFAULT_DB;
    }
  }

  write(data) {
    try {
      fs.writeFileSync(DB_FILE, JSON.stringify(data, null, 2), 'utf-8');
      return true;
    } catch (e) {
      console.error("Database write error:", e);
      return false;
    }
  }

  get(table) {
    const data = this.read();
    return data[table] || [];
  }

  find(table, filter = {}) {
    const records = this.get(table);
    return records.filter(item => {
      for (let key in filter) {
        if (item[key] !== filter[key]) return false;
      }
      return true;
    });
  }

  findOne(table, filter = {}) {
    const records = this.get(table);
    return records.find(item => {
      for (let key in filter) {
        if (item[key] !== filter[key]) return false;
      }
      return true;
    }) || null;
  }

  insert(table, record) {
    const data = this.read();
    if (!data[table]) data[table] = [];
    
    const newRecord = {
      id: record.id || `${table.substring(0,3)}-${crypto.randomBytes(4).toString('hex')}`,
      ...record
    };
    
    data[table].push(newRecord);
    this.write(data);
    return newRecord;
  }

  update(table, filter, updates) {
    const data = this.read();
    if (!data[table]) return [];
    
    let updated = [];
    data[table] = data[table].map(item => {
      let matches = true;
      for (let key in filter) {
        if (item[key] !== filter[key]) matches = false;
      }
      if (matches) {
        const newItem = { ...item, ...updates };
        updated.push(newItem);
        return newItem;
      }
      return item;
    });

    this.write(data);
    return updated;
  }

  delete(table, filter) {
    const data = this.read();
    if (!data[table]) return false;
    
    const initialLength = data[table].length;
    data[table] = data[table].filter(item => {
      let matches = true;
      for (let key in filter) {
        if (item[key] !== filter[key]) matches = false;
      }
      return !matches;
    });

    this.write(data);
    return data[table].length < initialLength;
  }

  getSettings() {
    const data = this.read();
    return data.settings;
  }

  updateSettings(updates) {
    const data = this.read();
    data.settings = { ...data.settings, ...updates };
    this.write(data);
    return data.settings;
  }

  logActivity(userId, action, details) {
    const log = {
      timestamp: new Date().toISOString(),
      userId,
      action,
      details
    };
    this.insert('logs', log);
  }

  backup() {
    const data = this.read();
    const filename = `backup_${Date.now()}.json`;
    const filepath = path.join(BACKUP_DIR, filename);
    fs.writeFileSync(filepath, JSON.stringify(data, null, 2), 'utf-8');
    return filename;
  }

  listBackups() {
    if (!fs.existsSync(BACKUP_DIR)) return [];
    return fs.readdirSync(BACKUP_DIR).filter(file => file.endsWith('.json'));
  }

  restore(filename) {
    const filepath = path.join(BACKUP_DIR, filename);
    if (!fs.existsSync(filepath)) return false;
    try {
      const data = fs.readFileSync(filepath, 'utf-8');
      const parsed = JSON.parse(data);
      this.write(parsed);
      return true;
    } catch (e) {
      console.error("Backup restore error:", e);
      return false;
    }
  }
}

export const db = new JsonDb();
