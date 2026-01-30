/**
 * Windows Helper Utilities
 * Provides utilities for Windows-specific functionality
 * 
 * For Electron/Node.js desktop applications:
 * - Windows Credential Manager integration
 * - Windows-specific path handling
 * - System information retrieval
 */

/**
 * Windows Credential Manager wrapper (for Electron/Node.js apps)
 * Requires: npm install keytar
 */
class WindowsCredentialManager {
    constructor(serviceName = 'VoiceDashboard') {
        this.serviceName = serviceName;
        this.keytar = null;
        this._initialized = false;
    }

    /**
     * Initialize keytar (for Electron/Node.js only)
     */
    async initialize() {
        try {
            // Dynamic import for Node.js environments
            if (typeof require !== 'undefined') {
                this.keytar = require('keytar');
                this._initialized = true;
                return true;
            }
            return false;
        } catch (error) {
            console.warn('Windows Credential Manager not available (browser environment)');
            return false;
        }
    }

    /**
     * Check if running in Electron/Node.js
     */
    isElectron() {
        return typeof process !== 'undefined' && 
               process.versions && 
               process.versions.electron;
    }

    /**
     * Store password in Windows Credential Manager
     * @param {string} account - Account/key name
     * @param {string} password - Password/secret to store
     */
    async setPassword(account, password) {
        if (!this._initialized) {
            throw new Error('WindowsCredentialManager not initialized');
        }
        await this.keytar.setPassword(this.serviceName, account, password);
    }

    /**
     * Retrieve password from Windows Credential Manager
     * @param {string} account - Account/key name
     */
    async getPassword(account) {
        if (!this._initialized) {
            throw new Error('WindowsCredentialManager not initialized');
        }
        return await this.keytar.getPassword(this.serviceName, account);
    }

    /**
     * Delete password from Windows Credential Manager
     * @param {string} account - Account/key name
     */
    async deletePassword(account) {
        if (!this._initialized) {
            throw new Error('WindowsCredentialManager not initialized');
        }
        return await this.keytar.deletePassword(this.serviceName, account);
    }

    /**
     * Find all credentials for this service
     */
    async findCredentials() {
        if (!this._initialized) {
            throw new Error('WindowsCredentialManager not initialized');
        }
        return await this.keytar.findCredentials(this.serviceName);
    }
}

/**
 * System information utilities
 */
const SystemInfo = {
    /**
     * Get approximate available memory
     * Note: Browser API, not exact
     */
    getMemoryInfo() {
        if (navigator.deviceMemory) {
            return {
                deviceMemory: navigator.deviceMemory, // GB
                isLowMemory: navigator.deviceMemory <= 4
            };
        }
        return { deviceMemory: null, isLowMemory: false };
    },

    /**
     * Check if running on Windows
     */
    isWindows() {
        return navigator.platform.toLowerCase().includes('win');
    },

    /**
     * Get browser information
     */
    getBrowserInfo() {
        const ua = navigator.userAgent;
        return {
            isChrome: ua.includes('Chrome') && !ua.includes('Edg'),
            isEdge: ua.includes('Edg'),
            isFirefox: ua.includes('Firefox'),
            isSafari: ua.includes('Safari') && !ua.includes('Chrome'),
            supportsWebSpeech: 'webkitSpeechRecognition' in window || 'SpeechRecognition' in window
        };
    },

    /**
     * Check if secure context (HTTPS or localhost)
     */
    isSecureContext() {
        return window.isSecureContext;
    },

    /**
     * Get recommended settings based on system
     */
    getRecommendedSettings() {
        const memory = this.getMemoryInfo();
        const browser = this.getBrowserInfo();

        return {
            // Reduce cache for low memory systems
            cacheSize: memory.isLowMemory ? 25 : 100,
            historySize: memory.isLowMemory ? 25 : 50,
            
            // Animation recommendations
            enableAnimations: !memory.isLowMemory,
            
            // Voice recognition availability
            voiceEnabled: browser.supportsWebSpeech && this.isSecureContext(),
            
            // Recommended browser for best experience
            recommendedBrowser: browser.isChrome || browser.isEdge ? null : 'Chrome or Edge'
        };
    }
};

/**
 * Performance monitoring for low-resource systems
 */
class PerformanceMonitor {
    constructor() {
        this.metrics = {
            commandProcessingTime: [],
            renderTime: [],
            memoryUsage: []
        };
        this.maxSamples = 100;
    }

    /**
     * Record a timing metric
     * @param {string} type - Metric type
     * @param {number} duration - Duration in ms
     */
    record(type, duration) {
        if (this.metrics[type]) {
            this.metrics[type].push({
                value: duration,
                timestamp: Date.now()
            });

            // Keep only recent samples
            if (this.metrics[type].length > this.maxSamples) {
                this.metrics[type].shift();
            }
        }
    }

    /**
     * Get average for a metric
     * @param {string} type - Metric type
     */
    getAverage(type) {
        const samples = this.metrics[type];
        if (!samples || samples.length === 0) return 0;

        const sum = samples.reduce((acc, s) => acc + s.value, 0);
        return sum / samples.length;
    }

    /**
     * Check if performance is degraded
     */
    isPerformanceDegraded() {
        const avgCommandTime = this.getAverage('commandProcessingTime');
        const avgRenderTime = this.getAverage('renderTime');

        return avgCommandTime > 500 || avgRenderTime > 100;
    }

    /**
     * Get performance report
     */
    getReport() {
        return {
            avgCommandTime: this.getAverage('commandProcessingTime'),
            avgRenderTime: this.getAverage('renderTime'),
            isDegraded: this.isPerformanceDegraded(),
            recommendation: this.isPerformanceDegraded() 
                ? 'Consider closing other applications or reducing data volume'
                : 'Performance is optimal'
        };
    }

    /**
     * Clear all metrics
     */
    clear() {
        Object.keys(this.metrics).forEach(key => {
            this.metrics[key] = [];
        });
    }
}

// Export utilities
export { WindowsCredentialManager, SystemInfo, PerformanceMonitor };
