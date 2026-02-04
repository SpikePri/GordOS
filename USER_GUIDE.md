# User Guide - New Chat & Admin Features

## 🎮 For Regular Users

### Joining the Chat
1. Press **]** to open the chat window
2. **Chat hint** now says: "Press ] to join the conversation" (updated professional messaging)
3. Enter your **username** (minimum 3 characters)
4. Username must be **unique** - if taken, you'll get an error
5. Click **Enter** to start chatting

### Chat Features
- **Messages** display with username, timestamp, and content
- **Active users** shown at top as badge pills
- **Send button** and **image button** properly aligned with input field
- **No overlapping** - all elements fit perfectly
- Professional appearance with subtle styling

### Linked Username & Device
- Your username is **linked to your device ID**
- Enables admins to track usage per device
- Part of the license management system

## 👨‍💼 For Administrators (Dev Panel)

### Access Dev Panel
1. Go to login page
2. Enter username: any username
3. Enter PIN: **9659829** (the DEV_PIN)
4. You'll be redirected to dev.html

### Chat Management Tools (NEW)

#### Clear All Chat Messages
- Go to **Chat Management** section
- Click **"Clear all chat messages"**
- Confirm the action
- All chat history is deleted (use export first if you need backup)

#### Export Chat History
- Go to **Chat Management** section
- Click **"Export chat history (JSON)"**
- Downloads `cycle-login-chats-YYYY-MM-DD.json`
- Can be archived for compliance/records

### User Management Enhancements (NEW)

#### Ban User from Chat
- Find user in **Accounts** list
- Click **"Ban from chat"** button
- Enter reason for the ban
- User will be prevented from chatting but can still use the app
- Status shows: 🚫 **Chat Banned** · [reason]

#### Lift Chat Ban
- Find banned user in list
- Status shows with "Lift chat ban" button
- Click to immediately restore chat access
- Ban history is not tracked (fresh start)

### Visit Analytics (COMPLETELY REDESIGNED)

#### 30-Day Visit Chart (NEW)
- Visual **bar chart** showing visits per day
- Automatically **scales** to maximum visits
- **Peak activity** highlighted with date and count
- **Color coding**: darker blue = more visits, lighter = fewer
- **Hover tooltips** show exact date and visit count
- Shows **last 30 days** of data

#### How to Read the Chart
```
Height of bar = relative visit count for that day
Peak label   = highest activity day (date + count)
Color        = inactive (gray) to active (teal)
Scrollable   = if many days of data
```

#### Detailed Visit Table
- Below the chart for granular analysis
- Shows: User, Type, Referrer, Cycle, Time, Duration
- **Search/filter** functionality preserved
- Click user to see individual visit stats

### License & Account Management (EXISTING)

#### Create Account
- **Username** (3+ characters, unique)
- Generates **5 cycle codes** (write them down!)
- Must remember codes for login

#### Add/Remove License
- Set number of days
- Add/extend license periods
- Remove individual licenses
- Bulk add 30 days to all active licenses

#### Suspend Account
- Prevents login completely
- Different from chat ban
- Shows reason in user list
- Can be unsuspended

#### Delete Account
- Permanent removal
- User cannot log in again
- All data associated with account

## 🔐 Security Features (NEW)

### Username Validation
- **Minimum 3 characters**: `username.length >= 3`
- **Uniqueness**: No duplicate usernames allowed
- **Error messages**: Clear feedback if validation fails

### Device ID (HWID)
- Unique per device
- Persisted in browser's localStorage
- Linked to user account
- Enables license binding per device
- Used for future features (single-device enforcement)

### Chat Moderation
- **Separate from account suspension**
- Users can still log in but cannot chat
- Useful for temporary misbehavior
- No message deletion (export first if needed)

## 📊 Dev Dashboard Features

### Statistics Cards
- **Total visits**: All page visits tracked
- **Users with visits**: Unique users counted
- **Current cycle**: 1-5 cycle number

### Tools Section
- **Search visits**: Find by user, type, referrer
- **Export visits**: JSON download for records
- **Reset cycle**: Start counter from 1
- **Bulk license**: Add days to all active licenses

### Account Modal (Stats & Codes)
- **Cycle codes**: Share codes if user forgot
- **14-day chart**: Recent visit trends
- **Total time**: Sum of session durations
- **Recent visits**: Last 20 visits table

## 🎯 Common Workflows

### Managing Chat Rules Violation
1. User misbehaves in chat
2. Open dev panel
3. Find user in Accounts
4. Click **"Ban from chat"**
5. Enter reason (e.g., "spam", "inappropriate language")
6. Click confirm
7. User cannot chat but app access intact
8. Later: Lift ban when ready

### Archiving Chat Records
1. Go to Chat Management
2. Click **"Export chat history"**
3. Save file with date
4. Delete all chats to start fresh
5. Downloaded file is your backup

### Analyzing Peak Usage Times
1. Look at 30-day chart
2. Note which day has tallest bar
3. See peak label for exact count
4. Use detailed table to see who visited
5. Plan server capacity based on trends

### Adding License to User
1. Find user in Accounts
2. Set number of days (e.g., 30)
3. Click **"Add / extend days"**
4. License updated immediately
5. Shows "License: X days Y hours remaining"

## 💡 Tips & Tricks

- **Keyboard shortcut**: Press **]** anywhere to toggle chat
- **Settings in chat**: Click "Settings" button to change username
- **Peak indicator**: Watch the chart peak to find your busiest day
- **Export regularly**: Keep JSON backups of visits and chats
- **Bulk actions**: Use "Add 30 days" to efficiently license multiple users
- **Filter visits**: Search box works instantly - use to find specific user activity

---

**Questions?** Check the dev panel for real-time stats and user information. All features have confirmation dialogs to prevent accidents.
