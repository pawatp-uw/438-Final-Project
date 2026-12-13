// Firebase errors look like "Firebase: Error (auth/invalid-credential)." which is hard
// to read. This turns the error's code into a plain sentence for the login and signup pages.
// The codes come from the Firebase Auth docs.
const MESSAGES = {
  "auth/invalid-credential": "That email and password don't match. Try again.",
  "auth/invalid-email": "That doesn't look like an email address.",
  "auth/user-disabled": "This account has been turned off.",
  "auth/email-already-in-use": "There's already an account with that email. Try logging in.",
  "auth/weak-password": "Pick a password with at least 6 characters.",
  "auth/too-many-requests": "Too many tries. Wait a minute, then try again.",
  "auth/network-request-failed": "Can't reach the server. Check your internet connection.",
};

export function friendlyAuthError(error) {
  return MESSAGES[error.code] || "Something went wrong. Please try again.";
}
