/**
 * Natural Language Command Parser
 * Parses voice commands into actionable dashboard operations
 * 
 * Features:
 * - Intent recognition for dashboard commands
 * - Entity extraction (colors, numbers, elements)
 * - Fuzzy matching for command variations
 * - Command history and undo support
 */

class CommandParser {
    constructor() {
        // Define command patterns with intents
        this.commandPatterns = {
            // Navigation commands
            navigate: {
                patterns: [
                    /^(go to|open|show|navigate to|switch to)\s+(.+)$/i,
                    /^(take me to)\s+(.+)$/i
                ],
                handler: 'handleNavigation'
            },
            
            // Data display commands
            showData: {
                patterns: [
                    /^(show|display|get|fetch|load)\s+(the\s+)?(.+)\s+(data|information|stats|statistics)$/i,
                    /^(what('s| is| are))\s+(the\s+)?(.+)$/i
                ],
                handler: 'handleShowData'
            },
            
            // Filter commands
            filter: {
                patterns: [
                    /^(filter|filter by|show only|only show)\s+(.+)$/i,
                    /^(hide|remove|exclude)\s+(.+)$/i
                ],
                handler: 'handleFilter'
            },
            
            // Sort commands
            sort: {
                patterns: [
                    /^(sort|sort by|order by|arrange by)\s+(.+?)(\s+(ascending|descending|asc|desc))?$/i,
                    /^(sort|order)\s+(ascending|descending|asc|desc)(\s+by\s+(.+))?$/i
                ],
                handler: 'handleSort'
            },
            
            // Theme commands
            theme: {
                patterns: [
                    /^(switch to|change to|use|enable|set)\s+(dark|light|high contrast)\s*(mode|theme)?$/i,
                    /^(dark|light)\s*(mode|theme)$/i,
                    /^(toggle|switch)\s*(dark\s*)?mode$/i
                ],
                handler: 'handleTheme'
            },
            
            // Zoom/Scale commands
            zoom: {
                patterns: [
                    /^(zoom)\s+(in|out)(\s+(\d+)(%|\s*percent)?)?$/i,
                    /^(increase|decrease)\s+(the\s+)?(size|zoom|scale)(\s+by\s+(\d+)(%|\s*percent)?)?$/i,
                    /^(set|change)\s+(zoom|scale)\s+to\s+(\d+)(%|\s*percent)?$/i
                ],
                handler: 'handleZoom'
            },
            
            // Refresh commands
            refresh: {
                patterns: [
                    /^(refresh|reload|update)\s*(the\s+)?(data|dashboard|page|screen)?$/i,
                    /^(get|fetch)\s+(new|latest|updated)\s+(data|information)$/i
                ],
                handler: 'handleRefresh'
            },
            
            // Widget commands
            widget: {
                patterns: [
                    /^(add|create|insert)\s+(a\s+)?(.+)\s+(widget|card|panel|chart)$/i,
                    /^(remove|delete|hide)\s+(the\s+)?(.+)\s+(widget|card|panel|chart)$/i,
                    /^(move|resize)\s+(the\s+)?(.+)\s+(widget|card|panel|chart)(\s+to\s+(.+))?$/i
                ],
                handler: 'handleWidget'
            },
            
            // Chart commands
            chart: {
                patterns: [
                    /^(change|switch|convert)\s+(to\s+)?(bar|line|pie|area|scatter|doughnut)\s*(chart|graph)?$/i,
                    /^(show|display)\s+(as\s+)?(a\s+)?(bar|line|pie|area|scatter|doughnut)\s*(chart|graph)?$/i
                ],
                handler: 'handleChart'
            },
            
            // Time range commands
            timeRange: {
                patterns: [
                    /^(show|display|get)\s+(the\s+)?(last|past)\s+(\d+)\s+(day|days|week|weeks|month|months|year|years)$/i,
                    /^(show|display)\s+(today|yesterday|this week|this month|this year)('s)?\s*(data)?$/i,
                    /^(set|change)\s+(date|time)\s+(range|period)\s+to\s+(.+)$/i
                ],
                handler: 'handleTimeRange'
            },
            
            // Help commands
            help: {
                patterns: [
                    /^(help|what can you do|show commands|list commands)$/i,
                    /^(how do i|how to)\s+(.+)$/i
                ],
                handler: 'handleHelp'
            },
            
            // Undo/Redo commands
            undo: {
                patterns: [
                    /^(undo|go back|revert|cancel)(\s+last\s+(action|change))?$/i,
                    /^(redo|redo last)(\s+(action|change))?$/i
                ],
                handler: 'handleUndo'
            },
            
            // Export commands
            export: {
                patterns: [
                    /^(export|download|save)\s+(the\s+)?(data|chart|dashboard|report)(\s+as\s+(pdf|csv|excel|png|jpg))?$/i,
                    /^(create|generate)\s+(a\s+)?(report|pdf|export)$/i
                ],
                handler: 'handleExport'
            },
            
            // Search commands
            search: {
                patterns: [
                    /^(search|find|look for)\s+(.+)$/i,
                    /^(search|find)\s+(for\s+)?(.+)$/i
                ],
                handler: 'handleSearch'
            },
            
            // Comparison commands
            compare: {
                patterns: [
                    /^(compare)\s+(.+)\s+(with|to|and|versus|vs)\s+(.+)$/i,
                    /^(show|display)\s+comparison\s+(of|between)\s+(.+)$/i
                ],
                handler: 'handleCompare'
            }
        };

        // Entity extractors
        this.entityExtractors = {
            number: /(\d+(?:\.\d+)?)/g,
            percentage: /(\d+(?:\.\d+)?)\s*(%|percent)/gi,
            color: /(red|blue|green|yellow|orange|purple|pink|black|white|gray|grey)/gi,
            direction: /(up|down|left|right|ascending|descending|asc|desc)/gi,
            timeUnit: /(second|minute|hour|day|week|month|year)s?/gi,
            chartType: /(bar|line|pie|area|scatter|doughnut|radar|bubble)/gi,
            fileFormat: /(pdf|csv|excel|xlsx|png|jpg|jpeg|svg)/gi
        };

        // Command history for undo/redo
        this.commandHistory = [];
        this.historyIndex = -1;
        this.maxHistorySize = 50;

        // Fuzzy matching threshold
        this.fuzzyThreshold = 0.7;
    }

    /**
     * Parse a voice command and return structured data
     * @param {string} command - The voice command to parse
     * @returns {object} Parsed command with intent and entities
     */
    parse(command) {
        if (!command || typeof command !== 'string') {
            return { success: false, error: 'Invalid command' };
        }

        // Normalize the command
        const normalizedCommand = this._normalizeCommand(command);

        // Try to match command patterns
        for (const [intent, config] of Object.entries(this.commandPatterns)) {
            for (const pattern of config.patterns) {
                const match = normalizedCommand.match(pattern);
                if (match) {
                    const result = {
                        success: true,
                        intent,
                        originalCommand: command,
                        normalizedCommand,
                        match: match,
                        entities: this._extractEntities(command),
                        handler: config.handler,
                        timestamp: Date.now()
                    };

                    // Add to history
                    this._addToHistory(result);

                    return result;
                }
            }
        }

        // Try fuzzy matching if no exact match found
        const fuzzyResult = this._fuzzyMatch(normalizedCommand);
        if (fuzzyResult) {
            return fuzzyResult;
        }

        return {
            success: false,
            originalCommand: command,
            normalizedCommand,
            error: 'Command not recognized',
            suggestions: this._getSuggestions(normalizedCommand)
        };
    }

    /**
     * Normalize command text
     * @private
     */
    _normalizeCommand(command) {
        return command
            .toLowerCase()
            .trim()
            .replace(/\s+/g, ' ')
            .replace(/[.,!?;:]+$/, ''); // Remove trailing punctuation
    }

    /**
     * Extract entities from command
     * @private
     */
    _extractEntities(command) {
        const entities = {};

        for (const [entityType, pattern] of Object.entries(this.entityExtractors)) {
            const matches = command.match(pattern);
            if (matches) {
                entities[entityType] = matches.map(m => m.toLowerCase());
            }
        }

        return entities;
    }

    /**
     * Fuzzy match command against known patterns
     * @private
     */
    _fuzzyMatch(command) {
        // Simple word-based similarity
        const commandWords = command.split(' ');
        let bestMatch = null;
        let bestScore = 0;

        // Define key action words for each intent
        const intentKeywords = {
            navigate: ['go', 'open', 'show', 'navigate', 'switch', 'page'],
            showData: ['show', 'display', 'get', 'data', 'information'],
            filter: ['filter', 'only', 'hide', 'exclude'],
            sort: ['sort', 'order', 'arrange'],
            theme: ['dark', 'light', 'theme', 'mode'],
            zoom: ['zoom', 'size', 'scale', 'bigger', 'smaller'],
            refresh: ['refresh', 'reload', 'update'],
            widget: ['widget', 'card', 'panel', 'add', 'remove'],
            chart: ['chart', 'graph', 'bar', 'line', 'pie'],
            timeRange: ['last', 'past', 'today', 'week', 'month', 'year'],
            help: ['help', 'commands', 'how'],
            undo: ['undo', 'redo', 'back', 'revert'],
            export: ['export', 'download', 'save', 'pdf', 'csv'],
            search: ['search', 'find', 'look'],
            compare: ['compare', 'versus', 'vs', 'comparison']
        };

        for (const [intent, keywords] of Object.entries(intentKeywords)) {
            const score = this._calculateSimilarity(commandWords, keywords);
            if (score > bestScore && score >= this.fuzzyThreshold) {
                bestScore = score;
                bestMatch = intent;
            }
        }

        if (bestMatch) {
            return {
                success: true,
                intent: bestMatch,
                originalCommand: command,
                normalizedCommand: command,
                entities: this._extractEntities(command),
                handler: this.commandPatterns[bestMatch].handler,
                confidence: bestScore,
                isFuzzyMatch: true,
                timestamp: Date.now()
            };
        }

        return null;
    }

    /**
     * Calculate word-based similarity
     * @private
     */
    _calculateSimilarity(commandWords, keywords) {
        let matches = 0;
        for (const word of commandWords) {
            if (keywords.some(kw => kw.includes(word) || word.includes(kw))) {
                matches++;
            }
        }
        return matches / Math.max(commandWords.length, 1);
    }

    /**
     * Get command suggestions based on partial input
     * @private
     */
    _getSuggestions(command) {
        const suggestions = [];
        const commandWords = command.split(' ');
        const firstWord = commandWords[0];

        // Map first words to common commands
        const commandStarters = {
            'show': ['show data', 'show chart', 'show today\'s data'],
            'go': ['go to dashboard', 'go to settings', 'go to reports'],
            'filter': ['filter by date', 'filter by category', 'filter by status'],
            'sort': ['sort by date', 'sort ascending', 'sort descending'],
            'change': ['change to dark mode', 'change chart type', 'change time range'],
            'export': ['export as PDF', 'export as CSV', 'export data'],
            'search': ['search for...', 'search data'],
            'zoom': ['zoom in', 'zoom out', 'zoom to 100%']
        };

        for (const [starter, commands] of Object.entries(commandStarters)) {
            if (starter.startsWith(firstWord) || firstWord.startsWith(starter)) {
                suggestions.push(...commands);
            }
        }

        return suggestions.slice(0, 5);
    }

    /**
     * Add command to history
     * @private
     */
    _addToHistory(result) {
        // Remove any redo history if we're not at the end
        if (this.historyIndex < this.commandHistory.length - 1) {
            this.commandHistory = this.commandHistory.slice(0, this.historyIndex + 1);
        }

        this.commandHistory.push(result);
        this.historyIndex = this.commandHistory.length - 1;

        // Trim history if too large
        if (this.commandHistory.length > this.maxHistorySize) {
            this.commandHistory.shift();
            this.historyIndex--;
        }
    }

    /**
     * Get the last command for undo
     */
    getLastCommand() {
        if (this.historyIndex >= 0 && this.historyIndex < this.commandHistory.length) {
            return this.commandHistory[this.historyIndex];
        }
        return null;
    }

    /**
     * Move back in command history (undo)
     */
    undo() {
        if (this.historyIndex > 0) {
            this.historyIndex--;
            return this.commandHistory[this.historyIndex];
        }
        return null;
    }

    /**
     * Move forward in command history (redo)
     */
    redo() {
        if (this.historyIndex < this.commandHistory.length - 1) {
            this.historyIndex++;
            return this.commandHistory[this.historyIndex];
        }
        return null;
    }

    /**
     * Clear command history
     */
    clearHistory() {
        this.commandHistory = [];
        this.historyIndex = -1;
    }

    /**
     * Get available commands for help
     */
    getAvailableCommands() {
        return {
            navigation: [
                'go to [page name]',
                'open [section]',
                'show [view]'
            ],
            data: [
                'show data',
                'display statistics',
                'get information'
            ],
            filtering: [
                'filter by [field]',
                'show only [value]',
                'hide [items]'
            ],
            sorting: [
                'sort by [field]',
                'order by [field] ascending/descending'
            ],
            appearance: [
                'switch to dark mode',
                'switch to light mode',
                'zoom in/out',
                'set zoom to [percentage]'
            ],
            charts: [
                'change to bar/line/pie chart',
                'show as [chart type]'
            ],
            timeRange: [
                'show last [number] days/weeks/months',
                'show today\'s data',
                'show this month'
            ],
            actions: [
                'refresh data',
                'export as PDF/CSV',
                'undo',
                'redo'
            ],
            widgets: [
                'add [type] widget',
                'remove [name] widget',
                'move [widget] to [position]'
            ],
            search: [
                'search for [term]',
                'find [item]'
            ],
            help: [
                'help',
                'show commands',
                'what can you do'
            ]
        };
    }
}

// Singleton instance
const commandParser = new CommandParser();

export { CommandParser, commandParser };
