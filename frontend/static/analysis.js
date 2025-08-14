// analysis.js - Script for the prescription analysis page

class DrugAnalyzer {
    constructor() {
        this.currentReportId = null;
        this.initializeEventListeners();
    }

    initializeEventListeners() {
        // Wait for DOM to be fully loaded
        if (document.readyState === 'loading') {
            document.addEventListener('DOMContentLoaded', () => {
                this.setupEventListeners();
            });
        } else {
            this.setupEventListeners();
        }
    }

    setupEventListeners() {
        // Analyze button
        const analyzeBtn = document.getElementById('analyzeBtn');
        if (analyzeBtn) {
            analyzeBtn.addEventListener('click', this.handleAnalyze.bind(this));
        }
        
        // File upload
        const fileInput = document.getElementById('fileInput');
        const uploadArea = document.getElementById('uploadArea');
        
        if (fileInput && uploadArea) {
            uploadArea.addEventListener('click', () => fileInput.click());
            fileInput.addEventListener('change', this.handleFileSelect.bind(this));
            
            // Drag and drop
            uploadArea.addEventListener('dragover', this.handleDragOver.bind(this));
            uploadArea.addEventListener('dragleave', this.handleDragLeave.bind(this));
            uploadArea.addEventListener('drop', this.handleDrop.bind(this));
        }
        
        // Action buttons
        const downloadBtn = document.getElementById('downloadBtn');
        const emailBtn = document.getElementById('emailBtn');
        
        if (downloadBtn) {
            downloadBtn.addEventListener('click', this.downloadReport.bind(this));
        }
        if (emailBtn) {
            emailBtn.addEventListener('click', this.showEmailModal.bind(this));
        }
        
        // Tab buttons
        const tabButtons = document.querySelectorAll('.tab-btn');
        tabButtons.forEach(button => {
            button.addEventListener('click', () => {
                const tabId = button.getAttribute('data-tab');
                this.switchTab(tabId);
            });
        });
        
        // Email modal
        const sendEmailBtn = document.getElementById('sendEmailBtn');
        const cancelEmailBtn = document.getElementById('cancelEmailBtn');
        const closeBtn = document.querySelector('.close');
        
        if (sendEmailBtn) {
            sendEmailBtn.addEventListener('click', this.sendEmail.bind(this));
        }
        if (cancelEmailBtn) {
            cancelEmailBtn.addEventListener('click', this.closeModal.bind(this));
        }
        if (closeBtn) {
            closeBtn.addEventListener('click', this.closeModal.bind(this));
        }
        
        // Modal close on outside click
        window.addEventListener('click', (e) => {
            if (e.target.id === 'emailModal') {
                this.closeModal();
            }
        });
        
        // Fetch user info
        this.loadUserInfo();
        
        // Logout button
        const logoutBtn = document.getElementById('logout-btn');
        if (logoutBtn) {
            logoutBtn.addEventListener('click', async () => {
                try {
                    await fetch('/api/auth/logout');
                    window.location.href = '/login';
                } catch (error) {
                    console.error('Error logging out:', error);
                }
            });
        }
    }

    async loadUserInfo() {
        try {
            const response = await fetch('/api/auth/user');
            if (response.ok) {
                const data = await response.json();
                document.getElementById('user-name').textContent = `Welcome, ${data.user.name}`;
            } else {
                window.location.href = '/login';
            }
        } catch (error) {
            console.error('Error fetching user info:', error);
            window.location.href = '/login';
        }
    }

    switchTab(tabId) {
        // Hide all tab panes
        document.querySelectorAll('.tab-pane').forEach(pane => {
            pane.classList.remove('active');
        });
        
        // Deactivate all tab buttons
        document.querySelectorAll('.tab-btn').forEach(btn => {
            btn.classList.remove('active');
        });
        
        // Activate selected tab and button
        document.getElementById(tabId).classList.add('active');
        document.querySelector(`[data-tab="${tabId}"]`).classList.add('active');
    }

    getInputValue(id) {
        const element = document.getElementById(id);
        return element ? element.value.trim() : '';
    }

