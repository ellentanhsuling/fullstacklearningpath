/**
 * Voice Recognition Service
 * Provides voice input capability using Web Speech API
 * Optimized for 16GB Windows systems
 * 
 * Features:
 * - Continuous and single-command recognition modes
 * - Noise filtering and confidence scoring
 * - Memory-efficient processing
 * - Fallback handling for unsupported browsers
 */

class VoiceRecognition {
    constructor() {
        this.recognition = null;
        this.isListening = false;
        this.isContinuousMode = false;
        this.confidenceThreshold = 0.6;
        this.language = 'en-US';
        
        // Event handlers
        this.onResult = null;
        this.onError = null;
        this.onStart = null;
        this.onEnd = null;
        this.onInterimResult = null;
        
        // Command buffer for multi-part commands
        this.commandBuffer = [];
        this.bufferTimeout = null;
        this.bufferDelay = 1500; // ms to wait for additional speech
        
        this._initialize();
    }

    /**
     * Initialize the Web Speech API
     * @private
     */
    _initialize() {
        // Check for browser support
        const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
        
        if (!SpeechRecognition) {
            console.warn('Web Speech API not supported in this browser');
            this.isSupported = false;
            return;
        }

        this.isSupported = true;
        this.recognition = new SpeechRecognition();
        
        // Configure recognition settings
        this.recognition.continuous = false;
        this.recognition.interimResults = true;
        this.recognition.maxAlternatives = 3;
        this.recognition.lang = this.language;

        this._setupEventListeners();
    }

    /**
     * Set up event listeners for the recognition engine
     * @private
     */
    _setupEventListeners() {
        if (!this.recognition) return;

        this.recognition.onstart = () => {
            this.isListening = true;
            if (this.onStart) {
                this.onStart();
            }
        };

        this.recognition.onend = () => {
            this.isListening = false;
            
            // Restart if in continuous mode
            if (this.isContinuousMode) {
                setTimeout(() => {
                    if (this.isContinuousMode) {
                        this.start();
                    }
                }, 100);
            }
            
            if (this.onEnd) {
                this.onEnd();
            }
        };

        this.recognition.onresult = (event) => {
            this._processResults(event);
        };

        this.recognition.onerror = (event) => {
            console.error('Speech recognition error:', event.error);
            
            // Handle specific errors
            switch (event.error) {
                case 'no-speech':
                    // Ignore no-speech errors in continuous mode
                    if (!this.isContinuousMode && this.onError) {
                        this.onError({ type: 'no-speech', message: 'No speech detected' });
                    }
                    break;
                case 'audio-capture':
                    if (this.onError) {
                        this.onError({ type: 'audio-capture', message: 'No microphone found' });
                    }
                    break;
                case 'not-allowed':
                    if (this.onError) {
                        this.onError({ type: 'permission-denied', message: 'Microphone permission denied' });
                    }
                    break;
                case 'network':
                    if (this.onError) {
                        this.onError({ type: 'network', message: 'Network error occurred' });
                    }
                    break;
                default:
                    if (this.onError) {
                        this.onError({ type: event.error, message: `Speech recognition error: ${event.error}` });
                    }
            }
        };

        this.recognition.onnomatch = () => {
            if (this.onError) {
                this.onError({ type: 'no-match', message: 'Speech not recognized' });
            }
        };
    }

    /**
     * Process speech recognition results
     * @private
     */
    _processResults(event) {
        const results = event.results;
        const latestResult = results[results.length - 1];
        
        // Get the best transcript
        const transcript = latestResult[0].transcript.trim();
        const confidence = latestResult[0].confidence;
        
        // Get alternative transcripts
        const alternatives = [];
        for (let i = 1; i < latestResult.length; i++) {
            alternatives.push({
                transcript: latestResult[i].transcript.trim(),
                confidence: latestResult[i].confidence
            });
        }

        if (latestResult.isFinal) {
            // Final result
            if (confidence >= this.confidenceThreshold) {
                // Add to command buffer
                this.commandBuffer.push(transcript);
                
                // Reset buffer timeout
                if (this.bufferTimeout) {
                    clearTimeout(this.bufferTimeout);
                }
                
                // Wait for potential additional speech
                this.bufferTimeout = setTimeout(() => {
                    this._emitFinalResult();
                }, this.bufferDelay);
            } else {
                // Low confidence result
                if (this.onResult) {
                    this.onResult({
                        transcript,
                        confidence,
                        alternatives,
                        isFinal: true,
                        isLowConfidence: true
                    });
                }
            }
        } else {
            // Interim result
            if (this.onInterimResult) {
                this.onInterimResult({
                    transcript,
                    confidence,
                    isFinal: false
                });
            }
        }
    }

