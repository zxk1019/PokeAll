import type { FirebaseOptions } from 'firebase/app';

// Los datos de la app web de Firebase (consola > Configuracion del proyecto > Tus apps). No son secretos: lo que protege
// los datos de cada usuario son las reglas de firestore.rules.
// Con null la web funciona igual, pero sin cuentas, y en desarrollo se usa el simulador de Firebase.
export const FIREBASE: FirebaseOptions | null = {
  apiKey: 'AIzaSyAB99LO5YricFp3yGIL3z_sSlcrYksdhPs',
  authDomain: 'pokeall-9c5f5.firebaseapp.com',
  projectId: 'pokeall-9c5f5',
  appId: '1:758741338611:web:7fc3ce7f4b62af52abea86',
};
