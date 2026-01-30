# Security Best Practices for Voice-Activated Dashboard

This document outlines security considerations and best practices for deploying and maintaining the voice-activated dashboard application, with special focus on Windows environments and handling sensitive data.

## Table of Contents

1. [Sensitive Data Storage](#sensitive-data-storage)
2. [Windows-Specific Security](#windows-specific-security)
3. [API Key Management](#api-key-management)
4. [Authentication & Authorization](#authentication--authorization)
5. [Voice Data Privacy](#voice-data-privacy)
6. [Production Deployment](#production-deployment)
7. [Security Checklist](#security-checklist)

---

## Sensitive Data Storage

### Browser-Based Encryption (Current Implementation)

The application uses the **Web Crypto API** for client-side encryption:

```javascript
// Data is encrypted with AES-256-GCM before storage
// Key derivation uses PBKDF2 with 100,000+ iterations
// Each encryption uses a unique random IV
```

**What's Protected:**
- API keys and tokens
- User preferences
- Cached credentials

**Limitations:**
- Relies on user-provided master password
- Data is encrypted in localStorage (browser storage)
- Keys are session-based

### For Desktop Apps (Electron/Node.js)

For enhanced security on Windows, integrate with **Windows Credential Manager**:

```bash
# Install keytar for Windows Credential Manager integration
npm install keytar
```

```javascript
const keytar = require('keytar');

// Store credentials securely
await keytar.setPassword('VoiceDashboard', 'api_key', 'your-secret-key');

// Retrieve credentials
const apiKey = await keytar.getPassword('VoiceDashboard', 'api_key');

// Delete credentials
await keytar.deletePassword('VoiceDashboard', 'api_key');
```

**Benefits of Windows Credential Manager:**
- OS-level encryption
- Tied to Windows user account
- Protected by Windows Hello/PIN
- Survives browser data clearing

---

## Windows-Specific Security

### Environment Variables

For development, use environment variables instead of hardcoding secrets:

```powershell
# PowerShell - Set user environment variable
[System.Environment]::SetEnvironmentVariable('VOICE_DASHBOARD_API_KEY', 'your-key', 'User')

# Or in current session only
$env:VOICE_DASHBOARD_API_KEY = 'your-key'
```

```cmd
# Command Prompt
setx VOICE_DASHBOARD_API_KEY "your-key"
```

### Windows Defender & Firewall

1. **Exclude development folders** from real-time scanning (improves performance):
   - Settings → Windows Security → Virus & threat protection
   - Add exclusion for your project folder

2. **Allow microphone access** for voice recognition:
   - Settings → Privacy → Microphone
   - Enable for your browser

### BitLocker (Recommended)

Enable BitLocker on your development drive for at-rest encryption:
- Protects data if laptop is stolen
- Transparent to applications
- Works with Windows Hello

---

## API Key Management

### Development Environment

Create a `.env.local` file (never commit to git):

```env
# .env.local - DO NOT COMMIT
OPENAI_API_KEY=sk-...
AZURE_SPEECH_KEY=...
CUSTOM_API_TOKEN=...
```

### Production Environment

Use a secrets manager:

```javascript
// Azure Key Vault example
const { SecretClient } = require("@azure/keyvault-secrets");
const { DefaultAzureCredential } = require("@azure/identity");

const client = new SecretClient(
    "https://your-vault.vault.azure.net",
    new DefaultAzureCredential()
);

const secret = await client.getSecret("api-key");
```

### Key Rotation

Implement automatic key rotation:

```javascript
// Check credential age
const isExpired = await credentialManager.isCredentialExpired('openai', 90 * 24 * 60 * 60 * 1000); // 90 days

if (isExpired) {
    // Prompt user to update credentials
    console.warn('API credentials are older than 90 days. Consider rotating.');
}
```

---

## Authentication & Authorization

### Master Password Requirements

Enforce strong passwords:

```javascript
function validatePassword(password) {
    const requirements = {
        minLength: password.length >= 12,
        hasUppercase: /[A-Z]/.test(password),
        hasLowercase: /[a-z]/.test(password),
        hasNumber: /[0-9]/.test(password),
        hasSpecial: /[!@#$%^&*(),.?":{}|<>]/.test(password),
        noCommonPatterns: !/^(password|123456|qwerty)/i.test(password)
    };
    
    return Object.values(requirements).every(Boolean);
}
```

### Session Management

```javascript
// Auto-logout after inactivity
const SESSION_TIMEOUT = 30 * 60 * 1000; // 30 minutes

let inactivityTimer;

function resetInactivityTimer() {
    clearTimeout(inactivityTimer);
    inactivityTimer = setTimeout(() => {
        secureStorage.destroy();
        window.location.reload();
    }, SESSION_TIMEOUT);
}

// Reset on user activity
document.addEventListener('mousemove', resetInactivityTimer);
document.addEventListener('keypress', resetInactivityTimer);
```

---

## Voice Data Privacy

### Web Speech API Considerations

The Web Speech API sends audio to cloud services for processing:

1. **Google Chrome**: Uses Google's speech recognition servers
2. **Microsoft Edge**: Uses Microsoft's speech services
3. **Firefox**: Limited support, uses local models where available

### Privacy Recommendations

```javascript
// Inform users about voice data processing
function showVoicePrivacyNotice() {
    return `
        Voice commands are processed by your browser's speech recognition service.
        
        - Chrome: Google's servers
        - Edge: Microsoft's servers
        
        Audio is typically not stored after processing.
        
        For maximum privacy, consider:
        - Using offline speech recognition (limited accuracy)
        - Self-hosted speech-to-text services
    `;
}
```

### Sensitive Command Handling

Never speak sensitive data as voice commands:

```javascript
// Block commands containing sensitive patterns
const sensitivePatterns = [
    /password\s*[:=]?\s*\S+/i,
    /api[_-]?key\s*[:=]?\s*\S+/i,
    /secret\s*[:=]?\s*\S+/i,
    /\b\d{16}\b/, // Credit card numbers
    /\b\d{3}-\d{2}-\d{4}\b/ // SSN
];

function isSensitiveCommand(command) {
    return sensitivePatterns.some(pattern => pattern.test(command));
}
```

---

## Production Deployment

### Content Security Policy

```html
<meta http-equiv="Content-Security-Policy" content="
    default-src 'self';
    script-src 'self';
    style-src 'self' 'unsafe-inline';
    connect-src 'self' https://api.yourservice.com;
    media-src 'self';
    img-src 'self' data:;
">
```

### HTTPS Requirements

- Always serve over HTTPS in production
- Voice recognition requires secure context
- Use HSTS headers

```nginx
# Nginx configuration
add_header Strict-Transport-Security "max-age=31536000; includeSubDomains" always;
add_header X-Content-Type-Options "nosniff" always;
add_header X-Frame-Options "DENY" always;
add_header X-XSS-Protection "1; mode=block" always;
```

### Dependency Security

```bash
# Check for vulnerabilities
npm audit

# Auto-fix where possible
npm audit fix

# Use only audited packages
npm ci --audit
```

---

## Security Checklist

### Development

- [ ] Never commit secrets to git
- [ ] Use `.gitignore` for sensitive files
- [ ] Use environment variables for configuration
- [ ] Enable Windows Defender
- [ ] Keep dependencies updated

### Code Review

- [ ] No hardcoded credentials
- [ ] Input validation on all user inputs
- [ ] Voice commands sanitized before processing
- [ ] Sensitive data encrypted at rest
- [ ] Session timeout implemented

### Deployment

- [ ] HTTPS enabled
- [ ] CSP headers configured
- [ ] Security headers set
- [ ] API keys in secrets manager
- [ ] Regular security audits scheduled

### User Privacy

- [ ] Voice privacy notice displayed
- [ ] User consent for data processing
- [ ] Clear data deletion mechanism
- [ ] No unnecessary data collection

---

## Memory Considerations for 16GB Windows Systems

### Optimizing for Limited Resources

```javascript
// Limit cache sizes to conserve memory
const CACHE_CONFIG = {
    maxDataItems: 100,
    maxCommandHistory: 50,
    clearOldDataAfterMs: 10 * 60 * 1000 // 10 minutes
};

// Periodically clean up
setInterval(() => {
    // Clear old cached data
    dataCache.forEach((value, key) => {
        if (Date.now() - value.timestamp > CACHE_CONFIG.clearOldDataAfterMs) {
            dataCache.delete(key);
        }
    });
}, 60000);
```

### Browser Memory Management

- Close unused tabs
- Use browser task manager (Shift+Esc in Chrome) to monitor memory
- Consider disabling heavy extensions during development

---

## Incident Response

If you suspect a security breach:

1. **Immediately**: Rotate all API keys
2. **Within 1 hour**: Review access logs
3. **Within 24 hours**: Conduct full security audit
4. **Document**: Record timeline and actions taken

### Reporting Security Issues

If you discover a security vulnerability in this project:

1. Do NOT create a public GitHub issue
2. Email security details privately
3. Include reproduction steps
4. Allow time for patching before disclosure

---

## Resources

- [OWASP Security Guidelines](https://owasp.org/)
- [Web Crypto API Specification](https://www.w3.org/TR/WebCryptoAPI/)
- [Windows Credential Manager](https://docs.microsoft.com/en-us/windows/security/)
- [Speech Recognition Privacy](https://developer.mozilla.org/en-US/docs/Web/API/Web_Speech_API)
