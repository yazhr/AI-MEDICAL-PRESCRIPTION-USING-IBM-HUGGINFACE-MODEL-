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
        
        // Action buttons (these might not exist initially)
        const downloadBtn = document.getElementById('downloadBtn');
        const emailBtn = document.getElementById('emailBtn');
        
        if (downloadBtn) {
            downloadBtn.addEventListener('click', this.downloadReport.bind(this));
        }
        if (emailBtn) {
            emailBtn.addEventListener('click', this.showEmailModal.bind(this));
        }
        
        // Email modal buttons
        const sendEmailBtn = document.getElementById('sendEmailBtn');
        const cancelEmailBtn = document.getElementById('cancelEmailBtn');
        
        if (sendEmailBtn) {
            sendEmailBtn.addEventListener('click', this.sendEmail.bind(this));
        }
        if (cancelEmailBtn) {
            cancelEmailBtn.addEventListener('click', this.closeModal.bind(this));
        }
        
        // Modal close on outside click
        window.addEventListener('click', (e) => {
            if (e.target.id === 'emailModal') {
                this.closeModal();
            }
        });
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
        
        // Show progress steps
        this.showProgressSteps();
    }

    hideLoadingState() {
        const analyzeBtn = document.getElementById('analyzeBtn');
        if (analyzeBtn) {
            analyzeBtn.disabled = false;
            analyzeBtn.innerHTML = '<i class="fas fa-search"></i> Analyze Prescription';
        }
        
        // Hide progress steps
        this.hideProgressSteps();
    }

    showProgressSteps() {
        // Create and show loading overlay with steps
        const loadingHtml = `
            <div id="loadingOverlay" class="loading-overlay">
                <div class="loading-container">
                    <div class="loading-spinner"></div>
                    <h3>Analyzing Your Prescription</h3>
                    <div class="progress-steps">
                        <div class="step active" id="step1">
                            <i class="fas fa-file-text"></i>
                            <span>Processing Text</span>
                        </div>
                        <div class="step" id="step2">
                            <i class="fas fa-brain"></i>
                            <span>AI Analysis</span>
                        </div>
                        <div class="step" id="step3">
                            <i class="fas fa-shield-alt"></i>
                            <span>Safety Check</span>
                        </div>
                        <div class="step" id="step4">
                            <i class="fas fa-check-circle"></i>
                            <span>Generating Report</span>
                        </div>
                    </div>
                </div>
            </div>
        `;
        
        // Remove existing overlay
        const existing = document.getElementById('loadingOverlay');
        if (existing) {
            existing.remove();
        }
        
        // Add new overlay
        document.body.insertAdjacentHTML('beforeend', loadingHtml);
        
        // Animate steps
        setTimeout(() => this.activateStep('step2'), 1000);
        setTimeout(() => this.activateStep('step3'), 2000);
        setTimeout(() => this.activateStep('step4'), 3000);
    }

    hideProgressSteps() {
        const overlay = document.getElementById('loadingOverlay');
        if (overlay) {
            overlay.remove();
        }
    }

    activateStep(stepId) {
        const step = document.getElementById(stepId);
        if (step) {
            step.classList.add('active');
        }
    }

    async handleAnalyze() {
        try {
            // Show loading state
            this.showLoadingState();
            
            // Collect form data
            const formData = new FormData();
            
            // Get file if selected
            const fileInput = document.getElementById('fileInput');
            if (fileInput && fileInput.files && fileInput.files[0]) {
                formData.append('file', fileInput.files[0]);
            }
            
            // Get form values safely
            const prescriptionText = this.getInputValue('prescriptionText');
            const age = this.getInputValue('age');
            const weight = this.getInputValue('weight');
            const allergies = this.getInputValue('allergies');
            const conditions = this.getInputValue('conditions');
            
            // Validate required fields
            if (!age) {
                throw new Error('Age is required for safety analysis');
            }
            
            if (!prescriptionText.trim() && (!fileInput || !fileInput.files || !fileInput.files[0])) {
                throw new Error('Please upload a prescription file or enter prescription text');
            }
            
            // Append form data
            formData.append('prescription_text', prescriptionText);
            formData.append('age', age);
            formData.append('weight', weight || '');
            formData.append('allergies', allergies);
            formData.append('medical_conditions', conditions);
            
            const response = await fetch('/process-prescription', {
                method: 'POST',
                body: formData
            });
            
            if (!response.ok) {
                const errorData = await response.json();
                throw new Error(errorData.detail || 'Failed to process prescription');
            }
            
            const result = await response.json();
            
            if (result.success) {
                this.currentReportId = result.report_id;
                this.displayResults(result);
                this.showSuccessMessage('✅ Prescription analyzed successfully! Scroll down to view results.');
            } else {
                throw new Error('Analysis failed');
            }
            
        } catch (error) {
            this.showErrorMessage(error.message);
            console.error('Error:', error);
        } finally {
            // Hide loading state
            this.hideLoadingState();
        }
    }

    handleFileSelect(e) {
        const file = e.target.files[0];
        if (file) {
            this.updateUploadArea(file.name);
        }
    }

    handleDragOver(e) {
        e.preventDefault();
        e.currentTarget.classList.add('dragover');
    }

    handleDragLeave(e) {
        e.currentTarget.classList.remove('dragover');
    }

    handleDrop(e) {
        e.preventDefault();
        e.currentTarget.classList.remove('dragover');
        
        const files = e.dataTransfer.files;
        if (files.length > 0) {
            document.getElementById('fileInput').files = files;
            this.updateUploadArea(files[0].name);
        }
    }

    updateUploadArea(fileName) {
        const uploadArea = document.getElementById('uploadArea');
        uploadArea.innerHTML = `
            <div class="upload-content">
                <i class="fas fa-check-circle upload-icon" style="color: var(--success-color);"></i>
                <h3>File Selected Successfully</h3>
                <p><strong>${fileName}</strong></p>
                <p style="color: var(--success-color); margin-top: 1rem;">Click to change file</p>
            </div>
        `;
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
            mainContent.insertBefore(messageDiv, mainContent.firstChild);
        }

        // Auto-remove after 5 seconds
        setTimeout(() => {
            messageDiv.remove();
        }, 5000);

        // Scroll to message
        messageDiv.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
}

// Initialize the application when DOM is loaded
document.addEventListener('DOMContentLoaded', () => {
    new DrugAnalyzer();
});
