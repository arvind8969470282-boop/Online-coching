/* Shared Admin-published course and practice-series data.
   Student results/attempt history and the existing Wrong Questions sync are untouched. */
import { getApps } from "https://www.gstatic.com/firebasejs/13.5.1/firebase-app.js";
import { getAuth, onAuthStateChanged } from "https://www.gstatic.com/firebasejs/13.5.1/firebase-auth.js";
import {
  getFirestore, collection, doc, getDocs, query, where, writeBatch, serverTimestamp, setDoc
} from "https://www.gstatic.com/firebasejs/13.5.1/firebase-firestore.js";

const ADMIN_UID = "g358wyVzErfgHmWItaM4mQEOqCz1";
const app = getApps()[0];
if (!app) throw new Error("Firebase app is not initialized.");
const auth = getAuth(app);
const db = getFirestore(app);

const safeArray = value => Array.isArray(value) ? value : [];
const ordered = rows => rows.sort((a,b) => (Number(a.order)||0) - (Number(b.order)||0));
const idAt = (prefix, index) => prefix + "_" + String(index).padStart(4,"0");

async function replaceCollection(ref, entries) {
  const existingSnap = await getDocs(ref);
  const remaining = new Map(existingSnap.docs.map(item => [item.id, item.ref]));
  let batch = writeBatch(db), pending = 0;
  const flush = async () => {
    if (!pending) return;
    await batch.commit();
    batch = writeBatch(db);
    pending = 0;
  };
  for (const entry of entries) {
    const target = doc(ref, entry.id);
    remaining.delete(entry.id);
    batch.set(target, entry.data);
    pending++;
    if (pending >= 400) await flush();
  }
  for (const oldRef of remaining.values()) {
    batch.delete(oldRef);
    pending++;
    if (pending >= 400) await flush();
  }
  await flush();
}

async function writeCourse(course, courseIndex) {
  const courseId = idAt("course", courseIndex);
  await setDoc(doc(db, "courses", courseId), {
      name: String(course.name || ""),
      cls: String(course.cls || ""),
      teacher: String(course.teacher || ""),
      type: String(course.type || "Free"),
      progress: Number(course.progress) || 0,
      icon: String(course.icon || "📘"),
      biharSiSection: course.biharSiSection === true,
      published: true,
      order: courseIndex,
      updatedAt: serverTimestamp()
    });

  const subjects = safeArray(course.subjects);
  const subjectEntries = subjects.map((subject, subjectIndex) => ({
    id: idAt("subject", subjectIndex),
    data: { name: String(subject.name || ""), demoMarker: String(subject.demoMarker || ""), order: subjectIndex }
  }));
  await replaceCollection(collection(db, "courses", courseId, "subjects"), subjectEntries);

  for (let si = 0; si < subjects.length; si++) {
    const subject = subjects[si], subjectId = idAt("subject", si);
    const chapters = safeArray(subject.chapters);
    const chapterEntries = chapters.map((chapter, chapterIndex) => ({
      id: idAt("chapter", chapterIndex),
      data: {
        name: String(chapter.name || ""),
        demoMarker: String(chapter.demoMarker || ""),
        materials: safeArray(chapter.materials).map(String),
        order: chapterIndex
      }
    }));
    await replaceCollection(collection(db, "courses", courseId, "subjects", subjectId, "chapters"), chapterEntries);

    for (let ci = 0; ci < chapters.length; ci++) {
      const chapter = chapters[ci], chapterId = idAt("chapter", ci);
      const sets = safeArray(chapter.practiceSets);
      const setEntries = sets.map((rawSet, setIndex) => {
        const set = typeof rawSet === "string" ? {name:rawSet,questions:[]} : (rawSet || {});
        return {
          id: idAt("set", setIndex),
          data: {
            name: String(set.name || ("Practice Set " + (setIndex + 1))),
            demoMarker: String(set.demoMarker || ""),
            published: set.published === true,
            order: setIndex
          }
        };
      });
      await replaceCollection(collection(db, "courses", courseId, "subjects", subjectId, "chapters", chapterId, "practiceSets"), setEntries);

      for (let pi = 0; pi < sets.length; pi++) {
        const rawSet = sets[pi], set = typeof rawSet === "string" ? {questions:[]} : (rawSet || {});
        const setId = idAt("set", pi);
        const questions = safeArray(set.questions);
        const questionEntries = questions.map((q, questionIndex) => ({
          id: idAt("question", questionIndex),
          data: {
            q: String(q.q || ""),
            o: safeArray(q.o).map(String),
            a: Number(q.a),
            e: String(q.e || ""),
            order: questionIndex
          }
        }));
        await replaceCollection(collection(db, "courses", courseId, "subjects", subjectId, "chapters", chapterId, "practiceSets", setId, "questions"), questionEntries);
      }
    }
  }
}

async function uploadAllCourses() {
  const courses = safeArray(window.__ocGetCourses?.());
  for (let i = 0; i < courses.length; i++) await writeCourse(courses[i], i);
}

