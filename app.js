const STORAGE_KEY = "attendreg_data_v1";
const SESSION_KEY = "attendreg_session_v1";

// Demo credentials (local-only; use a backend for real security)
const TEACHER_USER = "teacher";
const TEACHER_PASS = "admin123";
const STUDENT_DEFAULT_PASS = "student123";

const FIRST_NAMES = [
  "Aarav", "Ananya", "Rohan", "Priya", "Vikram", "Neha", "Arjun", "Kavya", "Siddharth", "Pooja",
  "Rahul", "Sneha", "Karan", "Divya", "Aditya", "Riya", "Nikhil", "Meera", "Varun", "Ishita"
];
const LAST_NAMES = ["Sharma", "Verma", "Patel", "Singh", "Gupta"];

let state = loadState();
let selectedRole = "student";

function getTodayISO() {
  return new Date().toISOString().split("T")[0];
}

function createSampleData() {
  const students = [];
  for (let i = 1; i <= 100; i++) {
    const fn = FIRST_NAMES[(i - 1) % FIRST_NAMES.length];
    const ln = LAST_NAMES[Math.floor((i - 1) / FIRST_NAMES.length) % LAST_NAMES.length];
    students.push({
      id: `STU-${String(i).padStart(3, "0")}`,
      name: `${fn} ${ln}`,
      section: i <= 50 ? "A" : "B"
    });
  }

  const records = {};
  const today = new Date();
  for (let d = 9; d >= 0; d--) {
    const dt = new Date(today);
    dt.setDate(today.getDate() - d);
    const key = dt.toISOString().split("T")[0];
    records[key] = {};
    students.forEach((s, idx) => {
      const r = (idx * 17 + d * 13) % 100;
      if (idx % 12 === 0 && r < 45) records[key][s.id] = "A";
      else if (r < 80) records[key][s.id] = "P";
      else if (r < 90) records[key][s.id] = "L";
      else records[key][s.id] = "A";
    });
  }

  return { threshold: 75, students, records };
}

function loadState() {
  const saved = localStorage.getItem(STORAGE_KEY);
  if (saved) return JSON.parse(saved);
  const initial = createSampleData();
  localStorage.setItem(STORAGE_KEY, JSON.stringify(initial));
  return initial;
}

function saveState() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}

function getStudentStats(studentId) {
  let P = 0, L = 0, A = 0;
  Object.values(state.records).forEach((dayMap) => {
    const status = dayMap[studentId];
    if (status === "P") P++;
    else if (status === "L") L++;
    else if (status === "A") A++;
  });
  const total = P + L + A;
  const pct = total === 0 ? 100 : Math.round(((P + L) / total) * 100);
  let category = "ELIGIBLE";
  if (pct < state.threshold - 10) category = "CRITICAL";
  else if (pct < state.threshold) category = "WARNING";
  return { P, L, A, total, pct, category };
}

// ================= VIEW SWITCHING & AUTH =================
const loginView = document.getElementById("loginView");
const teacherView = document.getElementById("teacherView");
const studentView = document.getElementById("studentView");
const loginForm = document.getElementById("loginForm");
const loginUser = document.getElementById("loginUser");
const loginPass = document.getElementById("loginPass");
const loginError = document.getElementById("loginError");
const userLabel = document.getElementById("userLabel");
const demoHint = document.getElementById("demoHint");

document.querySelectorAll(".role-btn").forEach((btn) => {
  btn.addEventListener("click", () => {
    document.querySelectorAll(".role-btn").forEach((b) => b.classList.remove("active"));
    btn.classList.add("active");
    selectedRole = btn.dataset.role;
    loginError.textContent = "";
    loginUser.value = "";
    loginPass.value = "";

    if (selectedRole === "teacher") {
      userLabel.textContent = "Teacher Username";
      loginUser.placeholder = "e.g. teacher";
      demoHint.innerHTML = `<strong>Demo Teacher:</strong> <code>teacher</code> / Password: <code>admin123</code>`;
    } else {
      userLabel.textContent = "Roll Number";
      loginUser.placeholder = "e.g. STU-001";
      demoHint.innerHTML = `<strong>Demo Student:</strong> <code>STU-001</code> (or STU-001 to STU-100) / Password: <code>student123</code>`;
    }
  });
});

