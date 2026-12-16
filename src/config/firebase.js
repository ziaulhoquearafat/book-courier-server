const admin = require("firebase-admin");

// On Vercel the key comes from environment variables; locally it can come
// from serviceAccountKey.json in the project root (git-ignored).
let serviceAccount;
if (process.env.FIREBASE_PRIVATE_KEY) {
  serviceAccount = {
    type: "service_account",
    project_id: process.env.FIREBASE_PROJECT_ID,
    private_key: process.env.FIREBASE_PRIVATE_KEY.replace(/\\n/g, "\n"),
    client_email: process.env.FIREBASE_CLIENT_EMAIL,
  };
} else {
  serviceAccount = require("../../serviceAccountKey.json");
}

admin.initializeApp({ credential: admin.credential.cert(serviceAccount) });

module.exports = admin;
