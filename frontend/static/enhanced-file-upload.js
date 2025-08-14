// enhanced-file-upload.js - Enhanced file upload and progress visualization

document.addEventListener('DOMContentLoaded', function() {
    // Get references to DOM elements
    const fileInput = document.getElementById('fileInput');
    const uploadArea = document.getElementById('uploadArea');
    const analyzeBtn = document.getElementById('analyzeBtn');
    const loadingOverlay = document.getElementById('loadingOverlay');
    
    if (!fileInput || !uploadArea) {
        console.error('File upload elements not found');
        return;
    }
    
    // Initialize file upload functionality
    initFileUpload();
    
    // Initialize loading step animation
    initLoadingSteps();
    
    // Initialize custom alerts
    initCustomAlerts();
    
    function initFileUpload() {
        // Add click handler to upload area
        uploadArea.addEventListener('click', () => {
            fileInput.click();
        });
        
        // Add file change handler
        fileInput.addEventListener('change', (e) => {
            if (e.target.files && e.target.files.length > 0) {
                validateAndUpdateFileUpload(e.target.files[0]);
            }
        });
        
        // Add drag and drop handlers
        uploadArea.addEventListener('dragover', (e) => {
            e.preventDefault();
            e.stopPropagation();
            uploadArea.classList.add('dragover');
        });
        
        uploadArea.addEventListener('dragleave', (e) => {
            e.preventDefault();
            e.stopPropagation();
            uploadArea.classList.remove('dragover');
        });
        
        uploadArea.addEventListener('drop', (e) => {
            e.preventDefault();
            e.stopPropagation();
            uploadArea.classList.remove('dragover');
            
            const files = e.dataTransfer.files;
            if (files.length > 0) {
                fileInput.files = files; // Update the file input
                validateAndUpdateFileUpload(files[0]);
            }
        });
    }
    
    function validateAndUpdateFileUpload(file) {
        // Check file type
        const validTypes = ['.jpg', '.jpeg', '.png', '.pdf', '.txt'];
        const fileExt = file.name.substring(file.name.lastIndexOf('.')).toLowerCase();
        
        // Validate file type
        if (!validTypes.some(type => fileExt.endsWith(type))) {
            showCustomAlert(`Invalid file type. Supported formats: ${validTypes.join(', ')}`, 'error');
            resetFileInput();
            return;
        }
        
        // Check file size (max 5MB)
        const maxSize = 5 * 1024 * 1024; // 5MB
        if (file.size > maxSize) {
            showCustomAlert('File is too large. Maximum size is 5MB.', 'error');
            resetFileInput();
            return;
        }
        
        // Update upload area with file details
        updateUploadAreaWithFileInfo(file);
        
        // Show success message
        showCustomAlert('File uploaded successfully!', 'success');
        
        // Log for debugging
        console.log(`File selected: ${file.name}, size: ${formatFileSize(file.size)}, type: ${file.type}`);
    }
    
    function resetFileInput() {
        fileInput.value = '';
        const uploadContent = uploadArea.querySelector('.upload-content');
        if (uploadContent) {
            uploadArea.innerHTML = `
                <input type="file" id="fileInput" name="file" accept=".jpg,.jpeg,.png,.pdf,.txt" style="display: none;">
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
            // Re-attach event listener to new fileInput
            document.getElementById('fileInput').addEventListener('change', (e) => {
                if (e.target.files && e.target.files.length > 0) {
                    validateAndUpdateFileUpload(e.target.files[0]);
                }
            });
        }
    }
    
    function updateUploadAreaWithFileInfo(file) {
        const fileName = file.name;
        const fileSize = formatFileSize(file.size);
        const fileExt = fileName.substring(fileName.lastIndexOf('.')).toLowerCase();
        
        let fileIcon = 'fa-file-alt';
        if (['.jpg', '.jpeg', '.png'].includes(fileExt)) fileIcon = 'fa-file-image';
        else if (fileExt === '.pdf') fileIcon = 'fa-file-pdf';
        else if (fileExt === '.txt') fileIcon = 'fa-file-alt';
        
        uploadArea.innerHTML = `
            <input type="file" id="fileInput" name="file" accept=".jpg,.jpeg,.png,.pdf,.txt" style="display: none;">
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
                <p class="change-file">
                    <i class="fas fa-sync-alt"></i> Change file
                </p>
            </div>
        `;
        
        // Re-attach event listeners
        document.getElementById('fileInput').addEventListener('change', (e) => {
            if (e.target.files && e.target.files.length > 0) {
                validateAndUpdateFileUpload(e.target.files[0]);
            }
        });
        
        // Add event listener to the "Change file" link
        const changeFileLink = uploadArea.querySelector('.change-file');
        if (changeFileLink) {
            changeFileLink.addEventListener('click', (e) => {
                e.stopPropagation(); // Prevent event bubbling
                document.getElementById('fileInput').click();
            });
        }
    }
    
    function formatFileSize(bytes) {
        if (bytes < 1024) return bytes + ' bytes';
        else if (bytes < 1048576) return (bytes / 1024).toFixed(1) + ' KB';
        else return (bytes / 1048576).toFixed(1) + ' MB';
    }
    
    function initLoadingSteps() {
        // Make sure loading overlay is hidden initially
        if (loadingOverlay && !loadingOverlay.classList.contains('hidden')) {
            loadingOverlay.classList.add('hidden');
        }
        
        // Add a hook to the analyze button if it exists
        if (analyzeBtn) {
            // Check if button already has a click handler
            if (!analyzeBtn.getAttribute('data-has-click-handler')) {
                analyzeBtn.setAttribute('data-has-click-handler', 'true');
                
                // Save original click handler if it exists
                const originalClickHandler = analyzeBtn.onclick;
                
                analyzeBtn.onclick = function(event) {
                    const fileInput = document.getElementById('fileInput');
                    const prescriptionText = document.getElementById('prescriptionText');
                    
                    // Basic validation
                    if ((!fileInput || !fileInput.files || fileInput.files.length === 0) && 
                        (!prescriptionText || !prescriptionText.value.trim())) {
                        showCustomAlert('Please upload a prescription file or enter prescription text', 'error');
                        return;
                    }
                    
                    const age = document.getElementById('age');
                    if (!age || !age.value) {
                        showCustomAlert('Age is required for safety analysis', 'error');
                        return;
                    }
                    
                    // Show loading overlay with steps
                    showLoadingOverlay();
                    
                    // Call original handler if it exists
                    if (typeof originalClickHandler === 'function') {
                        originalClickHandler.call(this, event);
                    }
                };
            }
        }
    }
    
    function showLoadingOverlay() {
        if (loadingOverlay) {
            // Reset steps
            document.querySelectorAll('.step').forEach(step => {
                step.classList.remove('active');
            });
            
            // Show overlay
            loadingOverlay.classList.remove('hidden');
            
            // Activate first step
            const step1 = document.getElementById('step1');
            if (step1) step1.classList.add('active');
            
            // Progress through steps with animation
            setTimeout(() => activateStep(2), 1200);
            setTimeout(() => activateStep(3), 2500);
            setTimeout(() => activateStep(4), 3800);
            setTimeout(() => activateStep(5), 5000);
        }
    }
    
    function activateStep(stepNumber) {
        const step = document.getElementById(`step${stepNumber}`);
        if (step) step.classList.add('active');
    }
    
    function initCustomAlerts() {
        // Only add if window.customAlert is not already defined
        if (typeof window.customAlert !== 'function') {
            window.customAlert = function(message, type = 'success') {
                // Remove any existing alerts
                const existingAlerts = document.querySelectorAll('.custom-alert');
                existingAlerts.forEach(alert => {
                    alert.classList.remove('show');
                    setTimeout(() => alert.remove(), 300);
                });
                
                // Create new alert
                const alertDiv = document.createElement('div');
                alertDiv.className = `custom-alert ${type}`;
                alertDiv.innerHTML = `
                    <div class="alert-icon">
                        <i class="fas fa-${type === 'success' ? 'check-circle' : 'exclamation-triangle'}"></i>
                    </div>
                    <div class="alert-message">${message}</div>
                    <button class="alert-close"><i class="fas fa-times"></i></button>
                `;
                document.body.appendChild(alertDiv);
                
                // Animate in
                setTimeout(() => alertDiv.classList.add('show'), 10);
                
                // Auto dismiss
                setTimeout(() => {
                    alertDiv.classList.remove('show');
                    setTimeout(() => alertDiv.remove(), 300);
                }, 5000);
                
                // Manual close
                alertDiv.querySelector('.alert-close').addEventListener('click', () => {
                    alertDiv.classList.remove('show');
                    setTimeout(() => alertDiv.remove(), 300);
                });
            };
        }
    }
    
    function showCustomAlert(message, type) {
        if (typeof window.customAlert === 'function') {
            window.customAlert(message, type);
        } else {
            // Fallback to alert if customAlert is not defined
            alert(message);
        }
    }
});
