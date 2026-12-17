# IOGENIUS — Deployment Guide (Website + Android APK)

Because IOGENIUS uses **Google Gemini AI** and **MongoDB Atlas**, it needs a live Python FastAPI backend server so that:
1. Your `GEMINI_API_KEY` and `MONGO_URI` stay **secure on the server** (never exposed inside the website JS or Android APK).
2. Both the **Website** and the **Android APK** share the exact same MongoDB Atlas user accounts & saved project vault.

---

## Option 1: Easiest Cloud Deployment (1-Click Full-Stack on Render)

The included `Dockerfile` and `render.yaml` bundle **both** the built React Website and the FastAPI Backend into a single HTTPS service (zero CORS issues, works immediately with the APK too!).

1. Push this repository to GitHub.
2. Go to [Render](https://render.com) → **New +** → **Blueprint** (or **Web Service** using Docker).
3. Set your environment variables in Render:
   - `GEMINI_API_KEY` = your Google Gemini API key
   - `MONGO_URI` = your MongoDB Atlas connection string (`mongodb+srv://...`)
4. Once deployed, you get a live HTTPS URL like `https://iogenius-fullstack.onrender.com`:
   - Open it in any browser → **your full Website is live!**
   - Open the **IOGENIUS Android APK** on your phone → tap the **Server Status pill** at the top → paste `https://iogenius-fullstack.onrender.com` → tap **Save & Test**!

> **Important MongoDB Atlas Step:**
> In MongoDB Atlas → **Network Access**, make sure `0.0.0.0/0` (Allow Access from Anywhere) is whitelisted so cloud hosting providers (Render/Railway/Fly.io) can connect to your cluster.

---

## Option 2: Split Website Deployment (Vercel Frontend + Render Backend)

1. Deploy `backend/` to Render/Railway/Fly.io using Docker or Python (`uvicorn main:app --host 0.0.0.0 --port $PORT`).
2. Deploy the root repo to **Vercel** (`vercel.json` is already configured for React Router SPA routes).
3. In Vercel Project Settings → **Environment Variables**, add:
   - `VITE_API_BASE_URL` = `https://your-backend-url.onrender.com`

---

## Building the Android APK

The project is pre-configured with **Capacitor** (`capacitor.config.json` & `android/`):

### Build Debug APK (for direct phone installation)
```powershell
npm run android:apk
```
The generated APK is saved at:
`android/app/build/outputs/apk/debug/app-debug.apk`

### Bake a Production Cloud URL directly into the APK
Set `VITE_API_BASE_URL` before running the APK build so users never have to type the server URL manually:
```powershell
$env:VITE_API_BASE_URL="https://your-deployed-server.onrender.com"
npm run android:apk
```
*(Even without rebuilding, any installed APK lets you change/test the server URL anytime via the in-app **Server Status** settings modal.)*

---

## Local Testing (PC + Phone on Same Wi-Fi)

1. Start the backend on all interfaces (`0.0.0.0`):
   ```powershell
   python -m uvicorn main:app --host 0.0.0.0 --port 8000 --app-dir backend
   ```
2. Start the frontend:
   ```powershell
   npm run dev -- --host 0.0.0.0 --port 5173
   ```
3. On your phone browser or Android APK (on the same Wi-Fi), use your PC's LAN IP (e.g. `http://192.168.1.x:8000` in APK Server Settings, or open `http://192.168.1.x:5173` in Chrome on your phone).
