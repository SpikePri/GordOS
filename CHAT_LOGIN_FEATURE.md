# Chat Login Feature

## Overview
The chat system now has a separate login mechanism independent of the main application login. Users can log in to the chat using their credentials and a cycle number.

## Features

### 1. **Cycle-Based Chat Login**
- Users can log in with their username and PIN
- Select a specific cycle (1-5) or choose "Random Cycle" for automatic selection
- The selected cycle is displayed in the chat session info
- Login validation uses the same credential system as the main login

### 2. **Guest Chat Mode**
- Users can access chat as temporary guests without authentication
- Guest users are identified with auto-generated usernames (e.g., `guest_xyz123`)
- Each guest gets a unique room ID for session tracking
- Guest chat is fully functional but marked as temporary

### 3. **Chat Session Display**
- After successful login, the chat shows:
  - Username of logged-in user
  - Cycle number (for authenticated users) or room ID (for guests)
- Session info is displayed in a styled header section above messages

### 4. **Integration with Main Login**
- The main application login (`initChatWithLicense()`) triggers the chat login screen
- Can be used independently - press `]` to open chat without main login
- Chat sessions are stored in localStorage for recovery

## How It Works

### Authenticated Login Flow
1. Press `]` to open chat window
2. Chat login screen appears with form
3. Enter username and select cycle (or "Random")
4. Enter PIN matching the selected cycle
5. System validates against stored user credentials
6. On success: chat unlocks and shows session info
7. User can now send and receive messages

### Guest Login Flow
1. Press `]` to open chat window
2. Click "Continue as Guest" button
3. Automatically creates guest session with unique ID
4. Guest can immediately chat without authentication
5. Session includes auto-generated username and room ID

## Storage

Chat sessions are saved in localStorage with:
- `username`: The user's display name
- `cycle`: The cycle number used (null for guests)
- `isGuest`: Boolean flag for guest status
- `roomId`: Unique room identifier (for guests)
- `timestamp`: Session creation time
- `id`: Unique session ID

Old sessions (older than 1 hour) are automatically cleaned up.

## CSS Classes

New styles added for:
- `.chat-login-screen`: Full-screen login overlay
- `.chat-login-content`: Centered login form container
- `.chat-login-form`: Form styling with fields
- `.chat-login-btn`: Primary login button
- `.chat-guest-btn`: Secondary guest login button
- `.chat-session-info`: Header showing user/cycle info
- `.chat-login-message`: Status messages (error/success)

## Functions

### JavaScript Functions Added
- `saveChatSession()`: Store chat session to localStorage
- `getChatSessions()`: Retrieve all chat sessions
- `getActiveChatSession()`: Get most recent session
- `clearOldChatSessions()`: Remove sessions older than 1 hour

### Chat Module Functions
- `showChatLogin()`: Display login screen
- `unlockChat()`: Authenticate and unlock chat interface
- `showLoginMessage()`: Show status messages

## Technical Implementation

The chat login is implemented in:
- **HTML**: [cycle-login/index.html](cycle-login/index.html) - Login form UI and chat interface
- **JavaScript**: [cycle-login/cycle-login.js](cycle-login/cycle-login.js) - Session storage functions
- **JavaScript**: [cycle-login/index.html](cycle-login/index.html) `<script>` block - Chat login logic
- **CSS**: [cycle-login/cycle-login.css](cycle-login/cycle-login.css) - Styling for login form and session info

## User Experience

1. **Seamless Integration**: Chat login appears when opening chat without prior authentication
2. **Multiple Options**: Users can choose between authenticated login with cycle or guest access
3. **Visual Feedback**: Clear messaging on login status (success/error)
4. **Session Tracking**: Current session displayed in chat header
5. **Responsive Design**: Mobile-friendly login form with good touch targets