loginForm.addEventListener("submit", (e) => {
  e.preventDefault();
  const user = loginUser.value.trim();
  const pass = loginPass.value;

  if (selectedRole === "teacher") {
    if (user.toLowerCase() === TEACHER_USER && pass === TEACHER_PASS) {
      localStorage.setItem(SESSION_KEY, JSON.stringify({ role: "teacher" }));
      showView();
    } else {
      loginError.textContent = "Invalid teacher username or password.";
    }
  } else {
    const roll = user.toUpperCase();
    const exists = state.students.find((s) => s.id === roll);
    if (exists && pass === STUDENT_DEFAULT_PASS) {
      localStorage.setItem(SESSION_KEY, JSON.stringify({ role: "student", id: roll }));
      showView();
    } else {
      loginError.textContent = "Invalid Roll Number or password.";
    }
  }
});

function logout() {
  localStorage.removeItem(SESSION_KEY);
  loginForm.reset();
  loginError.textContent = "";
  showView();
}

document.getElementById("teacherLogoutBtn").addEventListener("click", logout);
document.getElementById("studentLogoutBtn").addEventListener("click", logout);

function showView() {
  const session = JSON.parse(localStorage.getItem(SESSION_KEY) || "null");
  loginView.classList.add("hidden");
  teacherView.classList.add("hidden");
  studentView.classList.add("hidden");

  if (!session) {
    loginView.classList.remove("hidden");
    return;
  }

  if (session.role === "teacher") {
    teacherView.classList.remove("hidden");
    renderTeacherAll();
  } else if (session.role === "student") {
    const student = state.students.find((s) => s.id === session.id);
    if (!student) {
      logout();
      return;
    }
    studentView.classList.remove("hidden");
    renderStudentPortal(student);
  }
}

// ================= STUDENT PORTAL =================
function renderStudentPortal(student) {
  const st = getStudentStats(student.id);

  document.getElementById("stuWelcomeName").textContent = `Welcome, ${student.name}`;
  document.getElementById("stuWelcomeMeta").textContent = `Roll No: ${student.id} | Section ${student.section} | Min. Requirement: ${state.threshold}%`;

  const alertBox = document.getElementById("stuAlertBox");
  alertBox.className = `alert-box ${st.category}`;
  if (st.category === "ELIGIBLE") {
    alertBox.textContent = `Good standing: Your attendance (${st.pct}%) meets the ${state.threshold}% requirement.`;
  } else if (st.category === "WARNING") {
    alertBox.textContent = `Warning: Your attendance (${st.pct}%) is slightly below the ${state.threshold}% requirement. Attend upcoming classes regularly.`;
  } else {
    alertBox.textContent = `Critical: Your attendance (${st.pct}%) is well below the ${state.threshold}% requirement. Please contact your teacher.`;
  }

  document.getElementById("stuStatsRow").innerHTML = `
    <div class="stat-card"><span>Attendance %</span><strong>${st.pct}%</strong></div>
    <div class="stat-card"><span>Status</span><strong>${st.category}</strong></div>
    <div class="stat-card"><span>Present (P)</span><strong>${st.P}</strong></div>
    <div class="stat-card"><span>Late (L)</span><strong>${st.L}</strong></div>
    <div class="stat-card"><span>Absent (A)</span><strong>${st.A}</strong></div>
    <div class="stat-card"><span>Total Days</span><strong>${st.total}</strong></div>
  `;

  const labelMap = { P: "Present", L: "Late", A: "Absent" };
  const dates = Object.keys(state.records).sort().reverse();
  const rows = dates
    .filter((d) => state.records[d][student.id])
    .map((d) => {
      const code = state.records[d][student.id];
      return `
        <tr>
          <td>${d}</td>
          <td><span class="badge ${code}">${labelMap[code]}</span></td>
        </tr>
      `;
    });

  document.getElementById("stuHistoryBody").innerHTML =
    rows.length > 0 ? rows.join("") : `<tr><td colspan="2">No attendance recorded yet.</td></tr>`;
}