async function readCourse(courseDoc, includeDrafts) {
  const course = courseDoc.data();
  const courseId = courseDoc.id;
  const subjectSnap = await getDocs(collection(db, "courses", courseId, "subjects"));
  course.subjects = ordered(await Promise.all(subjectSnap.docs.map(async subjectDoc => {
    const subject = subjectDoc.data(), subjectId = subjectDoc.id;
    const chapterSnap = await getDocs(collection(db, "courses", courseId, "subjects", subjectId, "chapters"));
    subject.chapters = ordered(await Promise.all(chapterSnap.docs.map(async chapterDoc => {
      const chapter = chapterDoc.data(), chapterId = chapterDoc.id;
      const setsRef = collection(db, "courses", courseId, "subjects", subjectId, "chapters", chapterId, "practiceSets");
      const setsQuery = includeDrafts ? setsRef : query(setsRef, where("published", "==", true));
      const setSnap = await getDocs(setsQuery);
      chapter.practiceSets = ordered(await Promise.all(setSnap.docs.map(async setDoc => {
        const set = setDoc.data();
        const questionSnap = await getDocs(collection(db, "courses", courseId, "subjects", subjectId, "chapters", chapterId, "practiceSets", setDoc.id, "questions"));
        set.questions = ordered(questionSnap.docs.map(questionDoc => questionDoc.data()));
        return set;
      })));
      chapter.materials = safeArray(chapter.materials);
      return chapter;
    })));
    return subject;
  })));
  return course;
}

async function loadPublishedCourses(includeDrafts) {
  const coursesRef = collection(db, "courses");
  const snap = includeDrafts
    ? await getDocs(coursesRef)
    : await getDocs(query(coursesRef, where("published", "==", true)));
  const loaded = await Promise.all(snap.docs.map(item => readCourse(item, includeDrafts)));
  return ordered(loaded);
}

/* Preserve this device's current course data before cloud data replaces it. */
function backupLocalCoursesBeforeCloudLoad() {
  const localCourses = safeArray(window.__ocGetCourses?.());
  if (!localCourses.length) return true;
  try {
    const snapshot = JSON.stringify({
      savedAt: new Date().toISOString(),
      courses: localCourses
    });
    localStorage.setItem("oc_courses_pre_cloud_backup_v1", snapshot);
    return localStorage.getItem("oc_courses_pre_cloud_backup_v1") === snapshot;
  } catch (error) {
    console.error("Local course backup failed:", error);
    return false;
  }
}

let syncTimer = null, syncRunning = false, syncAgain = false;
function scheduleAdminSync() {
  if (syncTimer) clearTimeout(syncTimer);
  syncTimer = setTimeout(async () => {
    if (syncRunning) { syncAgain = true; return; }
    syncRunning = true;
    try {
      await uploadAllCourses();
      localStorage.setItem("oc_course_cloud_sync_ok", String(Date.now()));
    } catch (error) {
      console.error("Course cloud sync failed:", error);
      window.toast?.("Series cloud में सेव नहीं हो पाई। Internet/Firebase Rules जाँचें।");
    } finally {
      syncRunning = false;
      if (syncAgain) { syncAgain = false; scheduleAdminSync(); }
    }
  }, 700);
}

let loginTasks = new Map();
async function prepareSignedInUser(user) {
  if (!user) return;
  if (loginTasks.has(user.uid)) return loginTasks.get(user.uid);
  const task = (async () => {
    const isAdmin = user.uid === ADMIN_UID;
    const cloudSnap = await getDocs(collection(db, "courses"));
    if (isAdmin && cloudSnap.empty) {
      // One-time migration: seed the shared database from the Admin device's saved courses.
      await uploadAllCourses();
    } else {
      const loaded = await loadPublishedCourses(isAdmin);
      if (!backupLocalCoursesBeforeCloudLoad()) {
        throw new Error("इस मोबाइल का पुराना course data सुरक्षित नहीं हो पाया; cloud data लोड नहीं किया गया।");
      }
      // Students must never fall back to stale device-local courses when cloud has no published courses.
      if (loaded.length || !isAdmin) window.__ocSetCourses?.(loaded);
    }
    if (isAdmin) {
      const originalSave = window.saveSaved;
      if (typeof originalSave === "function" && !originalSave.__ocCloudWrapped) {
        const wrapped = function() {
          const result = originalSave.apply(this, arguments);
          scheduleAdminSync();
          return result;
        };
        wrapped.__ocCloudWrapped = true;
        window.saveSaved = wrapped;
      }
    }
  })();
  loginTasks.set(user.uid, task);
  try { await task; } catch (error) { loginTasks.delete(user.uid); throw error; }
}

const originalSetAuthUser = window.setAuthUser;
if (typeof originalSetAuthUser === "function" && !originalSetAuthUser.__ocCloudWrapped) {
  const wrappedSetAuthUser = async function(profile, email) {
    try {
      if (auth.currentUser) await prepareSignedInUser(auth.currentUser);
    } catch (error) {
      console.error("Shared course load failed:", error);
      window.toast?.("Published Series लोड नहीं हो पाई। Internet/Firebase Rules जाँचें।");
    }
    return originalSetAuthUser.call(this, profile, email);
  };
  wrappedSetAuthUser.__ocCloudWrapped = true;
  window.setAuthUser = wrappedSetAuthUser;
}

onAuthStateChanged(auth, user => {
  if (user) prepareSignedInUser(user).catch(error => console.error("Course sync init failed:", error));
});
