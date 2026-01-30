# Voice-Activated Dashboard

A modern, secure voice-activated dashboard that accepts natural language commands to control and manipulate dashboard elements. Built with security-first principles and optimized for Windows environments with limited resources (16GB RAM).

## Features

- **Voice Control**: Natural language commands to control the dashboard
- **Secure Storage**: AES-256-GCM encrypted storage for sensitive data (API keys, credentials)
- **Modern UI**: Responsive, accessible dashboard with dark/light themes
- **Command Parser**: Intelligent natural language processing for dashboard commands
- **Windows Optimized**: Memory-efficient design for 16GB Windows systems

## Quick Start

### Prerequisites

- Modern web browser (Chrome, Edge recommended for best voice recognition)
- Node.js 18+ (optional, for development server)
- Windows 10/11 with microphone access

### Installation

1. Clone this repository:
```bash
git clone <repository-url>
cd workspace
```

2. For development with live reload (optional):
```bash
# Install a simple HTTP server
npm install -g live-server

# Start the development server
cd frontend/public
live-server
```

3. Or simply open `frontend/public/index.html` in your browser.

### First-Time Setup

1. Open the dashboard in your browser
2. You'll be prompted to create a master password
3. This password encrypts all sensitive data stored locally
4. Click the microphone button or press **Space** to start voice commands

## Voice Commands

### Navigation
- "Go to dashboard" / "Open settings" / "Show reports"

### Data Operations
- "Show data" / "Refresh" / "Search for [term]"
- "Filter by [value]" / "Sort by [field] ascending"

### Appearance
- "Switch to dark mode" / "Toggle theme"
- "Zoom in" / "Zoom out" / "Set zoom to 150%"

### Charts
- "Change to bar chart" / "Show as pie chart"

### Time Ranges
- "Show last 7 days" / "Show this month" / "Show today's data"

### Export
- "Export as PDF" / "Download as CSV"

### Help
- "Help" / "Show commands"

### Keyboard Shortcuts
- **Space**: Toggle voice recognition
- **Escape**: Stop listening
- **F1**: Show help

## Security Features

### Encrypted Storage
All sensitive data is encrypted using:
- AES-256-GCM encryption
- PBKDF2 key derivation (100,000+ iterations)
- Unique random IV for each encryption
- Session-based key management

### Windows Integration
For desktop applications (Electron/Node.js), integrate with Windows Credential Manager:

```javascript
const keytar = require('keytar');
await keytar.setPassword('VoiceDashboard', 'api_key', 'secret');
```

### Environment Variables
Store secrets in environment variables:

```powershell
# PowerShell
[System.Environment]::SetEnvironmentVariable('API_KEY', 'your-key', 'User')
```

See [SECURITY.md](./SECURITY.md) for comprehensive security guidelines.

## Project Structure

```
frontend/
├── public/
│   └── index.html          # Main HTML file
├── src/
│   ├── app.js              # Main application entry
│   ├── styles.css          # Complete stylesheet
│   ├── config/
│   │   └── environment.js  # Configuration settings
│   ├── security/
│   │   ├── secure-storage.js     # Encrypted storage
│   │   └── credential-manager.js # Credential handling
│   ├── voice/
│   │   ├── voice-recognition.js  # Web Speech API integration
│   │   └── command-parser.js     # NLP command parsing
│   └── dashboard/
│       ├── dashboard.js          # Dashboard state management
│       └── command-executor.js   # Command execution
```

## Storing API Keys Securely

### Browser Storage (Current Implementation)

```javascript
import { credentialManager } from './security/credential-manager.js';

// Store credentials
await credentialManager.storeCredentials('openai', {
    apiKey: 'sk-...',
    organization: 'org-...'
});

// Retrieve credentials
const creds = await credentialManager.getCredentials('openai');
```

### Windows Credential Manager (Desktop Apps)

```bash
npm install keytar
```

```javascript
const keytar = require('keytar');

// Store
await keytar.setPassword('VoiceDashboard', 'openai_key', apiKey);

// Retrieve
const apiKey = await keytar.getPassword('VoiceDashboard', 'openai_key');
```

## Memory Optimization (16GB Systems)

The application is optimized for systems with limited RAM:

- **Cache Limits**: Data cache auto-expires after 5 minutes
- **Command History**: Limited to 50 entries
- **Lazy Loading**: Components load on demand
- **Efficient DOM**: Virtual scrolling for large datasets

### Browser Tips for Low Memory

1. Use a lightweight browser profile
2. Disable unnecessary extensions
3. Close unused tabs
4. Monitor with browser task manager (Shift+Esc in Chrome)

## Browser Compatibility

| Browser | Voice Recognition | Secure Storage |
|---------|-------------------|----------------|
| Chrome 90+ | ✓ Full Support | ✓ |
| Edge 90+ | ✓ Full Support | ✓ |
| Firefox 85+ | ⚠ Limited | ✓ |
| Safari 14+ | ⚠ Limited | ✓ |

## Development

### Adding New Voice Commands

1. Add pattern to `command-parser.js`:

```javascript
myCommand: {
    patterns: [
        /^(my|custom)\s+command\s+(.+)$/i
    ],
    handler: 'handleMyCommand'
}
```

2. Add handler to `command-executor.js`:

```javascript
async handleMyCommand(command) {
    // Your command logic
    return { action: 'myAction', message: 'Command executed' };
}
```

### Adding New Dashboard Widgets

```javascript
// In dashboard.js
this.state.widgets.push({
    id: 'custom-widget',
    type: 'custom',
    title: 'My Widget',
    position: { x: 0, y: 0 },
    size: { w: 1, h: 1 },
    visible: true
});
```

## API Integration

To connect to external APIs (OpenAI, Azure, etc.):

```javascript
import { credentialManager } from './security/credential-manager.js';

// First time: store credentials
await credentialManager.storeCredentials('myapi', {
    apiKey: 'your-api-key',
    endpoint: 'https://api.example.com'
});

// Usage: retrieve and use
const creds = await credentialManager.getCredentials('myapi');
const response = await fetch(creds.endpoint, {
    headers: { 'Authorization': `Bearer ${creds.apiKey}` }
});
```

## Troubleshooting

### Voice Recognition Not Working

1. Ensure microphone permissions are granted
2. Use HTTPS (required for Web Speech API)
3. Check browser compatibility
4. Try Chrome or Edge for best results

### Encryption Errors

1. Clear browser data and re-initialize
2. Ensure consistent master password usage
3. Check browser console for specific errors

### Performance Issues

1. Clear cached data: `localStorage.clear()`
2. Reduce history/cache limits
3. Close other resource-heavy applications

## Contributing

1. Fork the repository
2. Create a feature branch
3. Follow security guidelines in SECURITY.md
4. Submit a pull request

## License

MIT

## Resources

- [Web Speech API](https://developer.mozilla.org/en-US/docs/Web/API/Web_Speech_API)
- [Web Crypto API](https://developer.mozilla.org/en-US/docs/Web/API/Web_Crypto_API)
- [Windows Credential Manager](https://docs.microsoft.com/en-us/windows/security/)