// ================= TEACHER PORTAL =================
const datePicker = document.getElementById("datePicker");
const thresholdInput = document.getElementById("thresholdInput");
const rosterSearch = document.getElementById("rosterSearch");
const sectionFilter = document.getElementById("sectionFilter");
const reportFilter = document.getElementById("reportFilter");

datePicker.value = getTodayISO();
thresholdInput.value = state.threshold;

document.querySelectorAll(".tab-btn").forEach((btn) => {
  btn.addEventListener("click", () => {
    document.querySelectorAll(".tab-btn").forEach((b) => b.classList.remove("active"));
    document.querySelectorAll(".tab-panel").forEach((p) => p.classList.remove("active"));
    btn.classList.add("active");
    document.getElementById(`tab-${btn.dataset.tab}`).classList.add("active");
    renderTeacherAll();
  });
});

thresholdInput.addEventListener("input", () => {
  state.threshold = Math.max(1, Math.min(100, Number(thresholdInput.value) || 75));
  saveState();
  renderTeacherAll();
});

function setMark(date, studentId, status) {
  if (!state.records[date]) state.records[date] = {};
  state.records[date][studentId] = status;
  saveState();
  renderRoster();
  renderReport();
}

function renderRoster() {
  const date = datePicker.value;
  const q = rosterSearch.value.trim().toLowerCase();
  const sec = sectionFilter.value;
  const dayMap = state.records[date] || {};

  let P = 0, L = 0, A = 0, unmarked = 0;
  state.students.forEach((s) => {
    const st = dayMap[s.id];
    if (st === "P") P++;
    else if (st === "L") L++;
    else if (st === "A") A++;
    else unmarked++;
  });

  document.getElementById("dailyStats").innerHTML = `
    <div class="stat-card"><span>Total Students</span><strong>${state.students.length}</strong></div>
    <div class="stat-card"><span>Present (P)</span><strong>${P}</strong></div>
    <div class="stat-card"><span>Late (L)</span><strong>${L}</strong></div>
    <div class="stat-card"><span>Absent (A)</span><strong>${A}</strong></div>
    <div class="stat-card"><span>Unmarked</span><strong>${unmarked}</strong></div>
  `;

  const filtered = state.students.filter((s) => {
    const matchSec = sec === "ALL" || s.section === sec;
    const matchQ = s.name.toLowerCase().includes(q) || s.id.toLowerCase().includes(q);
    return matchSec && matchQ;
  });

  document.getElementById("rosterBody").innerHTML = filtered.map((s) => {
    const cur = dayMap[s.id] || "";
    return `
      <tr>
        <td>${s.id}</td>
        <td>${s.name}</td>
        <td>Section ${s.section}</td>
        <td>
          <div class="status-btns">
            <button class="mark-btn P ${cur === "P" ? "active" : ""}" onclick="setMark('${date}','${s.id}','P')">P</button>
            <button class="mark-btn L ${cur === "L" ? "active" : ""}" onclick="setMark('${date}','${s.id}','L')">L</button>
            <button class="mark-btn A ${cur === "A" ? "active" : ""}" onclick="setMark('${date}','${s.id}','A')">A</button>
          </div>
        </td>
      </tr>
    `;
  }).join("");
}

