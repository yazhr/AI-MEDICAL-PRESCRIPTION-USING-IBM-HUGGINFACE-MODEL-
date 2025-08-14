// analysis_stepwise.js - Script for the step-by-step prescription analysis page

class StepwiseAnalyzer {
    constructor() {
        this.currentStep = 1;
        this.currentReportId = null;
        this.analysisStarted = false;
        this.analysisCompleted = false;
        this.simulatedSteps = false;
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
        // Navigation buttons
        this.setupNavigationButtons();
        
        // File upload handling
        this.setupFileUpload();
        
        // Tab buttons
        this.setupTabButtons();
        
        // Email modal
        this.setupEmailModal();
        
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

    setupNavigationButtons() {
        // Step 1 -> Step 2
        const nextToStep2Btn = document.getElementById('nextToStep2');
        if (nextToStep2Btn) {
            nextToStep2Btn.addEventListener('click', () => {
                if (this.validateStep1()) {
                    this.goToStep(2);
                }
            });
        }

        // Step 2 -> Step 1
        const backToStep1Btn = document.getElementById('backToStep1');
        if (backToStep1Btn) {
            backToStep1Btn.addEventListener('click', () => {
                this.goToStep(1);
            });
        }

        // Step 2 -> Step 3
        const nextToStep3Btn = document.getElementById('nextToStep3');
        if (nextToStep3Btn) {
            nextToStep3Btn.addEventListener('click', () => {
                if (this.validateStep2()) {
                    this.goToStep(3);
                    this.startAnalysis();
                }
            });
        }

        // Step 3 -> Step 2
        const backToStep2Btn = document.getElementById('backToStep2');
        if (backToStep2Btn) {
            backToStep2Btn.addEventListener('click', () => {
                this.goToStep(2);
            });
        }

        // Step 3 -> Step 4
        const viewResultsBtn = document.getElementById('viewResults');
        if (viewResultsBtn) {
            viewResultsBtn.addEventListener('click', () => {
                this.goToStep(4);
            });
        }
        
        // Reset to Step 1
        const startNewAnalysisBtn = document.getElementById('startNewAnalysis');
        if (startNewAnalysisBtn) {
            startNewAnalysisBtn.addEventListener('click', () => {
                this.resetAnalysis();
            });
        }
        
        // Result action buttons
        const downloadBtn = document.getElementById('downloadBtn');
        if (downloadBtn) {
            downloadBtn.addEventListener('click', this.downloadReport.bind(this));
        }
        
        const emailBtn = document.getElementById('emailBtn');
        if (emailBtn) {
            emailBtn.addEventListener('click', this.showEmailModal.bind(this));
        }
    }

    setupFileUpload() {
        const fileInput = document.getElementById('fileInput');
        const uploadArea = document.getElementById('uploadArea');
        
        if (fileInput && uploadArea) {
            uploadArea.addEventListener('click', () => fileInput.click());
            fileInput.addEventListener('change', this.handleFileSelect.bind(this));
            
            // Drag and drop
            uploadArea.addEventListener('dragover', (e) => {
                e.preventDefault();
                uploadArea.classList.add('drag-over');
            });
            
            uploadArea.addEventListener('dragleave', () => {
                uploadArea.classList.remove('drag-over');
            });
            
            uploadArea.addEventListener('drop', (e) => {
                e.preventDefault();
                uploadArea.classList.remove('drag-over');
                
                if (e.dataTransfer.files.length) {
                    fileInput.files = e.dataTransfer.files;
                    this.updateUploadArea(e.dataTransfer.files[0].name);
                }
            });
        }
    }

    setupTabButtons() {
        const tabButtons = document.querySelectorAll('.tab-btn');
        tabButtons.forEach(button => {
            button.addEventListener('click', () => {
                const tabId = button.getAttribute('data-tab');
                this.switchTab(tabId);
            });
        });
    }

    setupEmailModal() {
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

    goToStep(stepNumber) {
        // Update current step
        this.currentStep = stepNumber;
        
        // Update step indicators
        document.querySelectorAll('.step').forEach((step, index) => {
            const stepNum = index + 1;
            
            if (stepNum < stepNumber) {
                step.classList.add('completed');
                step.classList.remove('active');
            } else if (stepNum === stepNumber) {
                step.classList.add('active');
                step.classList.remove('completed');
            } else {
                step.classList.remove('active', 'completed');
            }
        });
        
        // Show the corresponding step section
        document.querySelectorAll('.step-section').forEach((section, index) => {
            const sectionNum = index + 1;
            
            if (sectionNum === stepNumber) {
                section.classList.add('active');
            } else {
                section.classList.remove('active');
            }
        });
        
        // If going to step 4, make sure results are shown
        if (stepNumber === 4 && this.analysisCompleted) {
            this.revealViewResultsButton();
        }
        
        // Scroll to top
        window.scrollTo({ top: 0, behavior: 'smooth' });
    }

    validateStep1() {
        const fileInput = document.getElementById('fileInput');
        const prescriptionText = document.getElementById('prescriptionText').value.trim();
        
        if ((!fileInput || !fileInput.files || fileInput.files.length === 0) && !prescriptionText) {
            this.showErrorMessage('Please upload a prescription file or enter prescription text');
            return false;
        }
        
        return true;
    }

    validateStep2() {
        const age = document.getElementById('age').value.trim();
        
        if (!age) {
            this.showErrorMessage('Age is required for safety analysis');
            return false;
        }
        
        return true;
    }

    handleFileSelect(e) {
        const file = e.target.files[0];
        if (file) {
            this.updateUploadArea(file.name);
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

    async startAnalysis() {
        // Prevent multiple analysis starts
        if (this.analysisStarted) {
            return;
        }
        
        this.analysisStarted = true;
        this.analysisCompleted = false;
        
        // Show processing animation
        this.simulateProcessingSteps();
        
        try {
            // Collect form data
            const formData = new FormData();
            
            // Get file if selected
            const fileInput = document.getElementById('fileInput');
            if (fileInput && fileInput.files && fileInput.files[0]) {
                formData.append('file', fileInput.files[0]);
            }
            
            // Get form values
            const prescriptionText = document.getElementById('prescriptionText').value.trim();
            const age = document.getElementById('age').value.trim();
            const weight = document.getElementById('weight').value.trim();
            const allergies = document.getElementById('allergies').value.trim();
            const conditions = document.getElementById('conditions').value.trim();
            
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
                this.analysisCompleted = true;
                
                // Reveal the View Results button
                this.revealViewResultsButton();
            } else {
                throw new Error('Analysis failed');
            }
            
        } catch (error) {
            this.showErrorMessage(error.message);
            console.error('Error:', error);
            
            // Go back to step 2 on error
            setTimeout(() => {
                this.goToStep(2);
                this.analysisStarted = false;
            }, 1000);
        }
    }

    simulateProcessingSteps() {
        if (this.simulatedSteps) {
            return;
        }
        
        this.simulatedSteps = true;
        
        // Step 1 already completed in UI
        
        // Simulate step 2 completion after 1.5s
        setTimeout(() => {
            document.getElementById('process-step2').classList.add('completed');
            document.getElementById('process-step2').classList.remove('active');
            
            document.getElementById('process-step3').classList.add('active');
        }, 1500);
        
        // Simulate step 3 completion after 3s
        setTimeout(() => {
            document.getElementById('process-step3').classList.add('completed');
            document.getElementById('process-step3').classList.remove('active');
            
            document.getElementById('process-step4').classList.add('active');
        }, 3000);
        
        // Simulate step 4 completion after 4.5s
        setTimeout(() => {
            document.getElementById('process-step4').classList.add('completed');
            document.getElementById('process-step4').classList.remove('active');
            
            document.getElementById('process-step5').classList.add('active');
        }, 4500);
        
        // Simulate final step completion after 6s
        setTimeout(() => {
            document.getElementById('process-step5').classList.add('completed');
            document.getElementById('process-step5').classList.remove('active');
        }, 6000);
    }

    revealViewResultsButton() {
        const navigationDiv = document.getElementById('analysis-navigation');
        if (navigationDiv) {
            navigationDiv.classList.remove('hidden');
        }
    }

    displayResults(result) {
        // Set safety score based on interactions and recommendations
        const interactions = result.interactions || [];
        const dosageRecommendations = result.dosage_recommendations || [];
        const drugs = result.drug_info || [];
        
        let safetyScore, safetyClass, safetyMessage;
        
        // Calculate safety score
        if (interactions.length === 0 && dosageRecommendations.every(r => r.age_appropriate)) {
            safetyScore = '100%';
            safetyClass = 'safety-high';
            safetyMessage = 'All medications appear to be safe';
        } else if (interactions.some(i => i.severity?.toLowerCase().includes('high') || i.severity?.toLowerCase().includes('major'))) {
            safetyScore = '25%';
            safetyClass = 'safety-low';
            safetyMessage = 'Major interaction risks detected';
        } else if (interactions.length > 0 || dosageRecommendations.some(r => !r.age_appropriate)) {
            safetyScore = '60%';
            safetyClass = 'safety-medium';
            safetyMessage = 'Some concerns detected';
        } else {
            safetyScore = '85%';
            safetyClass = 'safety-high';
            safetyMessage = 'Minor concerns detected';
        }
        
        // Update summary section
        document.getElementById('safety-score').textContent = safetyScore;
        document.getElementById('safety-score').className = `summary-value ${safetyClass}`;
        document.getElementById('safety-message').textContent = safetyMessage;
        document.getElementById('interaction-count').textContent = interactions.length;
        document.getElementById('medication-count').textContent = drugs.length;
        
        // Display extracted text
        const extractedTextDiv = document.getElementById('extractedText');
        if (result.extracted_text) {
            extractedTextDiv.textContent = result.extracted_text;
        } else {
            extractedTextDiv.innerHTML = '<em>No text extracted</em>';
        }

        // Display drug information
        this.displayDrugInfo(drugs);

        // Display interactions
        this.displayInteractions(interactions);

        // Display dosage recommendations
        this.displayDosageRecommendations(dosageRecommendations);

        // Display alternatives
        this.displayAlternatives(result.alternatives || []);
    }

    displayDrugInfo(drugs) {
        const drugsListDiv = document.getElementById('drugsList');
        drugsListDiv.innerHTML = '';

        if (!drugs || drugs.length === 0) {
            drugsListDiv.innerHTML = '<div class="alert alert-warning"><i class="fas fa-exclamation-circle"></i><div>No drugs identified in the prescription. Please ensure the text is clear and contains medication information.</div></div>';
            return;
        }

        drugs.forEach(drug => {
            const drugCard = document.createElement('div');
            drugCard.className = 'drug-card';
            
            drugCard.innerHTML = `
                <div class="drug-name">${drug.name || 'Unknown Drug'}</div>
                <div class="drug-details">
                    <div class="drug-detail">
                        <strong>Dosage:</strong>
                        ${drug.dosage || 'Not specified'}
                    </div>
                    <div class="drug-detail">
                        <strong>Frequency:</strong>
                        ${drug.frequency || 'Not specified'}
                    </div>
                    <div class="drug-detail">
                        <strong>Confidence:</strong>
                        <span class="badge ${this.getConfidenceBadgeClass(drug.confidence)}">
                            ${drug.confidence ? (drug.confidence * 100).toFixed(0) + '%' : 'N/A'}
                        </span>
                    </div>
                </div>
            `;
            
            drugsListDiv.appendChild(drugCard);
        });
    }

    displayInteractions(interactions) {
        const container = document.getElementById('interactionsList');
        container.innerHTML = '';

        if (!interactions || interactions.length === 0) {
            container.innerHTML = '<div class="alert alert-success"><i class="fas fa-check-circle"></i><div>No significant drug interactions detected. The prescription appears to be safe from an interaction standpoint.</div></div>';
            return;
        }

        interactions.forEach(interaction => {
            const interactionEl = document.createElement('div');
            interactionEl.className = 'drug-card';
            
            const severityClass = this.getSeverityClass(interaction.severity);
            const severityIcon = severityClass === 'badge-high' ? 'exclamation-triangle' :
                               severityClass === 'badge-medium' ? 'exclamation-circle' : 'info-circle';
            
            interactionEl.innerHTML = `
                <div class="drug-name">
                    <i class="fas fa-${severityIcon}" style="margin-right: 8px;"></i>
                    ${interaction.drug1 || 'Drug 1'} + ${interaction.drug2 || 'Drug 2'}
                </div>
                <div class="drug-details">
                    <div class="drug-detail">
                        <strong>Severity:</strong>
                        <span class="badge ${severityClass}">
                            ${interaction.severity || 'Unknown'}
                        </span>
                    </div>
                    <div class="drug-detail">
                        <strong>Description:</strong>
                        ${interaction.description || 'No description available'}
                    </div>
                    <div class="drug-detail">
                        <strong>Recommendation:</strong>
                        ${interaction.recommendation || 'Consult healthcare provider'}
                    </div>
                </div>
            `;
            
            container.appendChild(interactionEl);
        });
    }

    displayDosageRecommendations(recommendations) {
        const container = document.getElementById('dosageRecommendations');
        container.innerHTML = '';

        if (!recommendations || recommendations.length === 0) {
            container.innerHTML = '<div class="alert alert-info"><i class="fas fa-info-circle"></i><div>No specific dosage recommendations available. The prescribed dosages appear appropriate for the patient\'s profile.</div></div>';
            return;
        }

        recommendations.forEach(rec => {
            const recEl = document.createElement('div');
            recEl.className = 'drug-card';
            
            recEl.innerHTML = `
                <div class="drug-name">
                    <i class="fas fa-syringe" style="margin-right: 8px;"></i>
                    ${rec.drug_name || 'Unknown Drug'}
                </div>
                <div class="drug-details">
                    <div class="drug-detail">
                        <strong>Current Dosage:</strong>
                        ${rec.current_dosage || 'Not specified'}
                    </div>
                    <div class="drug-detail">
                        <strong>Recommended:</strong>
                        ${rec.recommended_dosage || 'No recommendation'}
                    </div>
                    <div class="drug-detail">
                        <strong>Age Appropriate:</strong>
                        <span class="badge ${rec.age_appropriate ? 'badge-low' : 'badge-high'}">
                            ${rec.age_appropriate ? '✅ Yes' : '⚠️ Review Needed'}
                        </span>
                    </div>
                    <div class="drug-detail">
                        <strong>Notes:</strong>
                        ${rec.notes || 'No additional notes'}
                    </div>
                </div>
            `;
            
            container.appendChild(recEl);
        });
    }

    displayAlternatives(alternatives) {
        const container = document.getElementById('alternativesList');
        container.innerHTML = '';

        if (!alternatives || alternatives.length === 0) {
            container.innerHTML = '<div class="alert alert-info"><i class="fas fa-info-circle"></i><div>No alternative medications suggested. The current prescription appears appropriate.</div></div>';
            return;
        }

        alternatives.forEach(alt => {
            const altEl = document.createElement('div');
            altEl.className = 'drug-card';
            
            altEl.innerHTML = `
                <div class="drug-name">
                    <i class="fas fa-exchange-alt" style="margin-right: 8px;"></i>
                    Alternative to ${alt.original_drug || 'Unknown Drug'}
                </div>
                <div class="drug-details">
                    <div class="drug-detail">
                        <strong>Consider:</strong>
                        ${alt.alternative_drug || 'No alternative specified'}
                    </div>
                    <div class="drug-detail">
                        <strong>Reason:</strong>
                        ${alt.reason || 'No reason provided'}
                    </div>
                    ${alt.dosage ? `<div class="drug-detail"><strong>Dosage:</strong> ${alt.dosage}</div>` : ''}
                </div>
            `;
            
            container.appendChild(altEl);
        });
    }

    getConfidenceBadgeClass(confidence) {
        if (!confidence) return 'badge-medium';
        if (confidence >= 0.8) return 'badge-low'; // High confidence = green
        if (confidence >= 0.6) return 'badge-medium';
        return 'badge-high'; // Low confidence = red
    }

    getSeverityClass(severity) {
        if (!severity) return 'badge-medium';
        const sev = severity.toLowerCase();
        if (sev.includes('high') || sev.includes('major')) return 'badge-high';
        if (sev.includes('moderate') || sev.includes('medium')) return 'badge-medium';
        return 'badge-low';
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
        formData.append('report_id', this.currentReportId);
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

    resetAnalysis() {
        // Reset form fields
        document.getElementById('prescriptionText').value = '';
        document.getElementById('age').value = '';
        document.getElementById('weight').value = '';
        document.getElementById('allergies').value = '';
        document.getElementById('conditions').value = '';
        
        // Reset file upload
        document.getElementById('fileInput').value = '';
        const uploadArea = document.getElementById('uploadArea');
        uploadArea.innerHTML = `
            <div class="upload-content">
                <i class="fas fa-cloud-upload-alt upload-icon"></i>
                <h3>Drag & Drop or Click to Upload</h3>
                <p>Supports: JPG, PNG, PDF, TXT files</p>
                <div class="upload-formats">
                    <span class="format-tag">PDF</span>
                    <span class="format-tag">JPG</span>
                    <span class="format-tag">PNG</span>
                    <span class="format-tag">TXT</span>
                </div>
            </div>
        `;
        
        // Reset processing steps
        document.querySelectorAll('.processing-step').forEach(step => {
            step.classList.remove('active', 'completed');
        });
        document.getElementById('process-step1').classList.add('completed');
        document.getElementById('process-step2').classList.add('active');
        
        // Reset analysis state
        this.analysisStarted = false;
        this.analysisCompleted = false;
        this.simulatedSteps = false;
        this.currentReportId = null;
        
        // Hide navigation in step 3
        document.getElementById('analysis-navigation').classList.add('hidden');
        
        // Go to step 1
        this.goToStep(1);
    }

    showSuccessMessage(message) {
        this.showMessage(message, 'success');
    }

    showErrorMessage(message) {
        this.showMessage(message, 'error');
    }

    showMessage(message, type) {
        // Create message element
        const messageEl = document.createElement('div');
        messageEl.className = `alert alert-${type === 'success' ? 'success' : 'danger'} message-notification`;
        
        messageEl.innerHTML = `
            <i class="fas fa-${type === 'success' ? 'check-circle' : 'exclamation-circle'}"></i>
            <div>${message}</div>
        `;
        
        // Add to page
        document.body.appendChild(messageEl);
        
        // Animate in
        setTimeout(() => {
            messageEl.style.transform = 'translateX(0)';
        }, 10);
        
        // Auto remove
        setTimeout(() => {
            messageEl.style.transform = 'translateX(400px)';
            setTimeout(() => {
                messageEl.remove();
            }, 300);
        }, 5000);
    }
}

// Initialize the application
document.addEventListener('DOMContentLoaded', () => {
    new StepwiseAnalyzer();
    
    // Add message notification styles dynamically
    const style = document.createElement('style');
    style.innerHTML = `
        .message-notification {
            position: fixed;
            bottom: 20px;
            right: 20px;
            padding: 15px 20px;
            border-radius: 8px;
            box-shadow: 0 4px 12px rgba(0, 0, 0, 0.15);
            z-index: 9999;
            max-width: 350px;
            display: flex;
            align-items: flex-start;
            gap: 12px;
            transform: translateX(400px);
            transition: transform 0.3s ease;
        }
        
        .message-notification i {
            font-size: 24px;
        }
    `;
    document.head.appendChild(style);
});
