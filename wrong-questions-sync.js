/* Firebase cloud sync for the student's Wrong Questions notebook.
   LocalStorage remains the offline cache; Firestore keeps the same list across devices. */
import { initializeApp, getApps } from "https://www.gstatic.com/firebasejs/13.5.1/firebase-app.js";
import { getAuth, onAuthStateChanged } from "https://www.gstatic.com/firebasejs/13.5.1/firebase-auth.js";
import {
  getFirestore, collection, query, where, getDocs, doc, setDoc, deleteDoc, serverTimestamp
} from "https://www.gstatic.com/firebasejs/13.5.1/firebase-firestore.js";

const config = {
  apiKey: "AIzaSyDKwfEnyhJgX8AWQQG0t0q_x3nFOhz5V_c",
  authDomain: "online-coching.firebaseapp.com",
  projectId: "online-coching",
  storageBucket: "online-coching.firebasestorage.app",
  messagingSenderId: "627576511252",
  appId: "1:627576511252:web:113d1fef4791888dd0c001",
  measurementId: "G-HNVYJ2FKWS"
};
const app = getApps().length ? getApps()[0] : initializeApp(config);
const auth = getAuth(app);
const db = getFirestore(app);
function storageKey() { return "online_coaching_wrong_questions_" + String(window.studentIdentity || "student").toLowerCase(); }
let currentUid = null;
let syncing = false;

function readLocal() {
  try { return JSON.parse(localStorage.getItem(storageKey()) || "[]"); }
  catch (_) { return []; }
}
function idFor(question) {
  let h = 2166136261;
  for (let i = 0; i < question.length; i++) {
    h ^= question.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return currentUid + "_q_" + (h >>> 0).toString(16);
}
async function syncLocalToCloud() {
  if (!currentUid || syncing) return;
  syncing = true;
  try {
    const items = readLocal();
    const ref = collection(db, "wrongQuestions");
    const snap = await getDocs(query(ref, where("userId", "==", currentUid)));
    const keep = new Set(items.map(q => idFor(q.q)));
    const jobs = [];
    snap.forEach(row => {
      if (!keep.has(row.id)) jobs.push(deleteDoc(row.ref));
    });
    for (const q of items) {
      const id = idFor(q.q);
      jobs.push(setDoc(doc(db, "wrongQuestions", id), {
        userId: currentUid, ...q, question: q.q, options: q.o,
        correctIndex: q.a, explanation: q.e, updatedAt: serverTimestamp()
      }));
    }
    await Promise.all(jobs);
  } catch (e) {
    console.warn("Wrong Questions cloud sync failed:", e);
  } finally {
    syncing = false;
  }
}
async function loadCloudToLocal() {
  if (!currentUid) return;
  try {
    const snap = await getDocs(query(collection(db, "wrongQuestions"), where("userId", "==", currentUid)));
    const cloud = snap.docs.map(row => {
      const d = row.data();
      return { ...d, q: d.question || d.q, o: d.options || d.o, a: d.correctIndex ?? d.a, e: d.explanation || d.e };
    }).filter(q => q.q && Array.isArray(q.o));
    const merged = new Map();
    for (const q of cloud) merged.set(q.q, q);
    for (const q of readLocal()) if (!merged.has(q.q)) merged.set(q.q, q);
    localStorage.setItem(storageKey(), JSON.stringify(Array.from(merged.values())));
    await syncLocalToCloud();
    if (typeof window.render === "function" && window.page === "Wrong Questions") window.render();
  } catch (e) {
    console.warn("Wrong Questions cloud load failed:", e);
  }
}
window.addEventListener("oc-wrong-questions-updated", syncLocalToCloud);
onAuthStateChanged(auth, user => {
  currentUid = user ? user.uid : null;
  if (user) window.studentIdentity = String(user.email || window.studentIdentity || "student").toLowerCase();
  if (currentUid) loadCloudToLocal();
});
