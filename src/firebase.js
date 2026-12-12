import { initializeApp } from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js';
import {
  getAuth,
  GoogleAuthProvider,
  onAuthStateChanged,
  signInWithPopup,
  signOut
} from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  getFirestore,
  setDoc,
  writeBatch
} from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js';
import { serializeNoteForCloud } from './noteUtils.js';

const firebaseConfig = {
  apiKey: 'AIzaSyBh3TSb3GLL4ISa1QV6TJOzaO-0XEBQjzQ',
  authDomain: 'ipad-notes-studio.firebaseapp.com',
  projectId: 'ipad-notes-studio',
  storageBucket: 'ipad-notes-studio.firebasestorage.app',
  messagingSenderId: '1064400204755',
  appId: '1:1064400204755:web:7429d89dd90b2d87917526',
  measurementId: 'G-V2XN4B50G2'
};

const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const db = getFirestore(app);
const provider = new GoogleAuthProvider();

export const observeAuth = callback => onAuthStateChanged(auth, callback);
export const signInOwner = () => signInWithPopup(auth, provider);
export const signOutOwner = () => signOut(auth);

export async function loadVault() {
  const [sectionsSnapshot, notesSnapshot] = await Promise.all([
    getDoc(doc(db, 'settings', 'sections')),
    getDocs(collection(db, 'notes'))
  ]);
  const sections = sectionsSnapshot.exists() && Array.isArray(sectionsSnapshot.data().list)
    ? [...new Set(['General', ...sectionsSnapshot.data().list])]
    : ['SQL', 'Java', 'DSA', 'Web Dev', 'General'];
  const notes = [];
  notesSnapshot.forEach(noteSnapshot => {
    const data = noteSnapshot.data();
    if (data?.title) notes.push({ id: noteSnapshot.id, ...data });
  });
  notes.sort((a, b) => (Date.parse(b.updatedAt || '') || 0) - (Date.parse(a.updatedAt || '') || 0));
  return { notes, sections };
}

export function saveNote(note) {
  return setDoc(doc(db, 'notes', note.id), serializeNoteForCloud(note));
}

export function saveSections(sections) {
  return setDoc(doc(db, 'settings', 'sections'), { list: sections });
}

export function removeNote(noteId) {
  return deleteDoc(doc(db, 'notes', noteId));
}

export async function removeSectionAndMoveNotes(sections, affectedNotes) {
  const batch = writeBatch(db);
  batch.set(doc(db, 'settings', 'sections'), { list: sections });
  affectedNotes.forEach(note => batch.set(doc(db, 'notes', note.id), serializeNoteForCloud(note)));
  await batch.commit();
}
