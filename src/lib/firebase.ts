// Todo lo que habla con Firebase. Pesa bastante, asi que solo se descarga si hay sesion o al abrir Mi cuenta (ver account.ts).
import { initializeApp } from 'firebase/app';
import {
  browserLocalPersistence, browserPopupRedirectResolver, connectAuthEmulator, createUserWithEmailAndPassword, deleteUser, EmailAuthProvider, GoogleAuthProvider,
  indexedDBLocalPersistence, initializeAuth, onAuthStateChanged, reauthenticateWithCredential, reauthenticateWithPopup, sendPasswordResetEmail,
  signInWithEmailAndPassword, signInWithPopup, signOut,
} from 'firebase/auth';
import { connectFirestoreEmulator, deleteDoc, doc, getFirestore, runTransaction } from 'firebase/firestore/lite';
import { FIREBASE } from './firebase-config';
import type { Saved } from './sync';

const app = initializeApp(FIREBASE ?? { apiKey: 'demo', authDomain: 'demo-pokeall.firebaseapp.com', projectId: 'demo-pokeall' });
const auth = initializeAuth(app, { persistence: [indexedDBLocalPersistence, browserLocalPersistence] });
const db = getFirestore(app);
if (import.meta.env.DEV && !FIREBASE) {
  connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true });
  connectFirestoreEmulator(db, '127.0.0.1', 8080);
}

export interface User { uid: string; email: string; google: boolean }
export const onUser = (cb: (user: User | null) => void) => onAuthStateChanged(auth, u =>
  cb(u && { uid: u.uid, email: u.email ?? '', google: u.providerData.some(p => p.providerId === GoogleAuthProvider.PROVIDER_ID) }));

export const google = async (lang: string) => {
  auth.languageCode = lang;
  await signInWithPopup(auth, new GoogleAuthProvider(), browserPopupRedirectResolver);
};
export const enter = (email: string, password: string) => signInWithEmailAndPassword(auth, email, password);
export const create = (email: string, password: string) => createUserWithEmailAndPassword(auth, email, password);
export const leave = () => signOut(auth);
export const forgot = (email: string, lang: string) => {
  auth.languageCode = lang;
  return sendPasswordResetEmail(auth, email);
};

/** Lee lo de la cuenta y guarda lo que devuelva change, sin que otro aparato pueda escribir en medio */
export const update = (uid: string, change: (cloud: Saved) => Saved): Promise<Saved> => runTransaction(db, async tx => {
  const ref = doc(db, 'users', uid);
  const old = (await tx.get(ref)).data()?.data as string | undefined;
  const next = change(old ? JSON.parse(old) as Saved : {});
  const text = JSON.stringify(next);
  if (text !== old) tx.set(ref, { data: text });
  return next;
});

/** Borra la cuenta y sus datos. Firebase pide confirmar antes quien eres: con Google, o con la contraseña */
export async function erase(password: string) {
  const user = auth.currentUser!;
  if (password) await reauthenticateWithCredential(user, EmailAuthProvider.credential(user.email!, password));
  else await reauthenticateWithPopup(user, new GoogleAuthProvider(), browserPopupRedirectResolver);
  await deleteDoc(doc(db, 'users', user.uid));
  await deleteUser(user);
}