function renderReport() {
  const filter = reportFilter.value;
  let eligible = 0, warning = 0, critical = 0;

  const rows = state.students.map((s) => {
    const st = getStudentStats(s.id);
    if (st.category === "ELIGIBLE") eligible++;
    else if (st.category === "WARNING") warning++;
    else critical++;
    return { s, st };
  });

  document.getElementById("reportStats").innerHTML = `
    <div class="stat-card"><span>Requirement</span><strong>${state.threshold}%</strong></div>
    <div class="stat-card"><span>Eligible</span><strong>${eligible}</strong></div>
    <div class="stat-card"><span>Warning</span><strong>${warning}</strong></div>
    <div class="stat-card"><span>Critical</span><strong>${critical}</strong></div>
  `;

  const visible = rows.filter((r) => filter === "ALL" || r.st.category === filter);
  document.getElementById("reportBody").innerHTML = visible.map(({ s, st }) => `
    <tr>
      <td>${s.id}</td>
      <td>${s.name}</td>
      <td>Section ${s.section}</td>
      <td>${st.P} / ${st.L} / ${st.A}</td>
      <td>${st.total}</td>
      <td><strong>${st.pct}%</strong></td>
      <td><span class="badge ${st.category}">${st.category}</span></td>
    </tr>
  `).join("");
}

function renderStudents() {
  document.getElementById("studentCountText").textContent = `Total registered students: ${state.students.length}`;
  document.getElementById("studentsBody").innerHTML = state.students.map((s) => `
    <tr>
      <td>${s.id}</td>
      <td>${s.name}</td>
      <td>Section ${s.section}</td>
      <td><button class="btn danger small" onclick="deleteStudent('${s.id}')">Delete</button></td>
    </tr>
  `).join("");
}

function deleteStudent(id) {
  if (!confirm(`Delete student ${id}?`)) return;
  state.students = state.students.filter((s) => s.id !== id);
  Object.keys(state.records).forEach((d) => delete state.records[d][id]);
  saveState();
  renderTeacherAll();
}

datePicker.addEventListener("change", renderRoster);
rosterSearch.addEventListener("input", renderRoster);
sectionFilter.addEventListener("change", renderRoster);
reportFilter.addEventListener("change", renderReport);

document.getElementById("markAllBtn").addEventListener("click", () => {
  const date = datePicker.value;
  if (!state.records[date]) state.records[date] = {};
  state.students.forEach((s) => { state.records[date][s.id] = "P"; });
  saveState();
  renderTeacherAll();
});

document.getElementById("addStudentForm").addEventListener("submit", (e) => {
  e.preventDefault();
  const id = document.getElementById("newRoll").value.trim().toUpperCase();
  const name = document.getElementById("newName").value.trim();
  const section = document.getElementById("newSection").value;
  if (state.students.some((s) => s.id === id)) {
    alert("Roll number already exists!");
    return;
  }
  state.students.push({ id, name, section });
  saveState();
  e.target.reset();
  renderTeacherAll();
});

document.getElementById("resetDataBtn").addEventListener("click", () => {
  if (!confirm("Reset everything back to the 100 sample students?")) return;
  state = createSampleData();
  thresholdInput.value = state.threshold;
  saveState();
  renderTeacherAll();
});

document.getElementById("exportCsvBtn").addEventListener("click", () => {
  const header = "Roll No,Name,Section,Present,Late,Absent,Total Days,Percentage,Status\n";
  const body = state.students.map((s) => {
    const st = getStudentStats(s.id);
    return `${s.id},"${s.name}",${s.section},${st.P},${st.L},${st.A},${st.total},${st.pct}%,${st.category}`;
  }).join("\n");
  const blob = new Blob([header + body], { type: "text/csv;charset=utf-8;" });
  const link = document.createElement("a");
  link.href = URL.createObjectURL(blob);
  link.download = `attendance-report-${getTodayISO()}.csv`;
  link.click();
});

function renderTeacherAll() {
  renderRoster();
  renderReport();
  renderStudents();
}

// Boot the app
showView();
