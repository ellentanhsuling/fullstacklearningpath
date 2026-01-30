/**
 * Credential Manager Module
 * Provides secure credential management with Windows-compatible patterns
 * 
 * For Windows Desktop Apps (Electron/Node.js):
 * - Use 'keytar' package for Windows Credential Manager integration
 * - npm install keytar
 * 
 * For Web Apps:
 * - Uses Web Crypto API with secure storage
 * - Implements credential lifecycle management
 */

import { secureStorage } from './secure-storage.js';

class CredentialManager {
    constructor() {
        this.SERVICE_NAME = 'VoiceDashboard';
        this._credentialCache = new Map();
        this._cacheTimeout = 5 * 60 * 1000; // 5 minutes cache timeout
    }

    /**
     * Store API credentials securely
     * @param {string} serviceName - Name of the service (e.g., 'openai', 'azure')
     * @param {object} credentials - Credential object containing keys/tokens
     */
    async storeCredentials(serviceName, credentials) {
        const credentialKey = `cred_${serviceName}`;
        
        // Add timestamp for rotation tracking
        const credentialData = {
            ...credentials,
            _storedAt: Date.now(),
            _serviceName: serviceName
        };

        await secureStorage.setSecure(credentialKey, credentialData);
        
        // Clear from cache to force refresh
        this._credentialCache.delete(serviceName);
        
        return true;
    }

    /**
     * Retrieve API credentials
     * @param {string} serviceName - Name of the service
     * @returns {object} Credential object
     */
    async getCredentials(serviceName) {
        // Check cache first
        const cached = this._credentialCache.get(serviceName);
        if (cached && (Date.now() - cached.timestamp) < this._cacheTimeout) {
            return cached.data;
        }

        const credentialKey = `cred_${serviceName}`;
        const credentials = await secureStorage.getSecure(credentialKey);
        
        if (credentials) {
            // Cache the credentials
            this._credentialCache.set(serviceName, {
                data: credentials,
                timestamp: Date.now()
            });
        }

        return credentials;
    }

    /**
     * Remove stored credentials
     * @param {string} serviceName - Name of the service
     */
    async removeCredentials(serviceName) {
        const credentialKey = `cred_${serviceName}`;
        secureStorage.removeSecure(credentialKey);
        this._credentialCache.delete(serviceName);
    }

    /**
     * Check if credentials exist for a service
     * @param {string} serviceName - Name of the service
     */
    hasCredentials(serviceName) {
        const credentialKey = `cred_${serviceName}`;
        return secureStorage.hasSecure(credentialKey);
    }

    /**
     * Get all stored service names (not the actual credentials)
     */
    async listServices() {
        const services = [];
        for (let i = 0; i < localStorage.length; i++) {
            const key = localStorage.key(i);
            if (key.startsWith('__secure_cred_')) {
                services.push(key.replace('__secure_cred_', ''));
            }
        }
        return services;
    }

    /**
     * Rotate credentials for a service
     * @param {string} serviceName - Name of the service
     * @param {object} newCredentials - New credentials
     */
    async rotateCredentials(serviceName, newCredentials) {
        // Store old credentials temporarily for rollback
        const oldCredentials = await this.getCredentials(serviceName);
        
        try {
            await this.storeCredentials(serviceName, newCredentials);
            return { success: true, previousCredentials: oldCredentials };
        } catch (error) {
            // Rollback on failure
            if (oldCredentials) {
                await this.storeCredentials(serviceName, oldCredentials);
            }
            throw new Error(`Credential rotation failed for ${serviceName}`);
        }
    }

    /**
     * Clear the credential cache
     */
    clearCache() {
        this._credentialCache.clear();
    }

    /**
     * Check if credentials are expired based on age
     * @param {string} serviceName - Name of the service
     * @param {number} maxAgeMs - Maximum age in milliseconds
     */
    async isCredentialExpired(serviceName, maxAgeMs = 90 * 24 * 60 * 60 * 1000) {
        const credentials = await this.getCredentials(serviceName);
        if (!credentials || !credentials._storedAt) {
            return true;
        }
        return (Date.now() - credentials._storedAt) > maxAgeMs;
    }
}

// Singleton instance
const credentialManager = new CredentialManager();

export { CredentialManager, credentialManager };
