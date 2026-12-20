import 'dotenv/config';
import { initializeApp } from 'firebase/app';
import { getAuth, signInWithEmailAndPassword } from 'firebase/auth';
import { getFirestore } from 'firebase/firestore';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { seedFirestoreDatabase } from '../src/lib/seedContent.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

async function main(): Promise<void> {
  const configPath = path.resolve(__dirname, '../firebase-applet-config.json');
  const appletConfig = JSON.parse(fs.readFileSync(configPath, 'utf-8')) as {
    apiKey: string;
    authDomain: string;
    projectId: string;
    storageBucket: string;
    messagingSenderId: string;
    appId: string;
    firestoreDatabaseId?: string;
  };

  const firebaseConfig = {
    apiKey: process.env.VITE_FIREBASE_API_KEY || appletConfig.apiKey,
    authDomain: process.env.VITE_FIREBASE_AUTH_DOMAIN || appletConfig.authDomain,
    projectId: process.env.VITE_FIREBASE_PROJECT_ID || appletConfig.projectId,
    storageBucket:
      process.env.VITE_FIREBASE_STORAGE_BUCKET || appletConfig.storageBucket,
    messagingSenderId:
      process.env.VITE_FIREBASE_MESSAGING_SENDER_ID ||
      appletConfig.messagingSenderId,
    appId: process.env.VITE_FIREBASE_APP_ID || appletConfig.appId,
  };

  const databaseId =
    process.env.VITE_FIREBASE_FIRESTORE_DATABASE_ID ||
    appletConfig.firestoreDatabaseId;

  const app = initializeApp(firebaseConfig);
  const auth = getAuth(app);
  const db = databaseId ? getFirestore(app, databaseId) : getFirestore(app);

  const adminEmail = process.env.SEED_ADMIN_EMAIL?.trim();
  const adminPassword = process.env.SEED_ADMIN_PASSWORD?.trim();

  if (!adminEmail || !adminPassword) {
    console.error(
      [
        'Seeding from CLI requires an authenticated admin account because Firestore security rules restrict CMS writes to verified admins.',
        'Set SEED_ADMIN_EMAIL and SEED_ADMIN_PASSWORD in your environment (if Email/Password sign-in is enabled in Firebase Auth),',
        'or sign in via Google on /admin in the web app and trigger the built-in seed helper.',
      ].join('\n')
    );
    process.exit(1);
  }

  await signInWithEmailAndPassword(auth, adminEmail, adminPassword);
  const overwrite = process.argv.includes('--overwrite');
  const summary = await seedFirestoreDatabase(db, { overwrite });

  console.log(
    `Firestore seed completed: ${summary.created} written, ${summary.skipped} skipped.`
  );
  process.exit(0);
}

main().catch((err) => {
  console.error('Seed failed:', err);
  process.exit(1);
});
