/* Online Coaching: Teacher management module */
window.teachers = window.teachers || [{name:"Admin",email:"",subject:"All Subjects",status:"Active",primary:true}];
window.renderTeachersPage = function () {
  const rows = window.teachers.map((t,i) => `<tr><td>${t.name}</td><td>${t.email || "Primary account"}</td><td>${t.subject}</td><td>${t.status}</td><td>${t.primary ? "Protected" : `<button class="btn danger" onclick="removeTeacher(${i})">Remove</button>`}</td></tr>`).join("");
  return `<div class="welcome"><div><h1>Manage Teachers</h1><div class="muted">Teacher records और subject assignment</div></div><button class="btn" onclick="document.getElementById('teacherForm').classList.toggle('hide')">＋ Add Teacher</button></div><div id="teacherForm" class="card hide"><h3>Add New Teacher</h3><div class="field"><label>Teacher का नाम</label><input id="teacherName" placeholder="पूरा नाम"></div><div class="field"><label>Email</label><input id="teacherEmail" type="email" placeholder="teacher@example.com"></div><div class="field"><label>Subject / विभाग</label><select id="teacherSubject"><option>All Subjects</option><option>Mathematics</option><option>Science</option><option>Physics</option><option>Chemistry</option><option>Biology</option><option>English</option><option>Hindi</option><option>Social Science</option><option>Competitive Exams</option></select></div><button class="btn" onclick="saveTeacher()">Save Teacher</button></div><div class="tablewrap"><table><thead><tr><th>TEACHER</th><th>EMAIL</th><th>SUBJECT</th><th>STATUS</th><th>ACTION</th></tr></thead><tbody>${rows}</tbody></table></div><p class="muted">Teacher login invitation और permissions को Firebase Authentication से जोड़ना अगला backend चरण है।</p>`;
};
window.saveTeacher = function () {
  const name = document.getElementById("teacherName").value.trim();
  const email = document.getElementById("teacherEmail").value.trim();
  const subject = document.getElementById("teacherSubject").value;
  if (!name || !email) return alert("नाम और email भरें");
  if (!/^[^\\s@]+@[^\\s@]+\\.[^\\s@]+$/.test(email)) return alert("सही email डालें");
  if (window.teachers.some(t => t.email.toLowerCase() === email.toLowerCase())) return alert("यह email पहले से मौजूद है");
  window.teachers.push({name,email,subject,status:"Pending",primary:false});
  localStorage.setItem("online_coaching_teachers", JSON.stringify(window.teachers));
  if (typeof render === "function") render();
};
window.removeTeacher = function (i) {
  if (window.teachers[i] && !window.teachers[i].primary && confirm("इस Teacher को हटाएँ?")) {
    window.teachers.splice(i,1);
    localStorage.setItem("online_coaching_teachers", JSON.stringify(window.teachers));
    if (typeof render === "function") render();
  }
};
try { const saved = JSON.parse(localStorage.getItem("online_coaching_teachers") || "null"); if (saved) window.teachers = saved; } catch (_) {}
