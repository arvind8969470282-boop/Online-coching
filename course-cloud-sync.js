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
  const loaded = [];
  for (const courseDoc of courseSnap.docs) {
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
        let subject = Number.isInteger(Number(set.subjectIndex)) && set.subjectIndex !== null && set.subjectIndex !== ""
          ? course.subjects[Number(set.subjectIndex)] : null;
        let chapter = subject && subject.chapters[Number(set.chapterIndex)];

        // Older documents can be missing subjectIndex/subjectName. The stable
        // document ID still encodes subjectIndex, chapterIndex and setIndex.
        if (!chapter && /^s_[0-9a-f]+$/i.test(String(set.id || ""))) {
          outer: for (let si = 0; si < course.subjects.length; si++) {
            const candidateSubject = course.subjects[si];
            for (let ci = 0; ci < (candidateSubject.chapters || []).length; ci++) {
              for (let pi = 0; pi < 500; pi++) {
                const expectedId = "s_" + stableId([si, ci, pi, set.name || ""].join("|"));
                if (expectedId === set.id) {
                  subject = candidateSubject;
                  chapter = candidateSubject.chapters[ci];
                  break outer;
                }
              }
            }
          }
        }

        // Final backward-compatible fallback for records created by other sync versions.
        if (!chapter) {
          const wantedSubject = String(set.subjectName || "").trim().toLowerCase();
          const wantedChapter = String(set.chapterName || "").trim().toLowerCase();
          const matches = [];
          course.subjects.forEach((candidateSubject, subjectIndex) => {
            (candidateSubject.chapters || []).forEach((candidateChapter, chapterIndex) => {
              const subjectMatches = !wantedSubject ||
                String(candidateSubject.name || "").trim().toLowerCase() === wantedSubject;
              const chapterMatches = wantedChapter &&
                String(candidateChapter.name || "").trim().toLowerCase() === wantedChapter;
              if (subjectMatches && chapterMatches) {
                matches.push({ subject: candidateSubject, chapter: candidateChapter, subjectIndex, chapterIndex });
              }
            });
          });
          if (matches.length === 1) {
            subject = matches[0].subject;
            chapter = matches[0].chapter;
          } else if (!wantedSubject && !wantedChapter && course.subjects.length === 1) {
            subject = course.subjects[0];
            chapter = subject.chapters[Number(set.chapterIndex)];
          }
        }
        if (!chapter) {
          console.warn("Practice Set chapter could not be matched:", set.name, set.chapterName, set.subjectName);
          return;
        }
        chapter.practiceSets.push({
          name: set.name || "Practice Set",
          questions: Array.isArray(set.questions) ? set.questions : [],
          published: set.published !== false
        });
      });
    loaded.push(course);
  }
  return loaded;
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
async function loadSharedCatalog(profile) {
  if (!activeUid || loadingCloud) return;
  loadingCloud = true;
  try {
    const isAdmin = profile.role === "Admin" || profile.role === "Teacher";
    const remote = await readCatalog(isAdmin);
    if (isAdmin) {
      // Merge the Admin browser's saved catalog with Firestore on every Admin login.
      // This also syncs newly added Series when Firestore already contains older courses.
      const merged = mergeCatalog(remote, Array.isArray(courses) ? courses : []);
      await writeCatalog(merged);
      courses = await readCatalog(true);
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
