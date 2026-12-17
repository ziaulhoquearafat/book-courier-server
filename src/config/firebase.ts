import path from "path";
import { cert, initializeApp, type ServiceAccount } from "firebase-admin/app";
import { getAuth } from "firebase-admin/auth";

// On Vercel the key comes from environment variables; locally it can come
// from serviceAccountKey.json in the project root (git-ignored).
let serviceAccount: ServiceAccount;
if (process.env.FIREBASE_PRIVATE_KEY) {
  serviceAccount = {
    projectId: process.env.FIREBASE_PROJECT_ID,
    privateKey: process.env.FIREBASE_PRIVATE_KEY.replace(/\\n/g, "\n"),
    clientEmail: process.env.FIREBASE_CLIENT_EMAIL,
  };
} else {
  // Resolved from the project root, so it works from index.ts and from dist/
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  serviceAccount = require(path.join(process.cwd(), "serviceAccountKey.json"));
}

const app = initializeApp({ credential: cert(serviceAccount) });

/** Firebase Authentication, used to verify the client's ID tokens */
export const firebaseAuth = getAuth(app);
