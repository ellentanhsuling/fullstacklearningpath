/**
 * Dashboard Core Module
 * Main dashboard state management and UI interactions
 * 
 * Features:
 * - State management for dashboard components
 * - Data fetching and caching
 * - Theme management
 * - Widget management
 * - Export functionality
 */

import { secureStorage } from '../security/secure-storage.js';
import { credentialManager } from '../security/credential-manager.js';

class Dashboard {
    constructor() {
        this.state = {
            currentView: 'dashboard',
            theme: 'light',
            zoomLevel: 100,
            data: [],
            filteredData: [],
            sortField: null,
            sortDirection: 'ascending',
            timeRange: { type: 'relative', value: 7, unit: 'days' },
            widgets: [],
            chartType: 'bar',
            searchTerm: '',
            isLoading: false,
            lastUpdated: null
        };

        this.listeners = new Set();
        this.dataCache = new Map();
        this.cacheTimeout = 5 * 60 * 1000; // 5 minutes

        // Initialize widgets
        this.state.widgets = this._getDefaultWidgets();
    }

    /**
     * Get default widget configuration
     * @private
     */
    _getDefaultWidgets() {
        return [
            { id: 'stats', type: 'statistics', title: 'Overview Statistics', position: { x: 0, y: 0 }, size: { w: 2, h: 1 }, visible: true },
            { id: 'chart', type: 'chart', title: 'Data Visualization', position: { x: 0, y: 1 }, size: { w: 2, h: 2 }, visible: true },
            { id: 'recent', type: 'list', title: 'Recent Activity', position: { x: 2, y: 0 }, size: { w: 1, h: 2 }, visible: true },
            { id: 'tasks', type: 'tasks', title: 'Tasks', position: { x: 2, y: 2 }, size: { w: 1, h: 1 }, visible: true }
        ];
    }

    /**
     * Subscribe to state changes
     * @param {function} listener - Callback function
     */
    subscribe(listener) {
        this.listeners.add(listener);
        return () => this.listeners.delete(listener);
    }

    /**
     * Notify all listeners of state change
     * @private
     */
    _notify() {
        this.listeners.forEach(listener => listener(this.state));
    }

    /**
     * Get current state
     */
    getState() {
        return { ...this.state };
    }

    /**
     * Set state (used for undo/redo)
     * @param {object} newState - New state object
     */
    setState(newState) {
        this.state = { ...this.state, ...newState };
        this._notify();
        this._updateUI();
    }

    /**
     * Navigate to a view
     * @param {string} view - View name
     */
    navigateTo(view) {
        this.state.currentView = view;
        this._notify();
        this._updateUI();
        
        // Update URL hash for browser history
        if (typeof window !== 'undefined') {
            window.location.hash = view;
        }
    }

    /**
     * Show specific data
     * @param {string} dataType - Type of data to show
     */
    async showData(dataType) {
        this.state.isLoading = true;
        this._notify();

        try {
            // Check cache first
            const cacheKey = `data_${dataType}`;
            const cached = this.dataCache.get(cacheKey);
            
            if (cached && (Date.now() - cached.timestamp) < this.cacheTimeout) {
                this.state.data = cached.data;
            } else {
                // Fetch new data
                const data = await this._fetchData(dataType);
                this.state.data = data;
                
                // Cache the data
                this.dataCache.set(cacheKey, {
                    data,
                    timestamp: Date.now()
                });
            }

            this.state.filteredData = [...this.state.data];
            this.state.lastUpdated = new Date().toISOString();
        } catch (error) {
            console.error('Failed to fetch data:', error);
        } finally {
            this.state.isLoading = false;
            this._notify();
            this._updateUI();
        }
    }

    /**
     * Fetch data from API
     * @private
     */
    async _fetchData(dataType) {
        // Simulate API call - replace with actual API integration
        const response = await fetch('https://jsonplaceholder.typicode.com/todos');
        const data = await response.json();
        
        // Transform data based on type
        return data.slice(0, 20).map(item => ({
            id: item.id,
            title: item.title,
            completed: item.completed,
            category: item.userId % 3 === 0 ? 'Important' : item.userId % 2 === 0 ? 'Normal' : 'Low',
            date: new Date(Date.now() - Math.random() * 7 * 24 * 60 * 60 * 1000).toISOString()
        }));
    }

