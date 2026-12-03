# Turning on university sign-in (`@just.edu.bd`, two devices)

CV Studio can be limited to people with a verified `@just.edu.bd` email address, each on at most
two devices. Sign-in uses an emailed link (no passwords). The limits are enforced by Google's
servers through the rules in [`firestore.rules`](../firestore.rules); CVs themselves are never
uploaded: only the email address and the list of devices are stored online.

Until the steps below are done, the app works as before, without accounts.

Everything here is free (Firebase "Spark" plan). It takes about 15 minutes.

## 1. Create a Firebase project

1. Open <https://console.firebase.google.com> and sign in with a Google account the university
   can keep (for example a department account).
2. **Create a project** → name it, e.g. `cv-studio-just` → Google Analytics is not needed → **Create**.

## 2. Turn on email-link sign-in

1. **Build → Authentication → Get started**.
2. **Sign-in method → Email/Password** → turn on **Email/Password** and **Email link
   (passwordless sign-in)** → **Save**.
3. **Settings → Authorized domains → Add domain** → `mhtutul.github.io` → **Add**.

## 3. Create the database and paste the access rules

1. **Build → Firestore Database → Create database** → location `asia-south1 (Mumbai)` (closest
   to Bangladesh) → **production mode** → **Create**.
2. Open the **Rules** tab, replace everything with the contents of `firestore.rules` from this
   repository, and press **Publish**.

## 4. Copy the four settings into GitHub

1. In Firebase: **Project settings** (gear icon) → **General** → **Your apps** → the web icon
   **`</>`** → name it `CV Studio` → **Register app**. Do not set up hosting.
2. Firebase shows a `firebaseConfig` with `apiKey`, `authDomain`, `projectId` and `appId`.
   These are public identifiers, not secrets.
3. In GitHub: **MHTutul/My-CV-Builder → Settings → Secrets and variables → Actions → Variables
   → New repository variable**, and add four variables:

   | Name                   | Value from `firebaseConfig` |
   | ---------------------- | --------------------------- |
   | `FIREBASE_API_KEY`     | `apiKey`                    |
   | `FIREBASE_AUTH_DOMAIN` | `authDomain`                |
   | `FIREBASE_PROJECT_ID`  | `projectId`                 |
   | `FIREBASE_APP_ID`      | `appId`                     |

4. **Actions → Deploy CV Studio to GitHub Pages → Run workflow**. When it finishes, the site asks
   everyone to sign in.

## How it works for users

- Enter the university email → a sign-in link arrives (sender `noreply@<project>.firebaseapp.com`;
  ask users to check spam the first time). Opening it signs them in. If the email was opened on
  another device (for example on the phone), they can paste the link into the app.
- Each account can be registered on two devices (a "device" is one browser on one computer or
  phone). On a third device the app lists the two and lets the user remove one they no longer
  use; this is allowed once every 7 days.
- After signing in, the app works offline. It checks the account again when online and keeps
  working offline for 30 days after the last check.
- **Settings & data → Your account** shows the email, the devices and **Sign out**.

## Good to know

- The app's code is public on GitHub Pages, so a determined programmer could run a copy without
  the sign-in. The sign-in stops ordinary sharing of accounts and access by people outside the
  university; it is not protection for secret data (and CV Studio stores none online).
- To allow another domain as well, change the pattern in `firestore.rules` (and the
  `VITE_ALLOWED_EMAIL_DOMAIN` build variable), then publish the rules again.
- To turn sign-in off, delete the four GitHub variables and run the deploy workflow again.
