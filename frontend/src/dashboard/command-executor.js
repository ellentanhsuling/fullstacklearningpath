/**
 * Command Executor
 * Executes parsed voice commands on the dashboard
 * 
 * Features:
 * - Executes navigation, data, and UI commands
 * - Provides visual feedback for commands
 * - Integrates with dashboard state management
 * - Supports undo/redo operations
 */

class CommandExecutor {
    constructor(dashboard) {
        this.dashboard = dashboard;
        this.stateStack = [];
        this.maxStateStackSize = 20;
    }

    /**
     * Execute a parsed command
     * @param {object} parsedCommand - Parsed command from CommandParser
     */
    async execute(parsedCommand) {
        if (!parsedCommand || !parsedCommand.success) {
            return {
                success: false,
                message: parsedCommand?.error || 'Invalid command'
            };
        }

        // Save current state for undo
        this._saveState();

        try {
            const handler = this[parsedCommand.handler];
            if (typeof handler === 'function') {
                const result = await handler.call(this, parsedCommand);
                return {
                    success: true,
                    intent: parsedCommand.intent,
                    ...result
                };
            } else {
                return {
                    success: false,
                    message: `Handler not found: ${parsedCommand.handler}`
                };
            }
        } catch (error) {
            console.error('Command execution error:', error);
            return {
                success: false,
                message: `Execution failed: ${error.message}`
            };
        }
    }

    /**
     * Save current dashboard state for undo
     * @private
     */
    _saveState() {
        if (!this.dashboard) return;

        const state = this.dashboard.getState();
        if (state) {
            this.stateStack.push(JSON.stringify(state));
            if (this.stateStack.length > this.maxStateStackSize) {
                this.stateStack.shift();
            }
        }
    }

    /**
     * Handle navigation commands
     */
    async handleNavigation(command) {
        const match = command.match;
        const destination = match[2] || match[1];
        
        const routes = {
            'dashboard': 'dashboard',
            'home': 'dashboard',
            'settings': 'settings',
            'reports': 'reports',
            'analytics': 'analytics',
            'data': 'data',
            'users': 'users',
            'profile': 'profile',
            'charts': 'charts',
            'help': 'help'
        };

        const normalizedDest = destination.toLowerCase().trim();
        const route = routes[normalizedDest] || normalizedDest;

        if (this.dashboard && this.dashboard.navigateTo) {
            this.dashboard.navigateTo(route);
        }

        return {
            action: 'navigate',
            destination: route,
            message: `Navigating to ${route}`
        };
    }

    /**
     * Handle show data commands
     */
    async handleShowData(command) {
        const entities = command.entities;
        const match = command.match;
        
        // Extract what data to show
        let dataType = 'all';
        if (match[3]) {
            dataType = match[3].toLowerCase().trim();
        } else if (match[4]) {
            dataType = match[4].toLowerCase().trim();
        }

        if (this.dashboard && this.dashboard.showData) {
            await this.dashboard.showData(dataType);
        }

        return {
            action: 'showData',
            dataType,
            message: `Showing ${dataType} data`
        };
    }

    /**
     * Handle filter commands
     */
    async handleFilter(command) {
        const match = command.match;
        const filterValue = match[2];
        const isExclude = /^(hide|remove|exclude)/.test(command.normalizedCommand);

        if (this.dashboard && this.dashboard.applyFilter) {
            this.dashboard.applyFilter(filterValue, isExclude);
        }

        return {
            action: 'filter',
            value: filterValue,
            exclude: isExclude,
            message: isExclude ? `Hiding ${filterValue}` : `Filtering by ${filterValue}`
        };
    }

