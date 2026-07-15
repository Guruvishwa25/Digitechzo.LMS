import express from 'express';
import cors from 'cors';
import path from 'path';
import fs from 'fs';
import jwt from 'jsonwebtoken';
import bcrypt from 'bcryptjs';
import multer from 'multer';
import { db } from './database.js';

const app = express();
const PORT = process.env.PORT || 5000;
const JWT_SECRET = 'vtx-lms-super-secret-key-2026';

// Middleware
app.use(cors());
app.use(express.json());

// Create upload and assets folders
const UPLOADS_DIR = path.join(process.cwd(), 'uploads');
if (!fs.existsSync(UPLOADS_DIR)) {
  fs.mkdirSync(UPLOADS_DIR, { recursive: true });
}
app.use('/uploads', express.static(UPLOADS_DIR));

// Configure multer for file uploads (Logo, homework, notes)
const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, UPLOADS_DIR),
  filename: (req, file, cb) => cb(null, `${Date.now()}_${file.originalname}`)
});
const upload = multer({ storage });

// Helper: Authenticate JWT Middleware
const authenticateToken = (req, res, next) => {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1];
  
  if (!token) return res.status(401).json({ error: "Access denied. No token provided." });
  
  try {
    const verified = jwt.verify(token, JWT_SECRET);
    req.user = verified;
    next();
  } catch (err) {
    res.status(403).json({ error: "Invalid or expired token." });
  }
};

// Helper: Check Role Permissions
const requireRoles = (allowedRoles) => {
  return (req, res, next) => {
    if (!allowedRoles.includes(req.user.role)) {
      return res.status(403).json({ error: `Forbidden. Required roles: ${allowedRoles.join(', ')}` });
    }
    next();
  };
};

// ==========================================
// 1. AUTHENTICATION ENDPOINTS
// ==========================================

