/* Firebase sync for Admin-created chapter Practice Sets only.
   Existing course navigation, attempts, results and other app systems remain unchanged. */
import { getApp } from "https://www.gstatic.com/firebasejs/13.5.1/firebase-app.js";
import { getAuth } from "https://www.gstatic.com/firebasejs/13.5.1/firebase-auth.js";
import {
  getFirestore, collection, doc, getDocs, query, where, setDoc, serverTimestamp
} from "https://www.gstatic.com/firebasejs/13.5.1/firebase-firestore.js";

const app = getApp();
const auth = getAuth(app);
const db = getFirestore(app);
let syncTimer = null;
let syncQueue = Promise.resolve();
let lastLoadedUid = "";

function safeId(value) {
  return String(value || "item").normalize("NFKC").toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, "-").replace(/^-+|-+$/g, "").slice(0, 80) || "item";
}
function courseId(course) {
  return safeId(String(course.cls || "class") + "-" + String(course.name || "course"));
}
function plain(value) {
  return JSON.parse(JSON.stringify(value ?? null));
}
function notify(message) {
  if (typeof window.toast === "function") window.toast(message);
  else console.info("[Practice Set Sync]", message);
}
function appCourses() {
  return typeof courses !== "undefined" && Array.isArray(courses) ? courses : [];
}
function chapterRows(course) {
  const rows = [];
  (Array.isArray(course.subjects) ? course.subjects : []).forEach(subject => {
    (Array.isArray(subject.chapters) ? subject.chapters : []).forEach(chapter => {
      rows.push({ subjectName: subject.name || "", chapterName: chapter.name || "", chapter });
    });
  });
  return rows;
}

async function publishAdminCourses() {
  const user = auth.currentUser;
  if (!user || typeof role === "undefined" || !["Admin", "Teacher"].includes(role)) return;
  const source = appCourses();
  if (!source.length) return;

  for (const course of source) {
    const id = courseId(course);
    const subjects = (Array.isArray(course.subjects) ? course.subjects : []).map(subject => ({
      name: subject.name || "",
      chapters: (Array.isArray(subject.chapters) ? subject.chapters : []).map(chapter => ({
        name: chapter.name || "",
        materials: Array.isArray(chapter.materials) ? chapter.materials : []
      }))
    }));
    const courseData = {
      name: course.name || "Course",
      cls: course.cls || "",
      teacher: course.teacher || "Online Coaching",
      type: course.type || "Free",
      progress: Number(course.progress) || 0,
      icon: course.icon || "📘",
      subjects,
      published: true,
      updatedAt: serverTimestamp(),
      updatedBy: user.uid
    };
    await setDoc(doc(db, "courses", id), courseData, { merge: true });

    for (const row of chapterRows(course)) {
      const sets = Array.isArray(row.chapter.practiceSets) ? row.chapter.practiceSets : [];
      for (let index = 0; index < sets.length; index++) {
        const raw = sets[index];
        const set = typeof raw === "string" ? { name: raw, questions: [] } : (raw || {});
        const questions = Array.isArray(set.questions) ? plain(set.questions) : [];
        if (!questions.length) continue;

        // The existing Admin-created sets have no separate draft flag.
        // They are therefore shared as published, matching their current visible status.
        const setId = String(index + 1).padStart(3, "0") + "-" + safeId(set.name || ("Practice Set " + (index + 1)));
        await setDoc(doc(db, "courses", id, "practiceSets", setId), {
          name: set.name || ("Practice Set " + (index + 1)),
          questions,
          order: index,
          published: true,
          courseName: course.name || "Course",
          courseClass: course.cls || "",
          subjectName: row.subjectName,
          chapterName: row.chapterName,
          updatedAt: serverTimestamp(),
          updatedBy: user.uid
        }, { merge: true });
        if (typeof set === "object") set.published = true;
      }
    }
  }
}