    showLoadingState() {
        const analyzeBtn = document.getElementById('analyzeBtn');
        if (analyzeBtn) {
            analyzeBtn.disabled = true;
            analyzeBtn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Analyzing...';
        }
        
        // Use the global function to show analysis overlay
        if (typeof window.showAnalysisOverlay === 'function') {
            window.showAnalysisOverlay();
        }
    }

    hideLoadingState() {
        const analyzeBtn = document.getElementById('analyzeBtn');
        if (analyzeBtn) {
            analyzeBtn.disabled = false;
            analyzeBtn.innerHTML = '<i class="fas fa-search"></i> Analyze Prescription';
        }
        
        // Use the global function to hide analysis overlay
        if (typeof window.hideAnalysisOverlay === 'function') {
            window.hideAnalysisOverlay();
        }
    }

    async handleAnalyze() {
        try {
            // Get form elements and values
            const fileInput = document.getElementById('fileInput');
            const prescriptionText = this.getInputValue('prescriptionText');
            const age = this.getInputValue('age');
            const weight = this.getInputValue('weight');
            const allergies = this.getInputValue('allergies');
            const conditions = this.getInputValue('conditions');
            
            // Check if we have either a file or text
            const hasValidFile = fileInput && fileInput.files && fileInput.files[0];
            if (!prescriptionText.trim() && !hasValidFile) {
                this.showErrorMessage('Please upload a prescription file or enter prescription text');
                return;
            }
            
            // Check required fields
            if (!age) {
                this.showErrorMessage('Age is required for safety analysis');
                return;
            }
            
            // Show loading state - only after validation
            this.showLoadingState();
            
            // Collect form data
            const formData = new FormData();
            
            // Get file if selected
            let hasFile = false;
            if (hasValidFile) {
                const file = fileInput.files[0];
                formData.append('file', file);
                hasFile = true;
                console.log(`Adding file to request: ${file.name}, size: ${file.size} bytes, type: ${file.type}`);
            }
            
            // Validate required fields
            if (!age) {
                throw new Error('Age is required for safety analysis');
            }
            
            if (!prescriptionText.trim() && !hasFile) {
                throw new Error('Please upload a prescription file or enter prescription text');
            }
            
            // Append form data
            formData.append('prescription_text', prescriptionText);
            formData.append('age', age);
            formData.append('weight', weight || '');
            formData.append('allergies', allergies);
            formData.append('medical_conditions', conditions);
            
            console.log('Sending analysis request with data:', {
                hasFile: hasFile,
                hasText: prescriptionText.trim().length > 0,
                age: age,
                weight: weight || 'not provided',
                allergies: allergies || 'none',
                conditions: conditions || 'none'
            });
            
            // Update progress step
            this.updateProgressMessage('Sending data to server...');
            
            const response = await fetch('/process-prescription', {
                method: 'POST',
                body: formData
            });
            
            if (!response.ok) {
                const errorData = await response.json();
                throw new Error(errorData.detail || `Server error (${response.status}): Failed to process prescription`);
            }
            
            this.updateProgressMessage('Processing results...');
            
            const result = await response.json();
            
            if (result.success) {
                this.currentReportId = result.report_id;
                this.displayResults(result);
                
                // Show success message based on results
                if (hasFile) {
                    this.showSuccessMessage(`✅ Prescription analyzed successfully from uploaded file! ${result.drug_info.length} medications identified.`);
                } else {
                    this.showSuccessMessage(`✅ Prescription text analyzed successfully! ${result.drug_info.length} medications identified.`);
                }
                
                // Add a subtle highlighting animation to the results section
                const resultsSection = document.getElementById('resultsSection');
                resultsSection.classList.add('highlight-animation');
                setTimeout(() => {
                    resultsSection.classList.remove('highlight-animation');
                }, 1500);
            } else {
                throw new Error('Analysis failed: ' + (result.detail || 'Unknown error'));
            }
            
        } catch (error) {
            console.error('Analysis error:', error);
            this.showErrorMessage(error.message || 'An unexpected error occurred during analysis');
        } finally {
            // Hide loading state
            this.hideLoadingState();
        }
    }
    
    updateProgressMessage(message) {
        // Use the global function to update progress message
        if (typeof window.updateAnalysisProgressMessage === 'function') {
            window.updateAnalysisProgressMessage(message);
        }
    }

