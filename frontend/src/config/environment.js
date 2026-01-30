/**
 * Environment Configuration
 * Secure environment variable handling for different deployment contexts
 * 
 * SECURITY NOTES:
 * - Never commit sensitive values to version control
 * - Use environment variables for secrets in production
 * - For Windows development, use Windows Credential Manager
 * - For browser-only apps, use the SecureStorage module
 */

const Environment = {
    // Application mode
    MODE: 'development', // 'development', 'staging', 'production'
    
    // Feature flags
    FEATURES: {
        VOICE_RECOGNITION: true,
        SECURE_STORAGE: true,
        ANALYTICS: false,
        DEBUG_MODE: true
    },
    
    // API Endpoints (non-sensitive)
    API: {
        BASE_URL: 'https://api.example.com',
        TIMEOUT: 30000,
        RETRY_ATTEMPTS: 3
    },
    
    // Voice recognition settings
    VOICE: {
        DEFAULT_LANGUAGE: 'en-US',
        CONFIDENCE_THRESHOLD: 0.6,
        CONTINUOUS_MODE: false,
        BUFFER_DELAY: 1500
    },
    
    // Security settings
    SECURITY: {
        ENCRYPTION_ALGORITHM: 'AES-GCM',
        KEY_LENGTH: 256,
        PBKDF2_ITERATIONS: 100000,
        SESSION_TIMEOUT: 30 * 60 * 1000, // 30 minutes
        MAX_LOGIN_ATTEMPTS: 5,
        LOCKOUT_DURATION: 15 * 60 * 1000 // 15 minutes
    },
    
    // UI settings
    UI: {
        DEFAULT_THEME: 'light',
        DEFAULT_ZOOM: 100,
        ANIMATION_ENABLED: true,
        FEEDBACK_DURATION: 4000
    },
    
    // Cache settings
    CACHE: {
        DATA_TTL: 5 * 60 * 1000, // 5 minutes
        CREDENTIAL_CACHE_TTL: 5 * 60 * 1000,
        MAX_CACHE_SIZE: 50
    },
    
    /**
     * Get configuration for current environment
     */
    getConfig() {
        const config = { ...this };
        
        // Apply environment-specific overrides
        if (this.MODE === 'production') {
            config.FEATURES.DEBUG_MODE = false;
            config.SECURITY.PBKDF2_ITERATIONS = 200000;
        }
        
        return config;
    },
    
    /**
     * Check if a feature is enabled
     * @param {string} feature - Feature name
     */
    isFeatureEnabled(feature) {
        return this.FEATURES[feature] === true;
    },
    
    /**
     * Validate environment configuration
     */
    validate() {
        const errors = [];
        
        if (!['development', 'staging', 'production'].includes(this.MODE)) {
            errors.push('Invalid MODE value');
        }
        
        if (this.SECURITY.PBKDF2_ITERATIONS < 100000) {
            errors.push('PBKDF2_ITERATIONS should be at least 100000');
        }
        
        if (this.SECURITY.KEY_LENGTH < 256) {
            errors.push('KEY_LENGTH should be at least 256 bits');
        }
        
        return {
            valid: errors.length === 0,
            errors
        };
    }
};

// Freeze to prevent runtime modification
Object.freeze(Environment);
Object.freeze(Environment.FEATURES);
Object.freeze(Environment.API);
Object.freeze(Environment.VOICE);
Object.freeze(Environment.SECURITY);
Object.freeze(Environment.UI);
Object.freeze(Environment.CACHE);

export { Environment };
