/* Shared course and practice-set catalog.
   Admin device migrates its existing local catalog once; Firestore becomes the shared source.
   Student attempts remain keyed to the authenticated student and are not stored in shared course documents. */
import { getApps } from "https://www.gstatic.com/firebasejs/13.5.1/firebase-app.js";
import { getAuth, onAuthStateChanged } from "https://www.gstatic.com/firebasejs/13.5.1/firebase-auth.js";
import {
  getFirestore, collection, doc, getDocs, query, where, setDoc, serverTimestamp
} from "https://www.gstatic.com/firebasejs/13.5.1/firebase-firestore.js";

const app = getApps()[0];
if (!app) throw new Error("Firebase app initialize नहीं हुआ।");
const auth = getAuth(app);
const db = getFirestore(app);
let activeUid = null;
let loadingCloud = false;
let writeQueue = Promise.resolve();
let originalSave = null;
function stableId(value) {
  let h = 2166136261;
  const s = String(value);
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0).toString(16);
}
function clone(value) {
  return JSON.parse(JSON.stringify(value ?? null));
}
function splitCourse(course, courseIndex) {
  const base = clone(course) || {};
  if (!Array.isArray(base.subjects)) base.subjects = [];
  const sets = [];
  base.subjects.forEach((subject, subjectIndex) => {
    if (!Array.isArray(subject.chapters)) subject.chapters = [];
    subject.chapters.forEach((chapter, chapterIndex) => {
      const practiceSets = Array.isArray(chapter.practiceSets) ? chapter.practiceSets : [];
      delete chapter.practiceSets;
      practiceSets.forEach((rawSet, setIndex) => {
        const set = typeof rawSet === "string" ? { name: rawSet, questions: [] } : clone(rawSet);
        const id = "s_" + stableId([subjectIndex, chapterIndex, setIndex, set.name || ""].join("|"));
        sets.push({
          id, subjectIndex, chapterIndex, setIndex,
          subjectName: subject.name || "", chapterName: chapter.name || "",
          name: set.name || ("Practice Set " + (setIndex + 1)),
          questions: Array.isArray(set.questions) ? set.questions : [],
          published: set.published !== false
        });
      });
    });
  });
  const id = "c_" + stableId(String(course.name || "Course") + "|" + String(course.cls || ""));
  return { id, data: { ...base, published: true, updatedAt: serverTimestamp() }, sets };
}
async function writeCatalog(sourceCourses) {
  if (!activeUid || role === "Student") return;
  const jobs = [];
  (Array.isArray(sourceCourses) ? sourceCourses : []).forEach((course, index) => {
    const item = splitCourse(course, index);
    jobs.push(setDoc(doc(db, "courses", item.id), item.data));
    item.sets.forEach(set => {
      const { id, ...data } = set;
      jobs.push(setDoc(doc(db, "courses", item.id, "practiceSets", id), {
        ...data, updatedAt: serverTimestamp()
      }));
    });
  });
  await Promise.all(jobs);
}
async function readCatalog(isAdmin) {
  const courseRef = collection(db, "courses");
  const courseSnap = isAdmin
    ? await getDocs(courseRef)
    : await getDocs(query(courseRef, where("published", "==", true)));
  // Login needs only the small course/subject/chapter outline.
  // Practice questions are fetched only when a student/admin opens that chapter.
  return courseSnap.docs.map(courseDoc => {
    const course = courseDoc.data();
    if (!Array.isArray(course.subjects)) course.subjects = [];
    course.subjects.forEach(subject => {
      if (!Array.isArray(subject.chapters)) subject.chapters = [];
      subject.chapters.forEach(chapter => {
        chapter.practiceSets = Array.isArray(chapter.practiceSets) ? chapter.practiceSets : [];
      });
    });
    return course;
  });
}
const loadedChapterSets = new Set();
function courseFirestoreId(course) {
  return "c_" + stableId(String(course?.name || "Course") + "|" + String(course?.cls || ""));
}
async function loadChapterPracticeSets(course, subject, chapter) {
  if (!course || !subject || !chapter || !activeUid) return;
  const subjectIndex = (course.subjects || []).indexOf(subject);
  const chapterIndex = (subject.chapters || []).indexOf(chapter);
  if (subjectIndex < 0 || chapterIndex < 0) return;
  const cacheKey = courseFirestoreId(course) + "|" + subjectIndex + "|" + chapterIndex;
  if (loadedChapterSets.has(cacheKey)) return;
  const ref = collection(db, "courses", courseFirestoreId(course), "practiceSets");
  const snap = role === "Student"
    ? await getDocs(query(ref, where("subjectIndex", "==", subjectIndex), where("published", "==", true)))
    : await getDocs(query(ref, where("subjectIndex", "==", subjectIndex)));
  const remoteSets = snap.docs
    .map(d => ({ id: d.id, ...d.data() }))
    .filter(set => Number(set.chapterIndex) === chapterIndex)
    .sort((a,b) => (Number(a.setIndex)||0) - (Number(b.setIndex)||0))
    .map(set => ({
      name: set.name || "Practice Set",
      questions: Array.isArray(set.questions) ? set.questions : [],
      published: set.published !== false
    }));
  // Preserve any sets already present in the Admin browser's local catalog.
  const inMemorySets = Array.isArray(chapter.practiceSets) ? chapter.practiceSets : [];
  const savedLocalSets = typeof window.getLocalChapterPracticeSets === "function"
    ? window.getLocalChapterPracticeSets(course, subject, chapter) : [];
  const localSets = inMemorySets.length ? inMemorySets : savedLocalSets;
  const merged = remoteSets.map(remoteSet => {
    const local = localSets.find(item => String(item?.name || "") === remoteSet.name);
    if (!local) return remoteSet;
    const localQuestions = Array.isArray(local.questions) ? local.questions : [];
    const remoteQuestions = Array.isArray(remoteSet.questions) ? remoteSet.questions : [];
    return {
      ...remoteSet, ...local,
      questions: localQuestions.length >= remoteQuestions.length ? localQuestions : remoteQuestions,
      published: remoteSet.published === true || local.published === true
    };
  });
  localSets.forEach(local => {
    if (!merged.some(item => String(item?.name || "") === String(local?.name || ""))) merged.push(local);
  });
  chapter.practiceSets = merged;
  loadedChapterSets.add(cacheKey);
}
window.ensureChapterPracticeSetsLoaded = loadChapterPracticeSets;