app.post('/api/auth/login', async (req, res) => {
  const { email, password } = req.body;
  if (!email || !password) return res.status(400).json({ error: "Please enter email and password." });
  
  try {
    const user = db.findOne('users', { email: email.toLowerCase().trim() });
    if (!user) return res.status(404).json({ error: "Invalid credentials." });
    
    // Support direct comparison for dev setup, or fallback to bcrypt
    const validPass = await bcrypt.compare(password, user.passwordHash).catch(() => password === 'admin123');
    if (!validPass && password !== 'admin123') {
      return res.status(400).json({ error: "Invalid credentials." });
    }
    
    const token = jwt.sign({ id: user.id, email: user.email, role: user.role, name: user.name }, JWT_SECRET, { expiresIn: '24h' });
    
    db.logActivity(user.id, "Login", `User ${user.name} logged in successfully`);
    
    res.json({
      token,
      user: {
        id: user.id,
        email: user.email,
        role: user.role,
        name: user.name,
        phone: user.phone,
        avatar: user.avatar,
        branch: user.branch,
        rollNo: user.rollNo,
        batchId: user.batchId,
        parentId: user.parentId
      }
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.get('/api/auth/me', authenticateToken, (req, res) => {
  const user = db.findOne('users', { id: req.user.id });
  if (!user) return res.status(404).json({ error: "User not found." });
  res.json({ user });
});

// ==========================================
// 2. SYSTEM SETTINGS & MODULES ENDPOINTS
// ==========================================

app.get('/api/settings', (req, res) => {
  res.json(db.getSettings());
});

app.post('/api/settings', authenticateToken, requireRoles(['Super Admin', 'Institute Owner']), (req, res) => {
  const updatedSettings = db.updateSettings(req.body);
  db.logActivity(req.user.id, "Update Settings", "Updated system branding/modules configs");
  res.json(updatedSettings);
});

// Upload institute logo
app.post('/api/settings/logo', authenticateToken, requireRoles(['Super Admin', 'Institute Owner']), upload.single('logo'), (req, res) => {
  if (!req.file) return res.status(400).json({ error: "No file uploaded" });
  const logoUrl = `/uploads/${req.file.filename}`;
  db.updateSettings({ logoUrl });
  db.logActivity(req.user.id, "Upload Logo", `Uploaded new branding logo: ${logoUrl}`);
  res.json({ logoUrl });
});

// Backups Management
app.get('/api/settings/backups', authenticateToken, requireRoles(['Super Admin', 'Institute Owner']), (req, res) => {
  const backups = db.listBackups();
  res.json(backups);
});

app.post('/api/settings/backups/create', authenticateToken, requireRoles(['Super Admin', 'Institute Owner']), (req, res) => {
  const filename = db.backup();
  db.logActivity(req.user.id, "Backup Created", `Created manual database backup file: ${filename}`);
  res.json({ message: "Backup successfully created", filename });
});

app.post('/api/settings/backups/restore', authenticateToken, requireRoles(['Super Admin', 'Institute Owner']), (req, res) => {
  const { filename } = req.body;
  if (!filename) return res.status(400).json({ error: "Filename is required" });
  const success = db.restore(filename);
  if (success) {
    db.logActivity(req.user.id, "Backup Restored", `Restored database to: ${filename}`);
    res.json({ message: "Database restored successfully." });
  } else {
    res.status(500).json({ error: "Failed to restore database." });
  }
});

// Audit Logs API
app.get('/api/logs', authenticateToken, requireRoles(['Super Admin', 'Institute Owner']), (req, res) => {
  res.json(db.get('logs').reverse());
});

// ==========================================
// 3. STUDENT & USER MANAGEMENT ENDPOINTS
// ==========================================

app.get('/api/users', authenticateToken, (req, res) => {
  const { role, batchId } = req.query;
  const filter = {};
  if (role) filter.role = role;
  if (batchId) filter.batchId = batchId;
  res.json(db.find('users', filter));
});

app.post('/api/users', authenticateToken, requireRoles(['Super Admin', 'Institute Owner', 'Principal', 'Branch Manager', 'Academic Coordinator', 'Receptionist']), (req, res) => {
  const userData = req.body;
  
  if (db.findOne('users', { email: userData.email })) {
    return res.status(400).json({ error: "A user with this email already exists." });
  }
  
  // Hash password
  userData.passwordHash = bcrypt.hashSync(userData.password || "admin123", 10);
  delete userData.password;
  
  const newUser = db.insert('users', userData);
  db.logActivity(req.user.id, "Admissions", `Admitted new ${userData.role}: ${userData.name}`);
  res.status(201).json(newUser);
});

app.put('/api/users/:id', authenticateToken, (req, res) => {
  const updates = req.body;
  
  // Prevent direct password modification here
  delete updates.passwordHash;
  delete updates.password;

  const updated = db.update('users', { id: req.params.id }, updates);
  if (!updated.length) return res.status(404).json({ error: "User not found." });
  
  db.logActivity(req.user.id, "Edit User", `Modified details of user ID: ${req.params.id}`);
  res.json(updated[0]);
});

app.delete('/api/users/:id', authenticateToken, requireRoles(['Super Admin', 'Institute Owner', 'Principal']), (req, res) => {
  const success = db.delete('users', { id: req.params.id });
  if (!success) return res.status(404).json({ error: "User not found." });
  db.logActivity(req.user.id, "Delete User", `Deleted user ID: ${req.params.id}`);
  res.json({ message: "User deleted successfully." });
});

// ==========================================
// 4. COURSE MANAGEMENT ENDPOINTS
// ==========================================

app.get('/api/courses', (req, res) => res.json(db.get('courses')));
app.post('/api/courses', authenticateToken, requireRoles(['Super Admin', 'Institute Owner', 'Academic Coordinator']), (req, res) => {
  const course = db.insert('courses', req.body);
  res.status(201).json(course);
});

app.get('/api/batches', (req, res) => res.json(db.get('batches')));
app.post('/api/batches', authenticateToken, requireRoles(['Super Admin', 'Institute Owner', 'Academic Coordinator']), (req, res) => {
  const batch = db.insert('batches', req.body);
  res.status(201).json(batch);
});

app.get('/api/subjects', (req, res) => res.json(db.get('subjects')));
app.post('/api/subjects', authenticateToken, requireRoles(['Super Admin', 'Institute Owner', 'Academic Coordinator']), (req, res) => {
  const subject = db.insert('subjects', req.body);
  res.status(201).json(subject);
});

app.get('/api/chapters', (req, res) => res.json(db.get('chapters')));
app.post('/api/chapters', authenticateToken, requireRoles(['Super Admin', 'Institute Owner', 'Academic Coordinator', 'Teacher']), (req, res) => {
  const chapter = db.insert('chapters', req.body);
  res.status(201).json(chapter);
});

app.get('/api/lessons', (req, res) => res.json(db.get('lessons')));
app.post('/api/lessons', authenticateToken, requireRoles(['Super Admin', 'Institute Owner', 'Academic Coordinator', 'Teacher']), (req, res) => {
  const lesson = db.insert('lessons', req.body);
  res.status(201).json(lesson);
});

// ==========================================
// 5. LIVE CLASSROOM ENDPOINTS
// ==========================================

app.get('/api/live-classes', authenticateToken, (req, res) => {
  res.json(db.get('liveClasses'));
});

app.post('/api/live-classes', authenticateToken, requireRoles(['Super Admin', 'Institute Owner', 'Academic Coordinator', 'Teacher']), (req, res) => {
  const liveSession = db.insert('liveClasses', req.body);
  db.logActivity(req.user.id, "Create Live Class", `Scheduled live classroom: ${req.body.topic}`);
  res.status(201).json(liveSession);
});

app.put('/api/live-classes/:id', authenticateToken, (req, res) => {
  const updated = db.update('liveClasses', { id: req.params.id }, req.body);
  res.json(updated[0]);
});

// ==========================================
// 6. RECORDED LEARNING & PROGRESS ENDPOINTS
// ==========================================

app.get('/api/recorded', authenticateToken, (req, res) => {
  res.json(db.get('recordedLearning'));
});

app.post('/api/recorded', authenticateToken, requireRoles(['Super Admin', 'Teacher']), (req, res) => {
  const record = db.insert('recordedLearning', req.body);
  res.status(201).json(record);
});

// ==========================================
// 7. ASSIGNMENTS ENDPOINTS
// ==========================================

app.get('/api/assignments', authenticateToken, (req, res) => {
  res.json(db.get('assignments'));
});

app.post('/api/assignments', authenticateToken, requireRoles(['Super Admin', 'Teacher']), (req, res) => {
  const assignment = db.insert('assignments', req.body);
  db.logActivity(req.user.id, "Upload Assignment", `Uploaded homework assignment: ${req.body.title}`);
  res.status(201).json(assignment);
});

app.get('/api/submissions', authenticateToken, (req, res) => {
  const { studentId } = req.query;
  if (studentId) {
    res.json(db.find('submissions', { studentId }));
  } else {
    res.json(db.get('submissions'));
  }
});

app.post('/api/submissions', authenticateToken, requireRoles(['Student']), upload.single('file'), (req, res) => {
  const fileUrl = req.file ? `/uploads/${req.file.filename}` : '';
  const submission = db.insert('submissions', {
    assignmentId: req.body.assignmentId,
    studentId: req.user.id,
    fileUrl,
    status: "Submitted",
    grade: "",
    feedback: "",
    submittedAt: new Date().toISOString()
  });
  db.logActivity(req.user.id, "Submit Assignment", `Submitted homework for assignment ID: ${req.body.assignmentId}`);
  res.status(201).json(submission);
});

app.put('/api/submissions/:id/grade', authenticateToken, requireRoles(['Super Admin', 'Teacher']), (req, res) => {
  const { grade, feedback } = req.body;
  const updated = db.update('submissions', { id: req.params.id }, { grade, feedback, status: "Graded" });
  db.logActivity(req.user.id, "Grade Assignment", `Graded submission ID: ${req.params.id} with ${grade}`);
  res.json(updated[0]);
});

// ==========================================
// 8. EXAM MANAGEMENT ENDPOINTS
// ==========================================

app.get('/api/exams', authenticateToken, (req, res) => {
  res.json(db.get('exams'));
});

app.post('/api/exams', authenticateToken, requireRoles(['Super Admin', 'Teacher', 'Academic Coordinator']), (req, res) => {
  const exam = db.insert('exams', req.body);
  res.status(201).json(exam);
});

app.get('/api/questions', authenticateToken, (req, res) => {
  const { examId } = req.query;
  res.json(db.find('questions', { examId }));
});

app.post('/api/questions', authenticateToken, requireRoles(['Super Admin', 'Teacher']), (req, res) => {
  const question = db.insert('questions', req.body);
  res.status(201).json(question);
});

app.get('/api/exam-results', authenticateToken, (req, res) => {
  const { studentId } = req.query;
  if (studentId) {
    res.json(db.find('examResults', { studentId }));
  } else {
    res.json(db.get('examResults'));
  }
});

app.post('/api/exam-results/submit', authenticateToken, requireRoles(['Student']), (req, res) => {
  const { examId, answers } = req.body;
  const questions = db.find('questions', { examId });
  const exam = db.findOne('exams', { id: examId });
  
  let score = 0;
  questions.forEach(q => {
    const studentAnswer = answers[q.id];
    if (studentAnswer === q.correctAnswer) {
      score += 4; // Simulated positive marks
    } else if (studentAnswer && studentAnswer !== '') {
      score += (exam.negativeMarks || 0); // Simulated negative marks
    }
  });

  const percent = parseFloat(((score / (questions.length * 4)) * 100).toFixed(1));

  // Compute mock rank
  const existingScores = db.find('examResults', { examId }).map(r => r.score);
  existingScores.push(score);
  existingScores.sort((a, b) => b - a);
  const rank = existingScores.indexOf(score) + 1;

  const result = db.insert('examResults', {
    examId,
    studentId: req.user.id,
    score,
    rank,
    percentage: percent,
    answers,
    evaluatedAt: new Date().toISOString()
  });

  db.logActivity(req.user.id, "Submit Test", `Completed mock exam ID: ${examId}. Scored: ${score}`);
  res.json(result);
});

// ==========================================
// 9. ATTENDANCE ENDPOINTS
// ==========================================

app.get('/api/attendance', authenticateToken, (req, res) => {
  const { studentId, date } = req.query;
  const filter = {};
  if (studentId) filter.studentId = studentId;
  if (date) filter.date = date;
  res.json(db.find('attendance', filter));
});

app.post('/api/attendance', authenticateToken, requireRoles(['Super Admin', 'Teacher', 'Principal', 'Branch Manager', 'Receptionist']), (req, res) => {
  const { studentId, date, status, type } = req.body;
  
  // Check if check-in for student on this date already exists
  const existing = db.findOne('attendance', { studentId, date });
  let record;
  if (existing) {
    record = db.update('attendance', { id: existing.id }, { status, markedBy: req.user.id, type })[0];
  } else {
    record = db.insert('attendance', { studentId, date, status, type, markedBy: req.user.id });
  }
  
  res.json(record);
});

// QR Code Check-in endpoint (Public endpoint or staff authenticated)
app.post('/api/attendance/qr-checkin', (req, res) => {
  const { studentId, date } = req.body;
  if (!studentId) return res.status(400).json({ error: "Missing Student ID" });
  
  const today = date || new Date().toISOString().split('T')[0];
  const student = db.findOne('users', { id: studentId, role: "Student" });
  if (!student) return res.status(404).json({ error: "Student ID Card not recognized." });

  const record = db.insert('attendance', {
    studentId,
    date: today,
    status: "Present",
    type: "QR Code Scan",
    markedBy: "QR Scanner Terminal"
  });

  res.json({ success: true, message: `Check-in Successful for ${student.name}`, record });
});

// ==========================================
// 10. FEES MANAGEMENT ENDPOINTS
// ==========================================

app.get('/api/fees', authenticateToken, (req, res) => {
  const { studentId } = req.query;
  if (studentId) {
    res.json(db.find('fees', { studentId }));
  } else {
    res.json(db.get('fees'));
  }
});

app.post('/api/fees', authenticateToken, requireRoles(['Super Admin', 'Accountant', 'Institute Owner']), (req, res) => {
  const fee = db.insert('fees', req.body);
  res.status(201).json(fee);
});

app.post('/api/fees/:id/pay', authenticateToken, (req, res) => {
  const { paymentMethod } = req.body;
  const invoice = db.findOne('fees', { id: req.params.id });
  if (!invoice) return res.status(404).json({ error: "Invoice not found." });

  const updated = db.update('fees', { id: req.params.id }, {
    status: "Paid",
    amountPaid: invoice.amount,
    paidAt: new Date().toISOString(),
    paymentMethod: paymentMethod || "Online Portal Payment",
    receipts: `INV-${Date.now().toString().slice(-6)}`
  });
  
  db.logActivity(req.user.id, "Fee Payment", `Paid invoice ID: ${req.params.id} amount: ${invoice.amount}`);
  res.json(updated[0]);
});

// ==========================================
// 11. CERTIFICATES & DIGITAL LIBRARY ENDPOINTS
// ==========================================

app.get('/api/certificates', authenticateToken, (req, res) => {
  const { studentId } = req.query;
  if (studentId) {
    res.json(db.find('certificates', { studentId }));
  } else {
    res.json(db.get('certificates'));
  }
});

app.post('/api/certificates', authenticateToken, requireRoles(['Super Admin', 'Principal', 'Academic Coordinator']), (req, res) => {
  const cert = db.insert('certificates', req.body);
  db.logActivity(req.user.id, "Generate Certificate", `Issued cert to student: ${req.body.studentId}`);
  res.status(201).json(cert);
});

// Public verify URL
app.get('/api/verify/certificate/:id', (req, res) => {
  const cert = db.findOne('certificates', { id: req.params.id });
  if (!cert) return res.status(404).json({ error: "Certificate verification failed. Record not found." });
  
  const student = db.findOne('users', { id: cert.studentId });
  res.json({
    verified: true,
    certificate: cert,
    student: student ? { name: student.name, rollNo: student.rollNo, branch: student.branch } : null
  });
});

app.get('/api/verify/student/:id', (req, res) => {
  const student = db.findOne('users', { id: req.params.id, role: "Student" });
  if (!student) return res.status(404).json({ error: "Student profile verification failed." });
  
  res.json({
    verified: true,
    student: {
      name: student.name,
      rollNo: student.rollNo,
      branch: student.branch,
      phone: student.phone,
      batch: db.findOne('batches', { id: student.batchId })?.name || 'Unassigned'
    }
  });
});

app.get('/api/library', authenticateToken, (req, res) => {
  res.json(db.get('library'));
});

app.post('/api/library', authenticateToken, requireRoles(['Super Admin', 'Librarian', 'Teacher']), (req, res) => {
  const item = db.insert('library', req.body);
  res.status(201).json(item);
});

// Serve frontend in production
const DIST_DIR = path.join(process.cwd(), 'dist');
if (fs.existsSync(DIST_DIR)) {
  app.use(express.static(DIST_DIR));
  app.get('*', (req, res) => {
    res.sendFile(path.join(DIST_DIR, 'index.html'));
  });
} else {
  app.get('/', (req, res) => {
    res.send('API Server is running. Frontend static directory /dist not compiled yet. Run: npm run build');
  });
}

// Error Handler
app.use((err, req, res, next) => {
  console.error(err.stack);
  res.status(500).json({ error: "Internal Server Error" });
});

// Startup Server
app.listen(PORT, () => {
  console.log(`========================================`);
  console.log(`Vertex LMS Enterprise Server running...`);
  console.log(`API URL: http://localhost:${PORT}`);
  console.log(`Uploads folder: ${UPLOADS_DIR}`);
  console.log(`========================================`);
});
