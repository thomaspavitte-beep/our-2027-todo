# Our 2027 — Shared Action List & Brain Dump

A calm, warm, tactile 2027 to-do and brain-dump web app built for two. Designed to feel as quick and effortless as Apple Reminders—with automatic smart categorization, flexible ownership (`Me`, `Jasmine`, `Both`, or `Up for grabs`), deadlines, mini checklists, real-time Firebase sync, and free phone push notifications via `ntfy.sh`.

## Highlights

- **Smart Auto-Categorization (with learning):** Just type `"Fix squeaky laundry door"` or `"Book dentist"` and watch it auto-sort into **House & DIY** or **Health & Wellbeing**. If you ever move a task to a different category, the app learns those keywords for next time.
- **Natural-Language Quick Capture:** Press `N` (or tap the top bar) and type naturally, with optional shortcuts like `@jasmine`, `@both`, `tomorrow`, `weekend`, `next week`, or `#house`.
- **Two-Speed Workflow:** Dump rough ideas into **Brain Dump** with zero pressure, and track dated commitments in **Deadlines**.
- **Works Immediately + Live Firebase Sync:** Works locally out of the box, and connects to Firebase Firestore + Google Sign-In for instant real-time sync between your devices.
- **Free Phone Notifications (`ntfy.sh`):** Receive phone pings whenever either of you adds a task, assigns one, or taps **Send gentle nudge**—with zero backend server required.
- **Installable PWA:** Tap *Share → Add to Home Screen* on iOS Safari or *Install App* on Android Chrome.

---

## Local Development

```bash
npm install
npm run dev
```

---

## Deploying to GitHub Pages

1. Create a GitHub repository and push this folder to the `main` branch.
2. In your GitHub repo, go to **Settings → Pages → Build and deployment** and set **Source** to **GitHub Actions**.
3. Every push to `main` automatically builds and publishes the app via `.github/workflows/deploy.yml`.

---

## Setting Up Real-Time Sync with Firebase (Free Spark Plan)

1. Go to [Firebase Console](https://console.firebase.google.com/) and click **Create a project**.
2. Enable **Authentication → Sign-in method → Google**.
   - Under **Authentication → Settings → Authorized domains**, add your GitHub Pages domain (e.g. `yourusername.github.io`).
3. Enable **Firestore Database → Create database** (Production mode).
4. Open **Firestore Database → Rules**, paste the rules from `firestore.rules`, and replace the two email addresses with your Google email and Jasmine's Google email.
5. In **Project Settings → Your apps**, register a Web App (`</>`) and copy the `firebaseConfig` snippet.
6. Either:
   - **Quickest:** Open **Settings → Firebase Sync** inside the app, paste the `firebaseConfig` snippet, click **Auto-fill → Save & Connect**, and sign in with Google; **or**
   - **Baked into GitHub Pages:** Add your `VITE_FIREBASE_*` values as GitHub Repository Variables (**Settings → Secrets and variables → Actions → Variables**). Both you and Jasmine will then just open your GitHub Pages URL and tap **Sign in with Google**.

---

## Setting Up Free Phone Pings (`ntfy.sh`)

1. Install the free **ntfy** app on iPhone (App Store) or Android (Google Play) on both phones.
2. In this app, open **Settings → Phone Pings**, click **Generate** to create a private topic name (e.g. `our2027-cedar-8419`), and toggle **Enable phone notifications**.
3. In the **ntfy** app on both phones, tap `+` and subscribe to that exact topic name.
4. Tap **Send Test Ping** in Settings—both phones should buzz within a second!

---

## Setting Up the Automatic Sunday Evening Weekly Email (100% Free)

The workflow in `.github/workflows/weekly-recap.yml` emails both Thomas (`thomaspavitte@gmail.com`) and Jasmine (`jasphoebe@gmail.com`) every Sunday at **7:00 PM Melbourne time** (AEDT; 6:00 PM AEST) with what was completed, what's overdue/due next week, and newly added ideas.

To activate it, add these secrets in your GitHub repo under **Settings → Secrets and variables → Actions → Repository secrets**:

1. **`FIREBASE_SERVICE_ACCOUNT`**:
   - Open [Firebase Console → Project Settings → Service Accounts](https://console.firebase.google.com/project/our-2027-todo/settings/serviceaccounts/adminsdk).
   - Click **Generate new private key** and paste the downloaded JSON file contents into this GitHub Secret.
2. **`GMAIL_APP_PASSWORD`**:
   - Open [Google Account → Security → App Passwords](https://myaccount.google.com/apppasswords) (requires 2-Step Verification enabled on your Google account).
   - Create an app password named `Our 2027 Recap` and paste the 16-character password into this GitHub Secret.
3. *(Optional)* **`GMAIL_USER`** (defaults to `thomaspavitte@gmail.com`) and **`RECIPIENT_EMAILS`** (defaults to `thomaspavitte@gmail.com,jasphoebe@gmail.com`).

Once added, you can send a test email immediately from **GitHub → Actions → Weekly Sunday Recap Email → Run workflow**!
