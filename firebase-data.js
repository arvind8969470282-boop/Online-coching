import { getApps, initializeApp } from "https://www.gstatic.com/firebasejs/13.5.1/firebase-app.js";
import { getAuth } from "https://www.gstatic.com/firebasejs/13.5.1/firebase-auth.js";
import {
  getFirestore, collection, doc, addDoc, setDoc, getDoc, getDocs,
  query, where, orderBy, serverTimestamp, updateDoc
} from "https://www.gstatic.com/firebasejs/13.5.1/firebase-firestore.js";
import { getStorage, ref, uploadBytes, getDownloadURL } from "https://www.gstatic.com/firebasejs/13.5.1/firebase-storage.js";

const firebaseConfig = {
  apiKey: "AIzaSyDKwfEnyhJgX8AWQQG0t0q_x3nFOhz5V_c",
  authDomain: "online-coching.firebaseapp.com",
  projectId: "online-coching",
  storageBucket: "online-coching.firebasestorage.app",
  messagingSenderId: "627576511252",
  appId: "1:627576511252:web:113d1fef4791888dd0c001",
  measurementId: "G-HNVYJ2FKWS"
};
const app = getApps().length ? getApps()[0] : initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const db = getFirestore(app);
export const storage = getStorage(app);

function requireUser() {
  if (!auth.currentUser) throw new Error("पहले Login करें।");
  return auth.currentUser;
}
function safeFileName(name) {
  return String(name).replace(/[^a-zA-Z0-9._-]/g, "_").slice(0, 100);
}

export async function listCourses(className = "") {
  requireUser();
  const base = collection(db, "courses");
  const q = className
    ? query(base, where("className", "==", className), where("published", "==", true))
    : query(base, where("published", "==", true));
  const snap = await getDocs(q);
  return snap.docs.map(d => ({ id: d.id, ...d.data() }));
}

export async function createCourse(data) {
  const user = requireUser();
  return addDoc(collection(db, "courses"), {
    title: String(data.title || "").trim(),
    className: String(data.className || "").trim(),
    subject: String(data.subject || "").trim(),
    plan: data.plan === "Paid" ? "Paid" : "Free",
    price: data.plan === "Paid" ? 99 : 0,
    description: String(data.description || "").trim(),
    published: Boolean(data.published),
    createdBy: user.uid,
    createdAt: serverTimestamp()
  });
}

export async function listMaterials(className = "") {
  requireUser();
  const base = collection(db, "materials");
  const q = className
    ? query(base, where("className", "==", className), where("published", "==", true))
    : query(base, where("published", "==", true));
  const snap = await getDocs(q);
  return snap.docs.map(d => ({ id: d.id, ...d.data() }));
}

export async function uploadStudyMaterial({ file, title, className, subject, chapter = "", published = false }) {
  const user = requireUser();
  if (!file || file.type !== "application/pdf") throw new Error("कृपया PDF file चुनें।");
  if (file.size > 20 * 1024 * 1024) throw new Error("PDF अधिकतम 20 MB की हो सकती है।");
  const path = `materials/${user.uid}/${Date.now()}_${safeFileName(file.name)}`;
  const fileRef = ref(storage, path);
  await uploadBytes(fileRef, file, { contentType: "application/pdf" });
  const downloadURL = await getDownloadURL(fileRef);
  const record = await addDoc(collection(db, "materials"), {
    title: String(title || file.name).trim(),
    className, subject, chapter, fileName: file.name, storagePath: path,
    downloadURL, published: Boolean(published), uploadedBy: user.uid,
    createdAt: serverTimestamp()
  });
  return { id: record.id, downloadURL };
}

export async function createPracticeTest({ title, className, subject, questions, answerKey, published = false }) {
  const user = requireUser();
  if (!Array.isArray(questions) || !questions.length || questions.length !== answerKey.length) {
    throw new Error("प्रश्न और उत्तर-कुंजी की संख्या समान होनी चाहिए।");
  }
  const test = await addDoc(collection(db, "tests"), {
    title, className, subject, questions, published: Boolean(published),
    questionCount: questions.length, createdBy: user.uid, createdAt: serverTimestamp()
  });
  const batchWrites = answerKey.map((answer, index) =>
    setDoc(doc(db, "tests", test.id, "answerKey", String(index + 1)), {
      correctOption: Number(answer), explanation: ""
    })
  );
  await Promise.all(batchWrites);
  return test.id;
}

export async function submitTest({ testId, answers, score, total }) {
  const user = requireUser();
  const result = await addDoc(collection(db, "results"), {
    userId: user.uid, testId, answers, score, total,
    percentage: total ? Math.round(score / total * 100) : 0,
    submittedAt: serverTimestamp()
  });
  return result.id;
}

export async function saveWrongQuestion({ testId, questionId, question, options, selectedOption, correctOption, explanation = "" }) {
  const user = requireUser();
  const recordId = `${user.uid}_${testId}_${questionId}`;
  await setDoc(doc(db, "wrongQuestions", recordId), {
    userId: user.uid, testId, questionId, question, options,
    selectedOption, correctOption, explanation, status: "pending",
    updatedAt: serverTimestamp()
  }, { merge: true });
}

export async function markWrongQuestionCorrect(recordId) {
  const user = requireUser();
  const record = await getDoc(doc(db, "wrongQuestions", recordId));
  if (!record.exists() || record.data().userId !== user.uid) throw new Error("Revision record नहीं मिला।");
  await updateDoc(doc(db, "wrongQuestions", recordId), {
    status: "mastered", masteredAt: serverTimestamp()
  });
}

export async function listMyWrongQuestions() {
  const user = requireUser();
  const q = query(collection(db, "wrongQuestions"), where("userId", "==", user.uid));
  const snap = await getDocs(q);
  return snap.docs.map(d => ({ id: d.id, ...d.data() }));
}

export async function listMyResults() {
  const user = requireUser();
  const q = query(collection(db, "results"), where("userId", "==", user.uid));
  const snap = await getDocs(q);
  return snap.docs.map(d => ({ id: d.id, ...d.data() }));
}