    /**
     * Handle sort commands
     */
    async handleSort(command) {
        const match = command.match;
        let field = match[2] || match[4] || 'default';
        let direction = 'ascending';

        // Check for direction in entities or match
        const dirMatch = command.normalizedCommand.match(/(ascending|descending|asc|desc)/i);
        if (dirMatch) {
            direction = dirMatch[1].toLowerCase().startsWith('desc') ? 'descending' : 'ascending';
        }

        if (this.dashboard && this.dashboard.sortData) {
            this.dashboard.sortData(field.trim(), direction);
        }

        return {
            action: 'sort',
            field: field.trim(),
            direction,
            message: `Sorting by ${field} ${direction}`
        };
    }

    /**
     * Handle theme commands
     */
    async handleTheme(command) {
        let theme = 'dark';
        
        if (command.normalizedCommand.includes('light')) {
            theme = 'light';
        } else if (command.normalizedCommand.includes('high contrast')) {
            theme = 'high-contrast';
        } else if (command.normalizedCommand.includes('toggle')) {
            // Toggle current theme
            theme = 'toggle';
        }

        if (this.dashboard && this.dashboard.setTheme) {
            this.dashboard.setTheme(theme);
        }

        return {
            action: 'theme',
            theme,
            message: theme === 'toggle' ? 'Toggling theme' : `Switching to ${theme} mode`
        };
    }

    /**
     * Handle zoom commands
     */
    async handleZoom(command) {
        let zoomAction = 'in';
        let zoomAmount = 10; // default 10%

        if (command.normalizedCommand.includes('out') || 
            command.normalizedCommand.includes('decrease') ||
            command.normalizedCommand.includes('smaller')) {
            zoomAction = 'out';
        }

        // Extract specific percentage
        const percentMatch = command.normalizedCommand.match(/(\d+)\s*(%|percent)?/);
        if (percentMatch) {
            zoomAmount = parseInt(percentMatch[1], 10);
        }

        // Check if it's a set zoom command
        if (command.normalizedCommand.includes('set') || command.normalizedCommand.includes('to')) {
            zoomAction = 'set';
        }

        if (this.dashboard && this.dashboard.setZoom) {
            this.dashboard.setZoom(zoomAction, zoomAmount);
        }

        return {
            action: 'zoom',
            zoomAction,
            amount: zoomAmount,
            message: zoomAction === 'set' ? `Setting zoom to ${zoomAmount}%` : `Zooming ${zoomAction} by ${zoomAmount}%`
        };
    }

    /**
     * Handle refresh commands
     */
    async handleRefresh(command) {
        if (this.dashboard && this.dashboard.refresh) {
            await this.dashboard.refresh();
        }

        return {
            action: 'refresh',
            message: 'Refreshing dashboard'
        };
    }

    /**
     * Handle widget commands
     */
    async handleWidget(command) {
        const match = command.match;
        let action = 'add';
        let widgetType = match[3] || 'default';
        let targetPosition = match[6] || null;

        if (command.normalizedCommand.match(/^(remove|delete|hide)/)) {
            action = 'remove';
        } else if (command.normalizedCommand.match(/^(move|resize)/)) {
            action = command.normalizedCommand.startsWith('move') ? 'move' : 'resize';
        }

        if (this.dashboard && this.dashboard.manageWidget) {
            this.dashboard.manageWidget(action, widgetType, targetPosition);
        }

        return {
            action: 'widget',
            widgetAction: action,
            widgetType,
            position: targetPosition,
            message: `${action.charAt(0).toUpperCase() + action.slice(1)}ing ${widgetType} widget`
        };
    }

    /**
     * Handle chart type commands
     */
    async handleChart(command) {
        const chartTypes = ['bar', 'line', 'pie', 'area', 'scatter', 'doughnut', 'radar', 'bubble'];
        let chartType = 'bar';

        for (const type of chartTypes) {
            if (command.normalizedCommand.includes(type)) {
                chartType = type;
                break;
            }
        }

        if (this.dashboard && this.dashboard.setChartType) {
            this.dashboard.setChartType(chartType);
        }

        return {
            action: 'chart',
            chartType,
            message: `Changing chart to ${chartType}`
        };
    }

