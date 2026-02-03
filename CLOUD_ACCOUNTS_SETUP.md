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
- **Live chat** messages and presence sync via `cycle_chat` and `cycle_presence` tables
- All data is **encrypted in transit** (HTTPS)

## Live Chat Feature

A real-time chat window appears in the bottom-right corner of the login page when you're logged in!

### How to Use:
- **Open chat**: Press `]` key (right bracket)
- **Send message**: Type and press Enter, or click Send button
- **Close chat**: Press `]` again or click the ✕ button
- **Drag window**: Click and drag the "Live Chat" header to reposition
- **See who's online**: Active users appear in the left sidebar (updates every 3 seconds)

### Features:
- **Cross-device sync**: Messages appear on all devices instantly
- **User presence**: Shows who's currently on the site (online in last 5 minutes)
- **Message history**: Last 50 messages from the last hour are shown
- **Auto-scroll**: New messages automatically scroll into view
- **Help tooltip**: Hover over the `?` icon in the chat header for keyboard shortcuts

### Database Tables:
- **cycle_chat**: Stores all messages with username, message text, and timestamp
- **cycle_presence**: Tracks user online status (username and last_seen timestamp)

Both tables are created automatically when you run the SQL setup in Step 2.

## Troubleshooting

| Issue | Fix |
|-------|-----|
| "Network error" on login | Check Supabase credentials in config.js are exact |
| "Unknown username" | Account might be in local storage, not cloud. Delete localStorage and recreate |
| Nothing loads | Make sure database tables were created (SQL Editor shows them) |
| CORS error | Normal for local dev - use `http://localhost` (not `file://`) |
| Chat doesn't appear | Press `]` to toggle. Make sure you're logged in first. Check browser console for errors. |
| Messages not syncing | Make sure cycle_chat table exists in Supabase and RLS policies allow read/write |

## Optional: Local-Only Fallback

If Supabase is down or not configured, the app automatically falls back to **local storage only**. Accounts and chat messages only sync to cloud when configured.

---

**Ready?** Start at Step 1 above! Takes ~5 minutes. 🚀
