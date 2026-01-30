/**
 * Voice-Activated Dashboard Application
 * Main application entry point
 * 
 * Features:
 * - Voice command recognition and processing
 * - Secure credential management
 * - Interactive dashboard with natural language control
 * - Optimized for 16GB Windows systems
 */

import { secureStorage } from './security/secure-storage.js';
import { credentialManager } from './security/credential-manager.js';
import { voiceRecognition } from './voice/voice-recognition.js';
import { commandParser } from './voice/command-parser.js';
import { CommandExecutor } from './dashboard/command-executor.js';
import { dashboard } from './dashboard/dashboard.js';

class VoiceDashboardApp {
    constructor() {
        this.dashboard = dashboard;
        this.commandExecutor = new CommandExecutor(this.dashboard);
        this.isInitialized = false;
        this.isVoiceActive = false;

        // UI Elements
        this.elements = {
            voiceBtn: null,
            statusIndicator: null,
            transcriptDisplay: null,
            feedbackContainer: null,
            helpModal: null,
            setupModal: null,
            dataContainer: null
        };
    }

    /**
     * Initialize the application
     */
    async initialize() {
        try {
            // Wait for DOM to be ready
            if (document.readyState === 'loading') {
                await new Promise(resolve => document.addEventListener('DOMContentLoaded', resolve));
            }

            // Cache UI elements
            this._cacheElements();

            // Initialize secure storage
            await this._initializeSecureStorage();

            // Set up voice recognition
            this._setupVoiceRecognition();

            // Set up event listeners
            this._setupEventListeners();

            // Initialize dashboard
            await this._initializeDashboard();

            // Apply saved preferences
            await this._applyUserPreferences();

            this.isInitialized = true;
            this._showFeedback('Dashboard ready. Click the microphone or press Space to start voice commands.', 'success');

            console.log('Voice Dashboard initialized successfully');
        } catch (error) {
            console.error('Initialization failed:', error);
            this._showFeedback('Initialization failed. Please refresh the page.', 'error');
        }
    }

    /**
     * Cache UI elements
     * @private
     */
    _cacheElements() {
        this.elements = {
            voiceBtn: document.getElementById('voice-btn'),
            statusIndicator: document.getElementById('status-indicator'),
            transcriptDisplay: document.getElementById('transcript-display'),
            feedbackContainer: document.getElementById('feedback-container'),
            helpModal: document.getElementById('help-modal'),
            setupModal: document.getElementById('setup-modal'),
            dataContainer: document.getElementById('data-container'),
            widgetContainer: document.getElementById('widget-container'),
            statusBar: document.getElementById('status-bar'),
            themeToggle: document.getElementById('theme-toggle'),
            commandHistory: document.getElementById('command-history')
        };
    }

    /**
     * Initialize secure storage with master password
     * @private
     */
    async _initializeSecureStorage() {
        // Check if already set up
        const isSetup = localStorage.getItem('__secure_setup_complete');
        
        if (!isSetup) {
            // Show setup modal for first-time users
            await this._showSetupModal();
        } else {
            // Use stored session key (in production, prompt for password)
            const sessionKey = sessionStorage.getItem('__session_key');
            if (sessionKey) {
                await secureStorage.initialize(sessionKey);
            } else {
                // Prompt for master password
                await this._promptMasterPassword();
            }
        }
    }

    /**
     * Show setup modal for first-time users
     * @private
     */
    async _showSetupModal() {
        return new Promise((resolve) => {
            const modal = this.elements.setupModal;
            if (!modal) {
                // Create a default password for demo purposes
                this._createDefaultSetup().then(resolve);
                return;
            }

            modal.classList.add('visible');

            const form = modal.querySelector('form');
            form.addEventListener('submit', async (e) => {
                e.preventDefault();
                const password = form.querySelector('#master-password').value;
                const confirm = form.querySelector('#confirm-password').value;

                if (password !== confirm) {
                    this._showFeedback('Passwords do not match', 'error');
                    return;
                }

                if (password.length < 8) {
                    this._showFeedback('Password must be at least 8 characters', 'error');
                    return;
                }

                await secureStorage.initialize(password);
                sessionStorage.setItem('__session_key', password);
                localStorage.setItem('__secure_setup_complete', 'true');
                
                modal.classList.remove('visible');
                resolve();
            });
        });
    }

    /**
     * Create default setup for demo
     * @private
     */
    async _createDefaultSetup() {
        // In production, NEVER use default passwords
        // This is only for demonstration purposes
        const demoPassword = 'VoiceDashboard2024!';
        await secureStorage.initialize(demoPassword);
        sessionStorage.setItem('__session_key', demoPassword);
        localStorage.setItem('__secure_setup_complete', 'true');
    }

    /**
     * Prompt for master password
     * @private
     */
    async _promptMasterPassword() {
        // In production, show a proper login modal
        // For demo, use the session or create default
        await this._createDefaultSetup();
    }

