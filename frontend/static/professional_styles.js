// Script to handle professional UI enhancements and loading overlay functionality

document.addEventListener('DOMContentLoaded', function() {
    // Add links to the professional CSS
    const styleLink = document.createElement('link');
    styleLink.rel = 'stylesheet';
    styleLink.href = '/static/styles_professional_enhanced.css';
    document.head.appendChild(styleLink);
    
    // Add modern font links
    const fontLink = document.createElement('link');
    fontLink.rel = 'stylesheet';
    fontLink.href = 'https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&family=Montserrat:wght@500;600;700;800&display=swap';
    document.head.appendChild(fontLink);
    
    console.log('Professional styles applied successfully!');
});

// Global functions for handling the loading overlay
// These will be used by analysis.js and other scripts

// Function to show the analysis overlay with animated steps
window.showAnalysisOverlay = function() {
    // Create loading overlay with steps if it doesn't exist
    if (!document.getElementById('loadingOverlay')) {
        const loadingHtml = `
            <div id="loadingOverlay" class="loading-overlay">
                <div class="loading-container">
                    <div class="loading-spinner"></div>
                    <h3>Analyzing Your Prescription</h3>
                    <div class="progress-steps">
                        <div class="step active" id="step1">
                            <div class="step-icon"><i class="fas fa-file-medical"></i></div>
                            <div class="step-content">
                                <div class="step-title">Processing Text</div>
                                <div class="step-desc">Extracting text from your prescription</div>
                            </div>
                        </div>
                        <div class="step" id="step2">
                            <div class="step-icon"><i class="fas fa-brain"></i></div>
                            <div class="step-content">
                                <div class="step-title">AI Analysis</div>
                                <div class="step-desc">Identifying medications and dosages</div>
                            </div>
                        </div>
                        <div class="step" id="step3">
                            <div class="step-icon"><i class="fas fa-shield-alt"></i></div>
                            <div class="step-content">
                                <div class="step-title">Safety Check</div>
                                <div class="step-desc">Checking for interactions and warnings</div>
                            </div>
                        </div>
                        <div class="step" id="step4">
                            <div class="step-icon"><i class="fas fa-check-circle"></i></div>
                            <div class="step-content">
                                <div class="step-title">Finalizing</div>
                                <div class="step-desc">Generating your prescription report</div>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        `;
        
        // Add new overlay
        document.body.insertAdjacentHTML('beforeend', loadingHtml);
        
        // Animate steps
        setTimeout(() => window.activateAnalysisStep('step2'), 1200);
        setTimeout(() => window.activateAnalysisStep('step3'), 2400);
        setTimeout(() => window.activateAnalysisStep('step4'), 3600);
    }
};

// Function to hide the analysis overlay
window.hideAnalysisOverlay = function() {
    const overlay = document.getElementById('loadingOverlay');
    if (overlay) {
        overlay.remove();
    }
};

// Function to activate a specific step in the loading overlay
window.activateAnalysisStep = function(stepId) {
    const step = document.getElementById(stepId);
    if (step) {
        step.classList.add('active');
    }
};

// Function to update the progress message in the loading overlay
window.updateAnalysisProgressMessage = function(message) {
    const progressElement = document.querySelector('#loadingOverlay h3');
    if (progressElement) {
        progressElement.textContent = message;
    }
};