    // File upload and drag & drop handlers
    handleFileSelect(e) {
        const file = e.target.files[0];
        if (file) {
            this.validateAndUpdateFileUpload(file);
        }
    }

    handleDragOver(e) {
        e.preventDefault();
        e.stopPropagation();
        e.currentTarget.classList.add('dragover');
    }

    handleDragLeave(e) {
        e.preventDefault();
        e.stopPropagation();
        e.currentTarget.classList.remove('dragover');
    }

    handleDrop(e) {
        e.preventDefault();
        e.stopPropagation();
        e.currentTarget.classList.remove('dragover');
        
        const files = e.dataTransfer.files;
        if (files.length > 0) {
            const file = files[0];
            document.getElementById('fileInput').files = files;
            this.validateAndUpdateFileUpload(file);
        }
    }

    validateAndUpdateFileUpload(file) {
        // Check file type
        const validTypes = ['.jpg', '.jpeg', '.png', '.pdf', '.txt'];
        const fileType = file.name.substring(file.name.lastIndexOf('.')).toLowerCase();
        
        if (!validTypes.includes(fileType)) {
            this.showErrorMessage(`Invalid file type. Supported formats: ${validTypes.join(', ')}`);
            return;
        }
        
        // Check file size (max 5MB)
        const maxSize = 5 * 1024 * 1024; // 5MB
        if (file.size > maxSize) {
            this.showErrorMessage('File is too large. Maximum size is 5MB.');
            return;
        }
        
        // Update upload area with file details
        this.updateUploadArea(file);
        
        // Show message
        if (fileType === '.pdf' || fileType === '.jpg' || fileType === '.jpeg' || fileType === '.png') {
            this.showSuccessMessage('File uploaded successfully! OCR will extract text from your prescription.');
        } else {
            this.showSuccessMessage('File uploaded successfully!');
        }
    }

    updateUploadArea(file) {
        const uploadArea = document.getElementById('uploadArea');
        const fileName = file.name;
        const fileSize = this.formatFileSize(file.size);
        const fileType = fileName.substring(fileName.lastIndexOf('.')).toLowerCase();
        
        let fileIcon = 'fa-file-alt';
        if (['.jpg', '.jpeg', '.png'].includes(fileType)) fileIcon = 'fa-file-image';
        else if (fileType === '.pdf') fileIcon = 'fa-file-pdf';
        else if (fileType === '.txt') fileIcon = 'fa-file-alt';
        
        uploadArea.innerHTML = `
            <div class="upload-content">
                <i class="fas fa-check-circle upload-icon" style="color: var(--success-color);"></i>
                <h3>File Selected Successfully</h3>
                <div class="file-info">
                    <div class="file-icon"><i class="fas ${fileIcon}"></i></div>
                    <div class="file-details">
                        <div class="file-name">${fileName}</div>
                        <div class="file-size">${fileSize}</div>
                    </div>
                </div>
                <p style="color: var(--primary-color); margin-top: 1rem; cursor: pointer;" class="change-file">
                    <i class="fas fa-sync-alt"></i> Change file
                </p>
            </div>
        `;
        
        // Add event listener to the "Change file" link
        const changeFileLink = uploadArea.querySelector('.change-file');
        if (changeFileLink) {
            changeFileLink.addEventListener('click', (e) => {
                e.stopPropagation(); // Prevent event bubbling
                document.getElementById('fileInput').click();
            });
        }
    }
    
    formatFileSize(bytes) {
        if (bytes < 1024) return bytes + ' bytes';
        else if (bytes < 1048576) return (bytes / 1024).toFixed(1) + ' KB';
        else return (bytes / 1048576).toFixed(1) + ' MB';
    }

    displayResults(result) {
        // Show results section
        const resultsSection = document.getElementById('resultsSection');
        resultsSection.classList.remove('hidden');
        
        // Scroll to results
        resultsSection.scrollIntoView({ 
            behavior: 'smooth' 
        });

        // Display extracted text
        const extractedTextDiv = document.getElementById('extractedText');
        if (result.extracted_text) {
            extractedTextDiv.innerHTML = `<strong>Extracted Text:</strong><br>${result.extracted_text}`;
        } else {
            extractedTextDiv.innerHTML = '<em>No text extracted</em>';
        }

        // Display drug information
        this.displayDrugInfo(result.drug_info || []);

        // Display interactions
        this.displayInteractions(result.interactions || []);

        // Display dosage recommendations
        this.displayDosageRecommendations(result.dosage_recommendations || []);

        // Display alternatives
        this.displayAlternatives(result.alternatives || []);
    }