    /**
     * Handle time range commands
     */
    async handleTimeRange(command) {
        let timeRange = { type: 'relative', value: 7, unit: 'days' };

        // Check for relative time ranges
        const relativeMatch = command.normalizedCommand.match(/(\d+)\s+(day|week|month|year)s?/);
        if (relativeMatch) {
            timeRange.value = parseInt(relativeMatch[1], 10);
            timeRange.unit = relativeMatch[2] + 's';
        }

        // Check for named ranges
        if (command.normalizedCommand.includes('today')) {
            timeRange = { type: 'named', value: 'today' };
        } else if (command.normalizedCommand.includes('yesterday')) {
            timeRange = { type: 'named', value: 'yesterday' };
        } else if (command.normalizedCommand.includes('this week')) {
            timeRange = { type: 'named', value: 'thisWeek' };
        } else if (command.normalizedCommand.includes('this month')) {
            timeRange = { type: 'named', value: 'thisMonth' };
        } else if (command.normalizedCommand.includes('this year')) {
            timeRange = { type: 'named', value: 'thisYear' };
        }

        if (this.dashboard && this.dashboard.setTimeRange) {
            this.dashboard.setTimeRange(timeRange);
        }

        return {
            action: 'timeRange',
            timeRange,
            message: `Setting time range to ${timeRange.type === 'named' ? timeRange.value : `last ${timeRange.value} ${timeRange.unit}`}`
        };
    }

    /**
     * Handle help commands
     */
    async handleHelp(command) {
        if (this.dashboard && this.dashboard.showHelp) {
            this.dashboard.showHelp();
        }

        return {
            action: 'help',
            message: 'Showing available commands'
        };
    }

    /**
     * Handle undo/redo commands
     */
    async handleUndo(command) {
        const isRedo = command.normalizedCommand.includes('redo');

        if (isRedo) {
            // Redo functionality would need forward state tracking
            return {
                action: 'redo',
                message: 'Redo not available'
            };
        }

        if (this.stateStack.length > 0) {
            const previousState = JSON.parse(this.stateStack.pop());
            if (this.dashboard && this.dashboard.setState) {
                this.dashboard.setState(previousState);
            }
            return {
                action: 'undo',
                message: 'Undoing last action'
            };
        }

        return {
            action: 'undo',
            message: 'Nothing to undo'
        };
    }

    /**
     * Handle export commands
     */
    async handleExport(command) {
        let format = 'pdf';
        const formats = ['pdf', 'csv', 'excel', 'xlsx', 'png', 'jpg', 'jpeg', 'svg'];

        for (const fmt of formats) {
            if (command.normalizedCommand.includes(fmt)) {
                format = fmt;
                break;
            }
        }

        // Normalize format
        if (format === 'xlsx') format = 'excel';
        if (format === 'jpeg') format = 'jpg';

        if (this.dashboard && this.dashboard.exportData) {
            await this.dashboard.exportData(format);
        }

        return {
            action: 'export',
            format,
            message: `Exporting as ${format.toUpperCase()}`
        };
    }

    /**
     * Handle search commands
     */
    async handleSearch(command) {
        const match = command.match;
        const searchTerm = match[2] || match[3] || '';

        if (this.dashboard && this.dashboard.search) {
            this.dashboard.search(searchTerm);
        }

        return {
            action: 'search',
            term: searchTerm,
            message: `Searching for "${searchTerm}"`
        };
    }

    /**
     * Handle compare commands
     */
    async handleCompare(command) {
        const match = command.match;
        let items = [];

        if (match[2] && match[4]) {
            items = [match[2].trim(), match[4].trim()];
        } else if (match[3]) {
            items = match[3].split(/\s+and\s+|\s*,\s*/);
        }

        if (this.dashboard && this.dashboard.compare) {
            this.dashboard.compare(items);
        }

        return {
            action: 'compare',
            items,
            message: `Comparing ${items.join(' and ')}`
        };
    }
}

export { CommandExecutor };