    /**
     * Apply filter to data
     * @param {string} filterValue - Filter value
     * @param {boolean} exclude - Whether to exclude matching items
     */
    applyFilter(filterValue, exclude = false) {
        const normalizedFilter = filterValue.toLowerCase();
        
        this.state.filteredData = this.state.data.filter(item => {
            const matches = Object.values(item).some(val => 
                String(val).toLowerCase().includes(normalizedFilter)
            );
            return exclude ? !matches : matches;
        });

        this._notify();
        this._updateUI();
    }

    /**
     * Clear all filters
     */
    clearFilters() {
        this.state.filteredData = [...this.state.data];
        this._notify();
        this._updateUI();
    }

    /**
     * Sort data
     * @param {string} field - Field to sort by
     * @param {string} direction - Sort direction
     */
    sortData(field, direction) {
        this.state.sortField = field;
        this.state.sortDirection = direction;

        this.state.filteredData.sort((a, b) => {
            let aVal = a[field] ?? '';
            let bVal = b[field] ?? '';

            // Handle different types
            if (typeof aVal === 'string') {
                aVal = aVal.toLowerCase();
                bVal = String(bVal).toLowerCase();
            }

            if (aVal < bVal) return direction === 'ascending' ? -1 : 1;
            if (aVal > bVal) return direction === 'ascending' ? 1 : -1;
            return 0;
        });

        this._notify();
        this._updateUI();
    }

    /**
     * Set theme
     * @param {string} theme - Theme name or 'toggle'
     */
    setTheme(theme) {
        if (theme === 'toggle') {
            this.state.theme = this.state.theme === 'dark' ? 'light' : 'dark';
        } else {
            this.state.theme = theme;
        }

        // Apply theme to document
        if (typeof document !== 'undefined') {
            document.documentElement.setAttribute('data-theme', this.state.theme);
            document.body.className = `theme-${this.state.theme}`;
        }

        this._notify();
    }

    /**
     * Set zoom level
     * @param {string} action - 'in', 'out', or 'set'
     * @param {number} amount - Zoom amount
     */
    setZoom(action, amount) {
        switch (action) {
            case 'in':
                this.state.zoomLevel = Math.min(200, this.state.zoomLevel + amount);
                break;
            case 'out':
                this.state.zoomLevel = Math.max(50, this.state.zoomLevel - amount);
                break;
            case 'set':
                this.state.zoomLevel = Math.max(50, Math.min(200, amount));
                break;
        }

        // Apply zoom
        if (typeof document !== 'undefined') {
            document.body.style.zoom = `${this.state.zoomLevel}%`;
        }

        this._notify();
    }

    /**
     * Refresh dashboard data
     */
    async refresh() {
        this.dataCache.clear();
        await this.showData('all');
    }

    /**
     * Manage widgets
     * @param {string} action - 'add', 'remove', 'move', 'resize'
     * @param {string} widgetType - Widget type or ID
     * @param {object} options - Additional options
     */
    manageWidget(action, widgetType, options) {
        switch (action) {
            case 'add':
                const newWidget = {
                    id: `widget_${Date.now()}`,
                    type: widgetType,
                    title: `${widgetType.charAt(0).toUpperCase() + widgetType.slice(1)} Widget`,
                    position: { x: 0, y: this.state.widgets.length },
                    size: { w: 1, h: 1 },
                    visible: true
                };
                this.state.widgets.push(newWidget);
                break;
                
            case 'remove':
                this.state.widgets = this.state.widgets.filter(w => 
                    w.id !== widgetType && w.type !== widgetType
                );
                break;
                
            case 'move':
                const widgetToMove = this.state.widgets.find(w => 
                    w.id === widgetType || w.type === widgetType
                );
                if (widgetToMove && options) {
                    widgetToMove.position = options;
                }
                break;
                
            case 'resize':
                const widgetToResize = this.state.widgets.find(w => 
                    w.id === widgetType || w.type === widgetType
                );
                if (widgetToResize && options) {
                    widgetToResize.size = options;
                }
                break;
        }

        this._notify();
        this._updateUI();
    }

