/**
 * Cross-device accounts: choose ONE option below so logins work on any device.
 *
 * OPTION A – Supabase (external database - RECOMMENDED):
 * Accounts are stored encrypted in cloud, syncs across all devices.
 */
window.CYCLE_LOGIN_SUPABASE_URL = 'https://sxojxdmdaemvaziivpfo.supabase.co';
window.CYCLE_LOGIN_SUPABASE_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InN4b2p4ZG1kYWVtdmF6aWl2cGZvIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzAxMzk3ODAsImV4cCI6MjA4NTcxNTc4MH0.cBgkHBQD67kCSxbLVi0p4V6QovhbhXxU4LOpY70MrBA';

/**
 * OPTION B – Netlify Functions + Blobs (deploy to Netlify):
 * Accounts are automatically stored in the cloud via Netlify Blobs.
 * Works out of the box when deployed to Netlify.
 */
window.CYCLE_LOGIN_USE_NETLIFY = false;  // Set to true if deployed on Netlify

/**
 * OPTION C – Your own Node server (run cycle-login/server):
 * 1. cd cycle-login/server && npm install && npm start
 * 2. Set CYCLE_LOGIN_API_URL to your server (e.g. http://localhost:3847 or https://your-app.railway.app)
 */
window.CYCLE_LOGIN_API_URL = '';  // e.g. 'http://localhost:3847'

/** Priority: Supabase > Custom API > Netlify Functions > Local storage */
