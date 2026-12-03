// Your Firebase keys are NOT written in this file.
// They live in .env.local, which .gitignore keeps out of Git and GitHub.
// Vite reads .env.local when the dev server starts and makes each value
// available here as import.meta.env.<NAME>. Only names starting with VITE_ are available.

export const keysMissing =
  !import.meta.env.VITE_FIREBASE_API_KEY ||
  import.meta.env.VITE_FIREBASE_API_KEY === "PASTE_YOURS_HERE";

if (keysMissing) {
  console.error(
    "Firebase keys not found. Copy .env.example to .env.local, fill in your keys, " +
      "then restart the dev server."
  );
}

export const firebaseConfig = {
  // The placeholder lets the pages load before keys are added.
  // Sign up and log in will fail until the real keys are in .env.local.
  apiKey: keysMissing ? "missing-api-key" : import.meta.env.VITE_FIREBASE_API_KEY,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID,
  appId: import.meta.env.VITE_FIREBASE_APP_ID,
};