    /**
     * Set up voice recognition
     * @private
     */
    _setupVoiceRecognition() {
        if (!voiceRecognition.isSupported) {
            this._showFeedback('Voice recognition not supported in this browser. Try Chrome or Edge.', 'warning');
            if (this.elements.voiceBtn) {
                this.elements.voiceBtn.disabled = true;
            }
            return;
        }

        // Set up event handlers
        voiceRecognition.onStart = () => {
            this.isVoiceActive = true;
            this._updateVoiceUI(true);
            this._showTranscript('Listening...', true);
        };

        voiceRecognition.onEnd = () => {
            this.isVoiceActive = false;
            this._updateVoiceUI(false);
        };

        voiceRecognition.onResult = async (result) => {
            this._showTranscript(result.transcript, false);
            await this._processVoiceCommand(result.transcript);
        };

        voiceRecognition.onInterimResult = (result) => {
            this._showTranscript(result.transcript, true);
        };

        voiceRecognition.onError = (error) => {
            this._showFeedback(error.message, 'error');
            this._updateVoiceUI(false);
        };
    }

    /**
     * Set up event listeners
     * @private
     */
    _setupEventListeners() {
        // Voice button click
        if (this.elements.voiceBtn) {
            this.elements.voiceBtn.addEventListener('click', () => this.toggleVoice());
        }

        // Keyboard shortcut (Space to toggle voice)
        document.addEventListener('keydown', (e) => {
            // Only trigger if not in an input field
            if (e.code === 'Space' && !['INPUT', 'TEXTAREA'].includes(e.target.tagName)) {
                e.preventDefault();
                this.toggleVoice();
            }

            // Escape to stop voice
            if (e.code === 'Escape' && this.isVoiceActive) {
                voiceRecognition.stop();
            }

            // F1 for help
            if (e.code === 'F1') {
                e.preventDefault();
                this.showHelp();
            }
        });

        // Theme toggle
        if (this.elements.themeToggle) {
            this.elements.themeToggle.addEventListener('click', () => {
                this.dashboard.setTheme('toggle');
            });
        }

        // Help modal close
        if (this.elements.helpModal) {
            this.elements.helpModal.addEventListener('click', (e) => {
                if (e.target === this.elements.helpModal) {
                    this.elements.helpModal.classList.remove('visible');
                }
            });
        }

        // Subscribe to dashboard state changes
        this.dashboard.subscribe((state) => {
            this._onDashboardStateChange(state);
        });

        // Handle hash changes for navigation
        window.addEventListener('hashchange', () => {
            const view = window.location.hash.slice(1) || 'dashboard';
            this.dashboard.navigateTo(view);
        });
    }

    /**
     * Initialize dashboard with default data
     * @private
     */
    async _initializeDashboard() {
        await this.dashboard.showData('all');
    }

    /**
     * Apply saved user preferences
     * @private
     */
    async _applyUserPreferences() {
        try {
            const preferences = await secureStorage.getSecure('userPreferences');
            if (preferences) {
                if (preferences.theme) {
                    this.dashboard.setTheme(preferences.theme);
                }
                if (preferences.zoomLevel) {
                    this.dashboard.setZoom('set', preferences.zoomLevel);
                }
                if (preferences.language) {
                    voiceRecognition.setLanguage(preferences.language);
                }
            }
        } catch (error) {
            // Preferences not set yet, use defaults
        }
    }

    /**
     * Toggle voice recognition
     */
    async toggleVoice() {
        if (!voiceRecognition.isSupported) {
            this._showFeedback('Voice recognition not supported', 'error');
            return;
        }

        if (this.isVoiceActive) {
            voiceRecognition.stop();
        } else {
            try {
                await voiceRecognition.start({ continuous: false });
            } catch (error) {
                this._showFeedback(error.message, 'error');
            }
        }
    }

    /**
     * Start continuous listening mode
     */
    async startContinuousListening() {
        if (!voiceRecognition.isSupported) return;

        try {
            await voiceRecognition.start({ continuous: true });
            this._showFeedback('Continuous listening mode activated', 'info');
        } catch (error) {
            this._showFeedback(error.message, 'error');
        }
    }

    /**
     * Process voice command
     * @private
     */
    async _processVoiceCommand(transcript) {
        // Parse the command
        const parsed = commandParser.parse(transcript);

        if (!parsed.success) {
            this._showFeedback(
                `Command not recognized: "${transcript}". ${parsed.suggestions?.length ? 'Try: ' + parsed.suggestions[0] : 'Say "help" for available commands.'}`,
                'warning'
            );
            return;
        }

        // Execute the command
        const result = await this.commandExecutor.execute(parsed);

        if (result.success) {
            this._showFeedback(result.message, 'success');
            this._addToCommandHistory(transcript, result);
        } else {
            this._showFeedback(result.message || 'Command failed', 'error');
        }
    }