function scheduleAdminSync() {
  if (!auth.currentUser || typeof role === "undefined" || !["Admin", "Teacher"].includes(role)) return;
  clearTimeout(syncTimer);
  syncTimer = setTimeout(() => {
    syncQueue = syncQueue.then(publishAdminCourses).catch(error => {
      console.error("Practice Set cloud publish failed:", error);
      notify("Practice Set cloud sync नहीं हो पाया। Internet / Firebase access जाँचें।");
    });
  }, 450);
}

async function loadPublishedCoursesForStudent() {
  const user = auth.currentUser;
  if (!user || typeof role === "undefined" || role !== "Student") return;
  const courseSnap = await getDocs(query(collection(db, "courses"), where("published", "==", true)));
  const local = appCourses().slice();
  const remoteCourses = [];

  for (const courseDoc of courseSnap.docs) {
    const data = courseDoc.data();
    const course = {
      name: data.name || "Course",
      cls: data.cls || "",
      teacher: data.teacher || "Online Coaching",
      type: data.type || "Free",
      progress: Number(data.progress) || 0,
      icon: data.icon || "📘",
      subjects: (Array.isArray(data.subjects) ? plain(data.subjects) : []).map(subject => ({
        name: subject.name || "",
        chapters: (Array.isArray(subject.chapters) ? subject.chapters : []).map(chapter => ({
          name: chapter.name || "",
          materials: Array.isArray(chapter.materials) ? chapter.materials : [],
          practiceSets: []
        }))
      }))
    };
    const setsSnap = await getDocs(query(
      collection(db, "courses", courseDoc.id, "practiceSets"),
      where("published", "==", true)
    ));
    for (const setDocSnap of setsSnap.docs) {
      const set = setDocSnap.data();
      const subject = course.subjects.find(item => item.name === set.subjectName);
      const chapter = subject && subject.chapters.find(item => item.name === set.chapterName);
      if (!chapter) continue;
      chapter.practiceSets.push({
        name: set.name || "Practice Set",
        questions: Array.isArray(set.questions) ? set.questions : [],
        order: Number(set.order) || 0,
        published: true
      });
    }
    course.subjects.forEach(subject => subject.chapters.forEach(chapter => {
      chapter.practiceSets.sort((a, b) => {
        const ai = Number(a.order) || 0, bi = Number(b.order) || 0;
        return ai - bi;
      });
    }));
    remoteCourses.push(course);
  }

  // Keep existing local/demo courses; replace matching courses with their shared cloud copy.
  for (const remote of remoteCourses) {
    const key = courseId(remote);
    const index = local.findIndex(item => courseId(item) === key);
    if (index >= 0) local[index] = remote;
    else local.push(remote);
  }
  courses = local;
  if (typeof saveSaved === "function") saveSaved();
  lastLoadedUid = user.uid;
}

const originalSaveSaved = window.saveSaved;
if (typeof originalSaveSaved === "function") {
  window.saveSaved = function () {
    const result = originalSaveSaved.apply(this, arguments);
    scheduleAdminSync();
    return result;
  };
}

const originalSetAuthUser = window.setAuthUser;
if (typeof originalSetAuthUser === "function") {
  window.setAuthUser = function (profile, email) {
    const result = originalSetAuthUser.apply(this, arguments);
    const user = auth.currentUser;
    if (!user) return result;
    const task = role === "Student"
      ? loadPublishedCoursesForStudent()
      : publishAdminCourses();
    Promise.resolve(task).then(() => {
      if (typeof render === "function") render();
    }).catch(error => {
      console.error("Practice Set sync failed:", error);
      notify("Published Practice Sets लोड नहीं हो पाए। Internet / Firebase access जाँचें।");
    });
    return result;
  };
}

// Also handle an already-authenticated session when this module initializes.
if (auth.currentUser && lastLoadedUid !== auth.currentUser.uid) {
  const task = typeof role !== "undefined" && role === "Student"
    ? loadPublishedCoursesForStudent()
    : publishAdminCourses();
  Promise.resolve(task).then(() => {
    if (typeof render === "function") render();
  }).catch(error => console.error("Initial Practice Set sync failed:", error));
}