// Load every chapter's Practice Set list before showing the subject/series screen.
// This keeps the first displayed counts correct after each fresh login, for Admin
// and Student, instead of showing 0 until a chapter is opened.
const oldOpenSubjectForPracticeSetCounts = window.openSubject;
if (typeof oldOpenSubjectForPracticeSetCounts === "function") {
  window.openSubject = async function(index) {
    const course = courses[activeCourseIndex];
    const subject = course && course.subjects[index];
    if (!subject) return oldOpenSubjectForPracticeSetCounts.apply(this, arguments);
    try {
      if (typeof toast === "function" && (subject.chapters || []).length) {
        toast("इस विषय की Practice Sets की संख्या लोड हो रही है…");
      }
      await Promise.all((subject.chapters || []).map(chapter =>
        loadChapterPracticeSets(course, subject, chapter)
      ));
    } catch (error) {
      console.error("Subject Practice Set counts load failed:", error);
      if (typeof toast === "function") {
        toast("Practice Sets की संख्या लोड नहीं हुई। Internet/Firebase access जाँचें।");
      }
    }
    return oldOpenSubjectForPracticeSetCounts.apply(this, arguments);
  };
}

function mergeNamedItems(remoteItems, localItems, mergeItem) {
  const result = Array.isArray(remoteItems) ? remoteItems.map(clone) : [];
  (Array.isArray(localItems) ? localItems : []).forEach(local => {
    const index = result.findIndex(remote => String(remote.name || "") === String(local.name || ""));
    if (index < 0) result.push(clone(local));
    else result[index] = mergeItem(result[index], local);
  });
  return result;
}
function mergeChapter(remote, local) {
  const merged = { ...remote, ...local };
  merged.materials = [...new Set([...(remote.materials || []), ...(local.materials || [])])];
  merged.practiceSets = mergeNamedItems(remote.practiceSets, local.practiceSets, (a, b) => {
    const mergedSet = { ...a, ...b };
    const aq = Array.isArray(a.questions) ? a.questions : [];
    const bq = Array.isArray(b.questions) ? b.questions : [];
    mergedSet.questions = bq.length >= aq.length ? bq : aq;
    mergedSet.published = a.published === true || b.published === true;
    return mergedSet;
  });
  return merged;
}
function mergeCourse(remote, local) {
  const merged = { ...remote, ...local };
  merged.subjects = mergeNamedItems(remote.subjects, local.subjects, (a, b) => {
    const subject = { ...a, ...b };
    subject.chapters = mergeNamedItems(a.chapters, b.chapters, mergeChapter);
    return subject;
  });
  return merged;
}
function mergeCatalog(remoteCourses, localCourses) {
  const result = (Array.isArray(remoteCourses) ? remoteCourses : []).map(clone);
  (Array.isArray(localCourses) ? localCourses : []).forEach(local => {
    const key = String(local.name || local.title || "Course") + "|" + String(local.cls || local.className || "");
    const index = result.findIndex(remote =>
      String(remote.name || remote.title || "Course") + "|" + String(remote.cls || remote.className || "") === key
    );
    if (index < 0) result.push(clone(local));
    else result[index] = mergeCourse(result[index], local);
  });
  return result;
}
function comparableCatalogValue(value) {
  if (Array.isArray(value)) return value.map(comparableCatalogValue);
  if (value && typeof value === "object") {
    const result = {};
    Object.keys(value).sort().forEach(key => {
      if (key === "updatedAt" || typeof value[key] === "undefined") return;
      result[key] = comparableCatalogValue(value[key]);
    });
    return result;
  }
  return value;
}
function courseCatalogKey(course) {
  return String(course?.name || course?.title || "Course") + "|" +
    String(course?.cls || course?.className || "");
}
async function loadSharedCatalog(profile) {
  if (!activeUid || loadingCloud) return;
  loadingCloud = true;
  try {
    const isAdmin = profile.role === "Admin" || profile.role === "Teacher";
    const remote = await readCatalog(isAdmin);
    if (isAdmin) {
      // Merge local Admin data with Firestore, but only upload courses that
      // actually differ. Rewriting every Practice Set on every login caused
      // unnecessary Firestore traffic and made the Dashboard feel frozen.
      const localCourses = Array.isArray(courses) ? courses : [];
      const merged = mergeCatalog(remote, localCourses);
      const remoteByKey = new Map(remote.map(course => [courseCatalogKey(course), course]));
      const changedCourses = merged.filter(course => {
        const previous = remoteByKey.get(courseCatalogKey(course));
        if (!previous) return true;
        return JSON.stringify(comparableCatalogValue(previous)) !==
          JSON.stringify(comparableCatalogValue(course));
      });
      courses = merged;
      if (changedCourses.length) {
        writeCatalog(changedCourses).catch(error => console.error("Background catalog sync failed:", error));
      }
    } else {
      courses = remote;
    }
    if (typeof saveSaved === "function") {
      if (!originalSave) originalSave = saveSaved;
      originalSave();
    }
    if (typeof render === "function" && document.getElementById("appView")?.classList.contains("hide") === false) {
      render();
    }
    console.info("Shared course catalog loaded:", remote.length, "courses");
  } catch (error) {
    console.error("Shared course catalog load failed:", error);
    const msg = document.getElementById("authMessage");
    if (msg) {
      msg.textContent = "कोर्स सर्वर से लोड नहीं हो पाए। Firebase Rules/नेटवर्क जाँचें; आपका पुराना डेटा सुरक्षित है।";
      msg.style.color = "#b42318";
    }
  } finally {
    loadingCloud = false;
  }
}
const oldOpenChapterForLazySets = window.openChapter;
if (typeof oldOpenChapterForLazySets === "function") {
  window.openChapter = async function(index) {
    const course = courses[activeCourseIndex];
    const subject = course && course.subjects.find(item => item.name === activeSubjectName);
    const chapter = subject && subject.chapters[index];
    if (!chapter) return oldOpenChapterForLazySets.apply(this, arguments);
    try {
      if (typeof toast === "function") toast("इस अध्याय के Practice Sets लोड हो रहे हैं…");
      await loadChapterPracticeSets(course, subject, chapter);
      return oldOpenChapterForLazySets.apply(this, arguments);
    } catch (error) {
      console.error("Chapter Practice Sets load failed:", error);
      if (typeof toast === "function") toast("Practice Sets लोड नहीं हुए। इंटरनेट/Firebase Rules जाँचें।");
      return oldOpenChapterForLazySets.apply(this, arguments);
    }
  };
}
function queueCatalogWrite() {
  if (!activeUid || role === "Student" || loadingCloud) return;
  const snapshot = clone(courses);
  writeQueue = writeQueue.then(() => writeCatalog(snapshot)).catch(error => {
    console.error("Shared course catalog save failed:", error);
    const msg = document.getElementById("authMessage");
    if (msg) {
      msg.textContent = "Practice Set सर्वर पर सेव नहीं हुआ। इंटरनेट और Firebase Rules जाँचें।";
      msg.style.color = "#b42318";
    }
  });
}
if (typeof window.saveSaved === "function") {
  originalSave = window.saveSaved;
  window.saveSaved = function() {
    originalSave.apply(this, arguments);
    queueCatalogWrite();
  };
}
const oldSetAuthUser = window.setAuthUser;
window.setAuthUser = function(profile, email) {
  oldSetAuthUser(profile, email);
  activeUid = auth.currentUser?.uid || null;
  if (activeUid) loadSharedCatalog(profile);
};
onAuthStateChanged(auth, user => {
  activeUid = user ? user.uid : null;
});
