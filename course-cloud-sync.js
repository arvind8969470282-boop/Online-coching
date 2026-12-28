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

  // Fetch each course's Practice Sets concurrently instead of waiting
  // for one course at a time. This reduces login-time blocking on mobile.
  return await Promise.all(courseSnap.docs.map(async courseDoc => {
    const course = courseDoc.data();
    if (!Array.isArray(course.subjects)) course.subjects = [];
    course.subjects.forEach(subject => {
      if (!Array.isArray(subject.chapters)) subject.chapters = [];
      subject.chapters.forEach(chapter => { chapter.practiceSets = []; });
    });

    const setRef = collection(db, "courses", courseDoc.id, "practiceSets");
    const setSnap = isAdmin
      ? await getDocs(setRef)
      : await getDocs(query(setRef, where("published", "==", true)));

    setSnap.docs
      .map(d => ({ id: d.id, ...d.data() }))
      .sort((a,b) => (a.subjectIndex-b.subjectIndex) || (a.chapterIndex-b.chapterIndex) || (a.setIndex-b.setIndex))
      .forEach(set => {
        const wantedSubject = String(set.subjectName || "").trim().toLowerCase();
        const wantedChapter = String(set.chapterName || "").trim();
        const resolvedSubjectIndex =
          Number.isInteger(Number(set.subjectIndex)) && set.subjectIndex !== null && set.subjectIndex !== ""
            ? Number(set.subjectIndex) : -1;
        const resolvedChapterIndex =
          Number.isInteger(Number(set.chapterIndex)) && set.chapterIndex !== null && set.chapterIndex !== ""
            ? Number(set.chapterIndex) : -1;
        const indexedSubject = resolvedSubjectIndex >= 0 ? course.subjects[resolvedSubjectIndex] : null;
        let subject = wantedSubject
          ? (course.subjects.find(item => String(item.name || "").trim().toLowerCase() === wantedSubject) || indexedSubject)
          : indexedSubject;
        const namedChapter = subject && wantedChapter
          ? subject.chapters.find(item => String(item.name || "").trim().toLowerCase() === wantedChapter.toLowerCase())
          : null;
        let chapter = namedChapter || (!wantedChapter && subject && resolvedChapterIndex >= 0
          ? subject.chapters[resolvedChapterIndex] : null);

        if (!subject && wantedSubject) {
          subject = course.subjects.find(item =>
            String(item.name || "").trim().toLowerCase() === wantedSubject
          ) || null;
        }
        if (subject && !chapter && wantedChapter) {
          subject.chapters = Array.isArray(subject.chapters) ? subject.chapters : [];
          chapter = subject.chapters.find(item =>
            String(item.name || "").trim().toLowerCase() === wantedChapter.toLowerCase()
          ) || null;
          if (!chapter) {
            chapter = { name: wantedChapter, materials: [], practiceSets: [] };
            subject.chapters.push(chapter);
          }
        }
        if (!chapter && wantedChapter) {
          const matches = [];
          course.subjects.forEach(candidateSubject => {
            (candidateSubject.chapters || []).forEach(candidateChapter => {
              if (String(candidateChapter.name || "").trim().toLowerCase() === wantedChapter.toLowerCase()) {
                matches.push({ subject: candidateSubject, chapter: candidateChapter });
              }
            });
          });
          if (matches.length === 1) {
            subject = matches[0].subject;
            chapter = matches[0].chapter;
          }
        }
        if (!chapter) return;
        chapter.practiceSets.push({
          name: set.name || "Practice Set",
          questions: Array.isArray(set.questions) ? set.questions : [],
          published: set.published !== false
        });
      });
    return course;
  }));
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
      if (changedCourses.length) await writeCatalog(changedCourses);
      courses = merged;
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