    /**
     * Emit the final combined result
     * @private
     */
    _emitFinalResult() {
        if (this.commandBuffer.length > 0 && this.onResult) {
            const combinedTranscript = this.commandBuffer.join(' ');
            this.onResult({
                transcript: combinedTranscript,
                confidence: 1.0, // Combined result
                isFinal: true,
                isLowConfidence: false,
                parts: [...this.commandBuffer]
            });
        }
        this.commandBuffer = [];
    }

    /**
     * Start listening for voice input
     * @param {object} options - Start options
     */
    async start(options = {}) {
        if (!this.isSupported) {
            throw new Error('Speech recognition not supported');
        }

        if (this.isListening) {
            return;
        }

        // Request microphone permission
        try {
            await navigator.mediaDevices.getUserMedia({ audio: true });
        } catch (error) {
            throw new Error('Microphone access denied');
        }

        // Apply options
        if (options.continuous !== undefined) {
            this.isContinuousMode = options.continuous;
        }
        if (options.language) {
            this.recognition.lang = options.language;
            this.language = options.language;
        }
        if (options.confidenceThreshold !== undefined) {
            this.confidenceThreshold = options.confidenceThreshold;
        }

        this.recognition.start();
    }

    /**
     * Stop listening
     */
    stop() {
        if (!this.recognition || !this.isListening) {
            return;
        }

        this.isContinuousMode = false;
        this.recognition.stop();
        
        // Clear command buffer
        if (this.bufferTimeout) {
            clearTimeout(this.bufferTimeout);
        }
        this._emitFinalResult();
    }

    /**
     * Abort listening immediately
     */
    abort() {
        if (!this.recognition) {
            return;
        }

        this.isContinuousMode = false;
        this.recognition.abort();
        this.commandBuffer = [];
        
        if (this.bufferTimeout) {
            clearTimeout(this.bufferTimeout);
        }
    }

    /**
     * Set the recognition language
     * @param {string} lang - Language code (e.g., 'en-US', 'es-ES')
     */
    setLanguage(lang) {
        this.language = lang;
        if (this.recognition) {
            this.recognition.lang = lang;
        }
    }

    /**
     * Set the confidence threshold
     * @param {number} threshold - Confidence threshold (0-1)
     */
    setConfidenceThreshold(threshold) {
        this.confidenceThreshold = Math.max(0, Math.min(1, threshold));
    }

    /**
     * Get supported languages (common ones)
     */
    getSupportedLanguages() {
        return [
            { code: 'en-US', name: 'English (US)' },
            { code: 'en-GB', name: 'English (UK)' },
            { code: 'es-ES', name: 'Spanish (Spain)' },
            { code: 'es-MX', name: 'Spanish (Mexico)' },
            { code: 'fr-FR', name: 'French' },
            { code: 'de-DE', name: 'German' },
            { code: 'it-IT', name: 'Italian' },
            { code: 'pt-BR', name: 'Portuguese (Brazil)' },
            { code: 'zh-CN', name: 'Chinese (Simplified)' },
            { code: 'ja-JP', name: 'Japanese' },
            { code: 'ko-KR', name: 'Korean' }
        ];
    }

    /**
     * Check if the browser supports speech recognition
     */
    static isSupported() {
        return !!(window.SpeechRecognition || window.webkitSpeechRecognition);
    }
}

// Singleton instance
const voiceRecognition = new VoiceRecognition();

export { VoiceRecognition, voiceRecognition };