    /**
     * Update voice UI state
     * @private
     */
    _updateVoiceUI(isActive) {
        if (this.elements.voiceBtn) {
            this.elements.voiceBtn.classList.toggle('active', isActive);
            this.elements.voiceBtn.setAttribute('aria-pressed', isActive);
        }

        if (this.elements.statusIndicator) {
            this.elements.statusIndicator.classList.toggle('listening', isActive);
            this.elements.statusIndicator.textContent = isActive ? 'Listening...' : 'Ready';
        }
    }

    /**
     * Show transcript
     * @private
     */
    _showTranscript(text, isInterim) {
        if (!this.elements.transcriptDisplay) return;

        this.elements.transcriptDisplay.textContent = text;
        this.elements.transcriptDisplay.classList.toggle('interim', isInterim);
        this.elements.transcriptDisplay.classList.add('visible');

        if (!isInterim) {
            setTimeout(() => {
                this.elements.transcriptDisplay.classList.remove('visible');
            }, 3000);
        }
    }

    /**
     * Show feedback message
     * @private
     */
    _showFeedback(message, type = 'info') {
        if (!this.elements.feedbackContainer) {
            console.log(`[${type.toUpperCase()}] ${message}`);
            return;
        }

        const feedbackEl = document.createElement('div');
        feedbackEl.className = `feedback-message feedback-${type}`;
        feedbackEl.innerHTML = `
            <span class="feedback-icon">${this._getFeedbackIcon(type)}</span>
            <span class="feedback-text">${message}</span>
        `;

        this.elements.feedbackContainer.appendChild(feedbackEl);

        // Auto-remove after delay
        setTimeout(() => {
            feedbackEl.classList.add('fade-out');
            setTimeout(() => feedbackEl.remove(), 300);
        }, 4000);
    }

    /**
     * Get feedback icon
     * @private
     */
    _getFeedbackIcon(type) {
        const icons = {
            success: '✓',
            error: '✕',
            warning: '⚠',
            info: 'ℹ'
        };
        return icons[type] || icons.info;
    }

    /**
     * Add command to history display
     * @private
     */
    _addToCommandHistory(command, result) {
        if (!this.elements.commandHistory) return;

        const historyItem = document.createElement('div');
        historyItem.className = 'history-item';
        historyItem.innerHTML = `
            <span class="history-command">"${command}"</span>
            <span class="history-action">${result.action}</span>
            <span class="history-time">${new Date().toLocaleTimeString()}</span>
        `;

        this.elements.commandHistory.insertBefore(historyItem, this.elements.commandHistory.firstChild);

        // Keep only last 10 items
        while (this.elements.commandHistory.children.length > 10) {
            this.elements.commandHistory.lastChild.remove();
        }
    }

    /**
     * Handle dashboard state changes
     * @private
     */
    _onDashboardStateChange(state) {
        // Save preferences
        this._savePreferences(state);
    }

    /**
     * Save user preferences
     * @private
     */
    async _savePreferences(state) {
        try {
            await secureStorage.setSecure('userPreferences', {
                theme: state.theme,
                zoomLevel: state.zoomLevel,
                language: voiceRecognition.language
            });
        } catch (error) {
            // Ignore save errors
        }
    }

    /**
     * Show help modal
     */
    showHelp() {
        const commands = commandParser.getAvailableCommands();
        
        if (this.elements.helpModal) {
            const content = this.elements.helpModal.querySelector('.modal-content');
            if (content) {
                content.innerHTML = `
                    <h2>Voice Commands</h2>
                    <button class="modal-close" onclick="this.closest('.modal').classList.remove('visible')">&times;</button>
                    ${Object.entries(commands).map(([category, cmds]) => `
                        <div class="help-category">
                            <h3>${category.charAt(0).toUpperCase() + category.slice(1)}</h3>
                            <ul>
                                ${cmds.map(cmd => `<li><code>${cmd}</code></li>`).join('')}
                            </ul>
                        </div>
                    `).join('')}
                    <p class="help-tip">Press <kbd>Space</kbd> to start/stop voice recognition, <kbd>Esc</kbd> to cancel</p>
                `;
            }
            this.elements.helpModal.classList.add('visible');
        }
    }

    /**
     * Store API credentials securely
     * @param {string} service - Service name
     * @param {object} credentials - Credentials object
     */
    async storeCredentials(service, credentials) {
        await credentialManager.storeCredentials(service, credentials);
        this._showFeedback(`Credentials for ${service} stored securely`, 'success');
    }

    /**
     * Get stored credentials
     * @param {string} service - Service name
     */
    async getCredentials(service) {
        return await credentialManager.getCredentials(service);
    }
}

// Create and export app instance
const app = new VoiceDashboardApp();

// Auto-initialize when DOM is ready
if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => app.initialize());
} else {
    app.initialize();
}

// Export for external access
export { app, VoiceDashboardApp };