    displayDrugInfo(drugs) {
        const drugsListDiv = document.getElementById('drugsList');
        drugsListDiv.innerHTML = '';

        if (!drugs || drugs.length === 0) {
            drugsListDiv.innerHTML = '<p class="alert alert-warning">No drugs identified in the prescription</p>';
            return;
        }

        const drugsHtml = drugs.map(drug => `
            <div class="drug-card">
                <div class="drug-name">${drug.name || 'Unknown Drug'}</div>
                <div class="drug-details">
                    <div class="drug-detail"><strong>Dosage:</strong> ${drug.dosage || 'Not specified'}</div>
                    <div class="drug-detail"><strong>Frequency:</strong> ${drug.frequency || 'Not specified'}</div>
                    
                    <div class="drug-detail">
                        <strong>Confidence:</strong> 
                        <span class="badge ${this.getConfidenceBadgeClass(drug.confidence)}">
                            ${drug.confidence ? (drug.confidence * 100).toFixed(0) + '%' : 'N/A'}
                        </span>
                    </div>
                </div>
            </div>
        `).join('');

        drugsListDiv.innerHTML = drugsHtml;
    }

    displayInteractions(interactions) {
        const container = document.getElementById('interactionsList');
        container.innerHTML = '';

        if (!interactions || interactions.length === 0) {
            container.innerHTML = '<div class="alert alert-success">✅ No significant drug interactions detected</div>';
            return;
        }

        const interactionsHtml = interactions.map(interaction => `
            <div class="alert alert-${this.getSeverityClass(interaction.severity)}">
                <h4>⚠️ ${interaction.drug1 || 'Drug 1'} + ${interaction.drug2 || 'Drug 2'}</h4>
                <p><strong>Severity:</strong> ${interaction.severity || 'Unknown'}</p>
                <p><strong>Description:</strong> ${interaction.description || 'No description available'}</p>
                <p><strong>Recommendation:</strong> ${interaction.recommendation || 'Consult healthcare provider'}</p>
            </div>
        `).join('');

        container.innerHTML = interactionsHtml;
    }

    displayDosageRecommendations(recommendations) {
        const container = document.getElementById('dosageRecommendations');
        container.innerHTML = '';

        if (!recommendations || recommendations.length === 0) {
            container.innerHTML = '<div class="alert alert-info">No specific dosage recommendations available</div>';
            return;
        }

        const recommendationsHtml = recommendations.map(rec => `
            <div class="drug-card">
                <div class="drug-name">💊 ${rec.drug_name || 'Unknown Drug'}</div>
                <div class="drug-details">
                    <div class="drug-detail"><strong>Current Dosage:</strong> ${rec.current_dosage || 'Not specified'}</div>
                    <div class="drug-detail"><strong>Recommended:</strong> ${rec.recommended_dosage || 'No recommendation'}</div>
                    <div class="drug-detail"><strong>Age Appropriate:</strong> 
                        <span class="badge ${rec.age_appropriate ? 'badge-low' : 'badge-high'}">
                            ${rec.age_appropriate ? '✅ Yes' : '⚠️ Review Needed'}
                        </span>
                    </div>
                    <div class="drug-detail"><strong>Notes:</strong> ${rec.notes || 'No additional notes'}</div>
                </div>
            </div>
        `).join('');

        container.innerHTML = recommendationsHtml;
    }

