/**
 * Secure Storage Module
 * Provides encrypted storage for sensitive data on Windows environments
 * Uses Web Crypto API for AES-GCM encryption
 * 
 * Security Features:
 * - AES-256-GCM encryption for data at rest
 * - Secure key derivation using PBKDF2
 * - Automatic memory cleanup for sensitive data
 * - No sensitive data in console logs
 * - Session-based encryption key management
 */

class SecureStorage {
    constructor() {
        this.algorithm = 'AES-GCM';
        this.keyLength = 256;
        this.ivLength = 12;
        this.saltLength = 16;
        this.iterations = 100000; // PBKDF2 iterations
        this._encryptionKey = null;
        this._initialized = false;
    }

    /**
     * Initialize secure storage with a master password
     * The password should come from user input or Windows Credential Manager
     * @param {string} masterPassword - Master password for encryption
     */
    async initialize(masterPassword) {
        if (!masterPassword || typeof masterPassword !== 'string') {
            throw new Error('Master password is required for initialization');
        }

        try {
            // Generate or retrieve salt from localStorage (salt is not secret)
            let salt = localStorage.getItem('__secure_salt');
            if (!salt) {
                const saltArray = crypto.getRandomValues(new Uint8Array(this.saltLength));
                salt = this._arrayBufferToBase64(saltArray);
                localStorage.setItem('__secure_salt', salt);
            }

            // Derive encryption key from master password
            this._encryptionKey = await this._deriveKey(masterPassword, this._base64ToArrayBuffer(salt));
            this._initialized = true;

            // Clear password from memory
            masterPassword = null;

            return true;
        } catch (error) {
            console.error('Secure storage initialization failed');
            throw new Error('Failed to initialize secure storage');
        }
    }

    /**
     * Derive encryption key from password using PBKDF2
     * @private
     */
    async _deriveKey(password, salt) {
        const encoder = new TextEncoder();
        const keyMaterial = await crypto.subtle.importKey(
            'raw',
            encoder.encode(password),
            'PBKDF2',
            false,
            ['deriveKey']
        );

        return crypto.subtle.deriveKey(
            {
                name: 'PBKDF2',
                salt: salt,
                iterations: this.iterations,
                hash: 'SHA-256'
            },
            keyMaterial,
            { name: this.algorithm, length: this.keyLength },
            false,
            ['encrypt', 'decrypt']
        );
    }

    /**
     * Encrypt and store sensitive data
     * @param {string} key - Storage key
     * @param {any} data - Data to encrypt (will be JSON serialized)
     */
    async setSecure(key, data) {
        this._checkInitialized();

        try {
            const encoder = new TextEncoder();
            const dataString = JSON.stringify(data);
            const dataBuffer = encoder.encode(dataString);

            // Generate random IV for each encryption
            const iv = crypto.getRandomValues(new Uint8Array(this.ivLength));

            // Encrypt the data
            const encryptedData = await crypto.subtle.encrypt(
                { name: this.algorithm, iv: iv },
                this._encryptionKey,
                dataBuffer
            );

            // Combine IV and encrypted data
            const combined = new Uint8Array(iv.length + encryptedData.byteLength);
            combined.set(iv);
            combined.set(new Uint8Array(encryptedData), iv.length);

            // Store as base64
            const storageValue = this._arrayBufferToBase64(combined);
            localStorage.setItem(`__secure_${key}`, storageValue);

            return true;
        } catch (error) {
            console.error('Encryption failed for key:', key);
            throw new Error('Failed to store secure data');
        }
    }

    /**
     * Retrieve and decrypt sensitive data
     * @param {string} key - Storage key
     * @returns {any} Decrypted data
     */
    async getSecure(key) {
        this._checkInitialized();

        try {
            const storageValue = localStorage.getItem(`__secure_${key}`);
            if (!storageValue) {
                return null;
            }

            const combined = this._base64ToArrayBuffer(storageValue);
            const combinedArray = new Uint8Array(combined);

            // Extract IV and encrypted data
            const iv = combinedArray.slice(0, this.ivLength);
            const encryptedData = combinedArray.slice(this.ivLength);

            // Decrypt the data
            const decryptedBuffer = await crypto.subtle.decrypt(
                { name: this.algorithm, iv: iv },
                this._encryptionKey,
                encryptedData
            );

            const decoder = new TextDecoder();
            const decryptedString = decoder.decode(decryptedBuffer);

            return JSON.parse(decryptedString);
        } catch (error) {
            console.error('Decryption failed for key:', key);
            throw new Error('Failed to retrieve secure data');
        }
    }

    /**
     * Remove encrypted data
     * @param {string} key - Storage key
     */
    removeSecure(key) {
        localStorage.removeItem(`__secure_${key}`);
    }

    /**
     * Check if secure data exists
     * @param {string} key - Storage key
     */
    hasSecure(key) {
        return localStorage.getItem(`__secure_${key}`) !== null;
    }

    /**
     * Clear all secure storage data
     */
    clearAll() {
        const keysToRemove = [];
        for (let i = 0; i < localStorage.length; i++) {
            const key = localStorage.key(i);
            if (key.startsWith('__secure_')) {
                keysToRemove.push(key);
            }
        }
        keysToRemove.forEach(key => localStorage.removeItem(key));
    }

    /**
     * Destroy the secure storage instance and clear encryption key
     */
    destroy() {
        this._encryptionKey = null;
        this._initialized = false;
    }

    /**
     * Check if storage is initialized
     * @private
     */
    _checkInitialized() {
        if (!this._initialized) {
            throw new Error('Secure storage not initialized. Call initialize() first.');
        }
    }

    /**
     * Convert ArrayBuffer to Base64 string
     * @private
     */
    _arrayBufferToBase64(buffer) {
        const bytes = new Uint8Array(buffer);
        let binary = '';
        for (let i = 0; i < bytes.byteLength; i++) {
            binary += String.fromCharCode(bytes[i]);
        }
        return btoa(binary);
    }

    /**
     * Convert Base64 string to ArrayBuffer
     * @private
     */
    _base64ToArrayBuffer(base64) {
        const binary = atob(base64);
        const bytes = new Uint8Array(binary.length);
        for (let i = 0; i < binary.length; i++) {
            bytes[i] = binary.charCodeAt(i);
        }
        return bytes.buffer;
    }
}

// Singleton instance
const secureStorage = new SecureStorage();

export { SecureStorage, secureStorage };
