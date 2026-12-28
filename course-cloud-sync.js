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
let practiceSetDiagnostic = { courses: [], total: 0, attached: 0, unmatched: 0, errors: [] };
function showPracticeSetDiagnostic(profile) {
  if (!profile || !["Admin", "Teacher"].includes(profile.role)) return;
  let panel = document.getElementById("practiceSetDiagnosticPanel");
  if (!panel) {
    panel = document.createElement("section");
    panel.id = "practiceSetDiagnosticPanel";
    panel.style.cssText = "position:fixed;left:10px;right:10px;bottom:12px;z-index:99999;max-height:48vh;overflow:auto;background:#fff;border:2px solid #2866d7;border-radius:12px;padding:12px;box-shadow:0 8px 28px #0003;color:#18243a;font:12px/1.45 system-ui,sans-serif";
    document.body.appendChild(panel);
  }
  const report = {
    status: loadingCloud ? "लोड हो रहा है..." : "जाँच पूरी",
    total: practiceSetDiagnostic.total,
    attached: practiceSetDiagnostic.attached,
    unmatched: practiceSetDiagnostic.unmatched,
    courses: practiceSetDiagnostic.courses,
    errors: practiceSetDiagnostic.errors
  };
  const heading = document.createElement("div");
  heading.style.cssText = "font-weight:800;font-size:14px;margin-bottom:6px";
  heading.textContent = "Practice Set जाँच रिपोर्ट · " + report.status;
  const summary = document.createElement("div");
  summary.style.cssText = "margin-bottom:8px";
  summary.textContent = "कुल मिले: " + report.total + " | सही जुड़े: " + report.attached + " | नहीं जुड़े: " + report.unmatched;
  const pre = document.createElement("pre");
  pre.style.cssText = "white-space:pre-wrap;overflow-wrap:anywhere;margin:0;font:11px/1.4 ui-monospace,monospace";
  pre.textContent = JSON.stringify({courses:report.courses, errors:report.errors}, null, 2);
  const close = document.createElement("button");
  close.type = "button";
  close.textContent = "रिपोर्ट बंद करें";
  close.style.cssText = "margin-top:8px;padding:7px 10px;border:0;border-radius:7px;background:#edf3ff;color:#153a72;font-weight:700";
  close.onclick = () => panel.remove();
  panel.replaceChildren(heading, summary, pre, close);
}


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
  if (isAdmin) practiceSetDiagnostic = { courses: [], total: 0, attached: 0, unmatched: 0, errors: [] };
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
    const diagnosticSets = setSnap.docs.map(d => ({ id: d.id, ...d.data() }));
    practiceSetDiagnostic.total += diagnosticSets.length;
    const subjectCounts = course.subjects.map((subject, index) => {
      const matches = diagnosticSets.filter(set =>
        String(set.subjectName || "").trim().toLowerCase() === String(subject.name || "").trim().toLowerCase() ||
        (!set.subjectName && Number(set.subjectIndex) === index)
      );
      return { subject: subject.name || "(नाम नहीं)", total: matches.length, published: matches.filter(set => set.published === true).length, unpublished: matches.filter(set => set.published !== true).length };
    });
    const namedElsewhere = diagnosticSets.filter(set => !course.subjects.some(subject =>
      String(subject.name || "").trim().toLowerCase() === String(set.subjectName || "").trim().toLowerCase()
    )).map(set => ({ name:set.name || "", subjectName:set.subjectName || "(खाली)", subjectIndex:set.subjectIndex ?? null, chapterName:set.chapterName || "", published:set.published }));
    practiceSetDiagnostic.courses.push({ course: course.name || courseDoc.id, subjects: subjectCounts, returned: diagnosticSets.length, namedElsewhere });
    console.info("[PracticeSet diagnostic] Firestore read", {
      courseId: courseDoc.id,
      courseName: course.name || "",
      isAdmin,
      subjectNames: course.subjects.map(s => s.name || ""),
      totalReturned: diagnosticSets.length,
      sets: diagnosticSets.map(s => ({
        id: s.id, name: s.name || "", subjectName: s.subjectName || "",
        subjectIndex: s.subjectIndex ?? null, chapterName: s.chapterName || "",
        chapterIndex: s.chapterIndex ?? null, published: s.published
      }))
    });
    setSnap.docs
      .map(d => ({ id: d.id, ...d.data() }))
      .sort((a,b) => (a.subjectIndex-b.subjectIndex) || (a.chapterIndex-b.chapterIndex) || (a.setIndex-b.setIndex))
      .forEach(set => {
        // Prefer stable names over array indexes: subject/chapter indexes can
        // change when Admin reorders or adds subjects, while names remain attached
        // to the Practice Set document. This is a read-only reconstruction; it
        // does not rewrite or delete any Firestore documents.
        const wantedSubject = String(set.subjectName || "").trim().toLowerCase();
        const wantedChapter = String(set.chapterName || "").trim();

        // Older Practice Set IDs encode their original subject/chapter/set indexes.
        // Recover them even when current chapter arrays are empty or indexes drift.
        let legacyCoordinates = null;
        if (/^s_[0-9a-f]+$/i.test(String(set.id || "")) && set.name) {
          outer: for (let si = 0; si < course.subjects.length; si++) {
            for (let ci = 0; ci < 200; ci++) {
              for (let pi = 0; pi < 500; pi++) {
                if ("s_" + stableId([si, ci, pi, set.name].join("|")) === set.id) {
                  legacyCoordinates = { subjectIndex: si, chapterIndex: ci };
                  break outer;
                }
              }
            }
          }
        }
        const resolvedSubjectIndex = legacyCoordinates?.subjectIndex ??
          (Number.isInteger(Number(set.subjectIndex)) && set.subjectIndex !== null && set.subjectIndex !== ""
            ? Number(set.subjectIndex) : -1);
        const resolvedChapterIndex = legacyCoordinates?.chapterIndex ??
          (Number.isInteger(Number(set.chapterIndex)) && set.chapterIndex !== null && set.chapterIndex !== ""
            ? Number(set.chapterIndex) : -1);
        const indexedSubject = resolvedSubjectIndex >= 0 ? course.subjects[resolvedSubjectIndex] : null;
        let subject = wantedSubject
          ? (course.subjects.find(item => String(item.name || "").trim().toLowerCase() === wantedSubject) || indexedSubject)
          : indexedSubject;
        const namedChapter = subject && wantedChapter
          ? subject.chapters.find(item => String(item.name || "").trim().toLowerCase() === wantedChapter.toLowerCase())
          : null;
        // Never attach a named set to a different chapter due to a stale index.
        let chapter = namedChapter || (!wantedChapter && subject && resolvedChapterIndex >= 0
          ? subject.chapters[resolvedChapterIndex] : null);

        // Legacy set IDs encode subjectIndex, chapterIndex and setIndex.
        // Recover those coordinates even when the course document is missing
        // the corresponding chapter, then rebuild that chapter from chapterName.
        if (!subject && /^s_[0-9a-f]+$/i.test(String(set.id || "")) && set.name) {
          outer: for (let si = 0; si < course.subjects.length; si++) {
            for (let ci = 0; ci < 200; ci++) {
              for (let pi = 0; pi < 500; pi++) {
                const expectedId = "s_" + stableId([si, ci, pi, set.name].join("|"));
                if (expectedId === set.id) {
                  subject = course.subjects[si];
                  if (!chapter && wantedChapter) {
                    subject.chapters = Array.isArray(subject.chapters) ? subject.chapters : [];
                    chapter = subject.chapters[ci] || subject.chapters.find(item =>
                      String(item.name || "").trim().toLowerCase() === wantedChapter.toLowerCase()
                    );
                    if (!chapter) {
                      chapter = { name: wantedChapter, materials: [], practiceSets: [] };
                      subject.chapters.push(chapter);
                    }
                  }
                  break outer;
                }
              }
            }
          }
        }

        // If explicit subject metadata exists, restore a missing chapter safely.
        if (!subject && wantedSubject) {
          subject = course.subjects.find(item =>
            String(item.name || "").trim().toLowerCase() === wantedSubject
          ) || null;
        }
        if (subject && !chapter && (wantedChapter || legacyCoordinates)) {
          subject.chapters = Array.isArray(subject.chapters) ? subject.chapters : [];
          const recoveredChapterName = wantedChapter || ("अध्याय " + (resolvedChapterIndex + 1));
          chapter = subject.chapters.find(item =>
            String(item.name || "").trim().toLowerCase() === recoveredChapterName.toLowerCase()
          ) || null;
          if (!chapter) {
            chapter = { name: recoveredChapterName, materials: [], practiceSets: [] };
            subject.chapters.push(chapter);
          }
        }

        // Last fallback: match a chapter name that already exists uniquely.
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
        if (!chapter) {
          practiceSetDiagnostic.unmatched += 1;
          console.error("[PracticeSet diagnostic] UNMATCHED", {
            courseId: courseDoc.id, setId: set.id, name: set.name || "",
            subjectName: set.subjectName || "", subjectIndex: set.subjectIndex ?? null,
            chapterName: set.chapterName || "", chapterIndex: set.chapterIndex ?? null,
            published: set.published
          });
          return;
        }
        practiceSetDiagnostic.attached += 1;
        console.info("[PracticeSet diagnostic] ATTACHED", {
          courseId: courseDoc.id, setId: set.id,
          subject: subject.name || "", chapter: chapter.name || "",
          name: set.name || "", published: set.published
        });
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
    if (isAdmin) showPracticeSetDiagnostic(profile);
  } catch (error) {
    practiceSetDiagnostic.errors.push(String(error?.code || error?.message || error));
    if (profile.role === "Admin" || profile.role === "Teacher") showPracticeSetDiagnostic(profile);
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
  if (profile.role !== "Admin" && profile.role !== "Teacher") document.getElementById("practiceSetDiagnosticPanel")?.remove();
  activeUid = auth.currentUser?.uid || null;
  if (activeUid) loadSharedCatalog(profile);
};
onAuthStateChanged(auth, user => {
  activeUid = user ? user.uid : null;
});