    displayAlternatives(alternatives) {
        const container = document.getElementById('alternativesList');
        container.innerHTML = '';

        if (!alternatives || alternatives.length === 0) {
            container.innerHTML = '<div class="alert alert-info">No alternative medications suggested</div>';
            return;
        }

        const alternativesHtml = alternatives.map(alt => `
            <div class="drug-card">
                <div class="drug-name">🔄 Alternative to ${alt.original_drug || 'Unknown Drug'}</div>
                <div class="drug-details">
                    <div class="drug-detail"><strong>Consider:</strong> ${alt.alternative_drug || 'No alternative specified'}</div>
                    <div class="drug-detail"><strong>Reason:</strong> ${alt.reason || 'No reason provided'}</div>
                    ${alt.dosage ? `<div class="drug-detail"><strong>Dosage:</strong> ${alt.dosage}</div>` : ''}
                </div>
            </div>
        `).join('');

        container.innerHTML = alternativesHtml;
    }

    getConfidenceBadgeClass(confidence) {
        if (!confidence) return 'badge-low';
        if (confidence >= 0.8) return 'badge-low'; // High confidence = green
        if (confidence >= 0.6) return 'badge-medium';
        return 'badge-high'; // Low confidence = red
    }

    getSeverityClass(severity) {
        if (!severity) return 'warning';
        const sev = severity.toLowerCase();
        if (sev.includes('high') || sev.includes('major')) return 'danger';
        if (sev.includes('moderate') || sev.includes('medium')) return 'warning';
        return 'info';
    }

    async downloadReport() {
        if (!this.currentReportId) {
            this.showErrorMessage('No report available to download');
            return;
        }

        try {
            const response = await fetch(`/download-report/${this.currentReportId}`);
            
            if (!response.ok) {
                throw new Error('Failed to download report');
            }

            const blob = await response.blob();
            const url = window.URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = `drug_analysis_report_${this.currentReportId}.pdf`;
            document.body.appendChild(a);
            a.click();
            window.URL.revokeObjectURL(url);
            document.body.removeChild(a);

            this.showSuccessMessage('Report downloaded successfully!');

        } catch (error) {
            this.showErrorMessage('Failed to download report: ' + error.message);
        }
    }

    showEmailModal() {
        if (!this.currentReportId) {
            this.showErrorMessage('No report available to email');
            return;
        }
        document.getElementById('emailModal').classList.remove('hidden');
    }

    closeModal() {
        document.getElementById('emailModal').classList.add('hidden');
        document.getElementById('emailAddress').value = '';
    }

    async sendEmail() {
        const email = document.getElementById('emailAddress').value;
        
        if (!email || !email.includes('@')) {
            this.showErrorMessage('Please enter a valid email address');
            return;
        }

        const formData = new FormData();
        formData.append('report_id', this.currentReportId || 'demo');
        formData.append('email', email);

        try {
            const response = await fetch('/email-report', {
                method: 'POST',
                body: formData
            });

            const result = await response.json();

            if (response.ok) {
                this.showSuccessMessage('Report sent successfully to ' + email);
                this.closeModal();
            } else {
                throw new Error(result.detail || 'Failed to send email');
            }

        } catch (error) {
            this.showErrorMessage('Failed to send email: ' + error.message);
        }
    }

    showSuccessMessage(message) {
        this.showMessage(message, 'success');
    }

    showErrorMessage(message) {
        this.showMessage(message, 'error');
    }

    showMessage(message, type) {
        // Remove existing messages
        const existingMessages = document.querySelectorAll('.success-message, .error-message');
        existingMessages.forEach(msg => msg.remove());

        // Create new message
        const messageDiv = document.createElement('div');
        messageDiv.className = `${type}-message`;
        messageDiv.innerHTML = `<i class="fas fa-${type === 'success' ? 'check-circle' : 'exclamation-triangle'}"></i> ${message}`;

        // Insert at top of results section or main content
        const resultsSection = document.getElementById('resultsSection');
        if (!resultsSection.classList.contains('hidden')) {
            resultsSection.querySelector('.results-wrapper').insertBefore(messageDiv, resultsSection.querySelector('.results-wrapper').firstChild);
        } else {
            const mainContent = document.querySelector('.main-content');
            mainContent.insertBefore(messageDiv, mainContent.querySelector('.content-wrapper'));
        }

        // Auto-remove after 5 seconds
        setTimeout(() => {
            messageDiv.remove();
        }, 5000);

        // Scroll to message
        messageDiv.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
}

// Initialize the application
document.addEventListener('DOMContentLoaded', () => {
    new DrugAnalyzer();
});