    /**
     * Set chart type
     * @param {string} chartType - Chart type
     */
    setChartType(chartType) {
        this.state.chartType = chartType;
        this._notify();
        this._updateUI();
    }

    /**
     * Set time range
     * @param {object} timeRange - Time range configuration
     */
    setTimeRange(timeRange) {
        this.state.timeRange = timeRange;
        this._notify();
        
        // Refetch data with new time range
        this.refresh();
    }

    /**
     * Show help
     */
    showHelp() {
        // Trigger help modal or view
        if (typeof document !== 'undefined') {
            const helpModal = document.getElementById('help-modal');
            if (helpModal) {
                helpModal.classList.add('visible');
            }
        }
    }

    /**
     * Search data
     * @param {string} term - Search term
     */
    search(term) {
        this.state.searchTerm = term;
        
        if (!term) {
            this.state.filteredData = [...this.state.data];
        } else {
            const normalizedTerm = term.toLowerCase();
            this.state.filteredData = this.state.data.filter(item =>
                Object.values(item).some(val =>
                    String(val).toLowerCase().includes(normalizedTerm)
                )
            );
        }

        this._notify();
        this._updateUI();
    }

    /**
     * Compare items
     * @param {array} items - Items to compare
     */
    compare(items) {
        // Set comparison mode
        this.state.comparisonItems = items;
        this._notify();
        this._updateUI();
    }

    /**
     * Export data
     * @param {string} format - Export format
     */
    async exportData(format) {
        const data = this.state.filteredData.length > 0 ? this.state.filteredData : this.state.data;

        switch (format) {
            case 'csv':
                this._exportCSV(data);
                break;
            case 'excel':
                this._exportExcel(data);
                break;
            case 'pdf':
                this._exportPDF(data);
                break;
            case 'png':
            case 'jpg':
                this._exportImage(format);
                break;
            default:
                console.warn('Export format not supported:', format);
        }
    }

    /**
     * Export as CSV
     * @private
     */
    _exportCSV(data) {
        if (!data.length) return;

        const headers = Object.keys(data[0]);
        const csvContent = [
            headers.join(','),
            ...data.map(row => headers.map(h => `"${row[h]}"`).join(','))
        ].join('\n');

        this._downloadFile(csvContent, 'dashboard-export.csv', 'text/csv');
    }

    /**
     * Export as Excel (CSV with different extension for simplicity)
     * @private
     */
    _exportExcel(data) {
        // For a full Excel implementation, use a library like xlsx
        this._exportCSV(data);
    }

    /**
     * Export as PDF (simplified - would need a library like jsPDF)
     * @private
     */
    _exportPDF(data) {
        // Trigger print dialog as a simple PDF solution
        if (typeof window !== 'undefined') {
            window.print();
        }
    }

    /**
     * Export as image
     * @private
     */
    _exportImage(format) {
        // Would need html2canvas or similar library
        console.log(`Image export to ${format} - requires additional library`);
    }

    /**
     * Download file helper
     * @private
     */
    _downloadFile(content, filename, mimeType) {
        if (typeof document === 'undefined') return;

        const blob = new Blob([content], { type: mimeType });
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = filename;
        link.click();
        URL.revokeObjectURL(url);
    }

    /**
     * Update UI elements
     * @private
     */
    _updateUI() {
        if (typeof document === 'undefined') return;

        // Update data display
        const dataContainer = document.getElementById('data-container');
        if (dataContainer) {
            this._renderDataGrid(dataContainer);
        }

        // Update chart
        const chartContainer = document.getElementById('chart-container');
        if (chartContainer) {
            this._renderChart(chartContainer);
        }

        // Update widgets
        this._renderWidgets();

        // Update status bar
        this._updateStatusBar();
    }

