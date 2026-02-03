# Cloud Accounts Setup Guide for GordOS

Your cycle-login system is **already built** to support cloud-based accounts! Just follow these steps:

## Step 1: Create a Supabase Project

1. Go to **https://supabase.com** and sign up (free)
2. Click **"New project"** and enter:
   - **Project name**: `gordos` (or your choice)
   - **Database password**: Generate a strong password (save it!)
   - **Region**: Choose closest to you
3. Wait ~1-2 minutes for the database to spin up

## Step 2: Set Up Database Tables

1. In Supabase dashboard, click **"SQL Editor"** (left sidebar)
2. Click **"New query"**
3. Copy and paste the **entire contents** of [`cycle-login/supabase-setup.sql`](cycle-login/supabase-setup.sql)
4. Click **"Run"** (or Ctrl+Enter)
5. You should see `✓` next to each CREATE/ALTER statement

## Step 3: Get Your Credentials

1. Go to **Settings → API** (left sidebar)
2. Under **Project API keys**, find:
   - **Project URL** (starts with `https://xxx.supabase.co`)
   - **Anon public** key (not the secret one!)
3. Copy both values

## Step 4: Configure Your App

1. Open [`cycle-login/config.js`](cycle-login/config.js)
2. Replace these lines:
   ```javascript
   window.CYCLE_LOGIN_SUPABASE_URL = '';   // ← Paste Project URL here
   window.CYCLE_LOGIN_SUPABASE_ANON_KEY = '';  // ← Paste Anon public key here
   ```

## Step 5: Test It!

1. Open [`cycle-login/index.html`](cycle-login/index.html) in one browser/device
2. Use PIN **9659829** to access dev console
3. Create an account (e.g., "test-user")
4. Note down the **5 cycle codes** (C1, C2, C3, C4, C5)
5. Go back to login and enter your username
6. For the current cycle PIN, enter the matching cycle code
7. On a **different device/browser**, try the same login
8. **Same account works everywhere!** ✨

## How It Works

- **User accounts** are stored in Supabase `cycle_users` table
- **Login codes** are stored with each account
- **Visit tracking** goes to `cycle_visits` table for analytics
- **Cycle counter** syncs globally via `cycle_state`
- All data is **encrypted in transit** (HTTPS)

## Troubleshooting

| Issue | Fix |
|-------|-----|
| "Network error" on login | Check Supabase credentials in config.js are exact |
| "Unknown username" | Account might be in local storage, not cloud. Delete localStorage and recreate |
| Nothing loads | Make sure database tables were created (SQL Editor shows them) |
| CORS error | Normal for local dev - use `http://localhost` (not `file://`) |

## Optional: Local-Only Fallback

If Supabase is down or not configured, the app automatically falls back to **local storage only**. Accounts only sync to cloud when configured.

---

**Ready?** Start at Step 1 above! Takes ~5 minutes. 🚀
