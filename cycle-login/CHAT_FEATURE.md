# Live Chat Feature

A real-time chat system for the cycle-login page that allows users to communicate with others currently on the login page.

## Quick Start

1. **Open chat**: Press `]` (right bracket key)
2. **Send message**: Type and press Enter or click "Send"
3. **Close chat**: Press `]` again or click ✕
4. **Move window**: Click and drag the "Live Chat" header

## Features

### Chat Window
- **Position**: Bottom-right corner of the screen
- **Draggable**: Click the header to move it anywhere on screen
- **Auto-hide**: Hidden by default, only shows when opened with `]` key
- **Hint**: A tooltip shows "Press ] to open live chat" until first use

### Messages
- **Real-time sync**: Messages appear instantly on all devices
- **History**: Shows last 50 messages from the last hour
- **Timestamps**: Each message shows when it was sent
- **Auto-scroll**: New messages automatically scroll into view
- **Safety**: Messages are HTML-escaped to prevent XSS attacks

### Online Users
- **Active tracking**: Shows users online in the last 5 minutes
- **Live list**: Updates every 3 seconds
- **Your presence**: Automatically syncs when you send messages

## Keyboard Shortcuts

| Key | Action |
|-----|--------|
| `]` | Toggle chat open/close |
| `Enter` | Send message (in chat input) |
| `Shift+Enter` | New line in message |

## How It Works

### Backend
- **Database**: Supabase PostgreSQL tables (`cycle_chat`, `cycle_presence`)
- **Polling**: Messages update every 2 seconds, users every 3 seconds
- **Presence**: Last seen timestamp updates every 30 seconds
- **History**: Only shows messages from the last hour

### Frontend
- **Async functions**: `getChatMessagesAsync()`, `sendChatMessageAsync()`, `getChatUsersAsync()`, `updatePresenceAsync()`
- **Event handlers**: Keyboard shortcuts, button clicks, drag functionality
- **Auto-polling**: Background timers keep chat in sync
- **Fallback**: Works without Supabase using local messages only

## Setup

### Database Tables

The SQL setup automatically creates these tables:

```sql
CREATE TABLE cycle_chat (
  id BIGINT PRIMARY KEY GENERATED ALWAYS AS IDENTITY,
  username TEXT NOT NULL,
  message TEXT NOT NULL,
  timestamp BIGINT NOT NULL
);

CREATE TABLE cycle_presence (
  id BIGINT PRIMARY KEY GENERATED ALWAYS AS IDENTITY,
  username TEXT NOT NULL,
  last_seen BIGINT NOT NULL
);
```

Both tables have RLS policies that allow anonymous read/write access.

### Configuration

Chat is enabled by default. To disable it, comment out the chat script section in `index.html`:

```html
<!-- <script>
  // Chat Functionality - disabled
  ...
</script> -->
```

## Architecture

### Files Modified
- **index.html**: Chat UI structure and event listeners
- **cycle-login.js**: Async functions for Supabase operations
- **cycle-login.css**: Styling and animations
- **supabase-setup.sql**: Database tables and RLS policies

### Async Functions

```javascript
// Get list of active users
getChatUsersAsync() → Promise<string[]>

// Update your online status
updatePresenceAsync(username: string) → Promise<void>

// Fetch recent messages
getChatMessagesAsync() → Promise<Array<{username, message, timestamp}>>

// Send a message
sendChatMessageAsync(username: string, message: string) → Promise<boolean>
```

All functions use the existing `supabaseFetch()` helper for HTTP requests and fall back gracefully if Supabase is unavailable.

## Styling

The chat uses Supabase's signature teal color (`#7dd3c0`) to match the login page theme.

- **Dark theme**: Dark background with light text
- **Smooth animations**: Slide-in and fade-in effects
- **Mobile-friendly**: Responsive input layout
- **Accessible**: Clear contrast and readable fonts

## Browser Compatibility

- ✅ Chrome/Chromium 90+
- ✅ Firefox 88+
- ✅ Safari 14+
- ✅ Edge 90+
- ❌ IE 11 (not supported)

## Troubleshooting

| Problem | Solution |
|---------|----------|
| Chat window doesn't appear | Make sure you're logged in first, then press `]` |
| Messages not sending | Check browser console for errors. Verify Supabase config. |
| "Network error" | Check internet connection and Supabase credentials |
| Users list empty | Other users must be logged in and within the last 5 minutes |
| Dragging doesn't work | Try clicking directly on the "Live Chat" header text |

## Performance

- **Memory**: Chat keeps only recent messages in memory
- **Bandwidth**: Polling intervals (2-3 seconds) minimize server requests
- **Storage**: Messages older than 1 hour are excluded from queries
- **Cleanup**: Presence updates older than 5 minutes are not displayed

## Privacy

- **Messages are public**: Everyone on the login page can see chat messages
- **No history storage**: Messages are only kept for 1 hour
- **IP not tracked**: Only username is stored with messages
- **No authentication**: Anyone can use any username in chat

## Future Enhancements

Potential features for future versions:
- Private/direct messages
- Message search and filtering
- User avatars with colors
- Chat rooms/channels
- Message reactions/emojis
- Message editing and deletion
- Persistent message history

---

**Need help?** Check [CLOUD_ACCOUNTS_SETUP.md](CLOUD_ACCOUNTS_SETUP.md) for general setup instructions.