    /**
     * Render data grid
     * @private
     */
    _renderDataGrid(container) {
        const data = this.state.filteredData;
        
        if (!data.length) {
            container.innerHTML = '<p class="no-data">No data to display</p>';
            return;
        }

        const html = data.map(item => `
            <div class="data-item ${item.completed ? 'completed' : ''}">
                <span class="item-id">#${item.id}</span>
                <span class="item-title">${item.title}</span>
                <span class="item-category badge-${item.category.toLowerCase()}">${item.category}</span>
                <span class="item-status">${item.completed ? '✓' : '○'}</span>
            </div>
        `).join('');

        container.innerHTML = html;
    }

    /**
     * Render chart (simplified - would use Chart.js or similar)
     * @private
     */
    _renderChart(container) {
        const data = this.state.filteredData;
        
        // Group data by category for chart
        const categories = {};
        data.forEach(item => {
            categories[item.category] = (categories[item.category] || 0) + 1;
        });

        // Simple text-based chart representation
        const maxCount = Math.max(...Object.values(categories), 1);
        const chartHtml = Object.entries(categories).map(([cat, count]) => {
            const width = (count / maxCount) * 100;
            return `
                <div class="chart-bar">
                    <span class="chart-label">${cat}</span>
                    <div class="chart-bar-fill" style="width: ${width}%">${count}</div>
                </div>
            `;
        }).join('');

        container.innerHTML = `
            <div class="chart-${this.state.chartType}">
                ${chartHtml}
            </div>
        `;
    }

    /**
     * Render widgets
     * @private
     */
    _renderWidgets() {
        const widgetContainer = document.getElementById('widget-container');
        if (!widgetContainer) return;

        const visibleWidgets = this.state.widgets.filter(w => w.visible);
        
        widgetContainer.innerHTML = visibleWidgets.map(widget => `
            <div class="widget widget-${widget.type}" 
                 id="${widget.id}"
                 style="grid-column: span ${widget.size.w}; grid-row: span ${widget.size.h}">
                <div class="widget-header">
                    <h3>${widget.title}</h3>
                </div>
                <div class="widget-content">
                    ${this._getWidgetContent(widget)}
                </div>
            </div>
        `).join('');
    }

    /**
     * Get widget content
     * @private
     */
    _getWidgetContent(widget) {
        switch (widget.type) {
            case 'statistics':
                return `
                    <div class="stat-grid">
                        <div class="stat-item">
                            <span class="stat-value">${this.state.data.length}</span>
                            <span class="stat-label">Total Items</span>
                        </div>
                        <div class="stat-item">
                            <span class="stat-value">${this.state.data.filter(d => d.completed).length}</span>
                            <span class="stat-label">Completed</span>
                        </div>
                        <div class="stat-item">
                            <span class="stat-value">${this.state.filteredData.length}</span>
                            <span class="stat-label">Filtered</span>
                        </div>
                    </div>
                `;
            case 'chart':
                return '<div id="chart-container"></div>';
            case 'list':
                return `
                    <ul class="activity-list">
                        ${this.state.data.slice(0, 5).map(item => 
                            `<li>${item.title.substring(0, 30)}...</li>`
                        ).join('')}
                    </ul>
                `;
            case 'tasks':
                return `
                    <ul class="task-list">
                        ${this.state.data.filter(d => !d.completed).slice(0, 3).map(item =>
                            `<li><input type="checkbox"> ${item.title.substring(0, 25)}...</li>`
                        ).join('')}
                    </ul>
                `;
            default:
                return '<p>Widget content</p>';
        }
    }

    /**
     * Update status bar
     * @private
     */
    _updateStatusBar() {
        const statusBar = document.getElementById('status-bar');
        if (!statusBar) return;

        statusBar.innerHTML = `
            <span class="status-item">View: ${this.state.currentView}</span>
            <span class="status-item">Items: ${this.state.filteredData.length}/${this.state.data.length}</span>
            <span class="status-item">Zoom: ${this.state.zoomLevel}%</span>
            <span class="status-item">Theme: ${this.state.theme}</span>
            ${this.state.lastUpdated ? `<span class="status-item">Updated: ${new Date(this.state.lastUpdated).toLocaleTimeString()}</span>` : ''}
        `;
    }
}

// Singleton instance
const dashboard = new Dashboard();

export { Dashboard, dashboard };
