import path from "path";
import admin from "firebase-admin";

// On Vercel the key comes from environment variables; locally it can come
// from serviceAccountKey.json in the project root (git-ignored).
let serviceAccount: admin.ServiceAccount;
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

admin.initializeApp({ credential: admin.credential.cert(serviceAccount) });

export default admin;
