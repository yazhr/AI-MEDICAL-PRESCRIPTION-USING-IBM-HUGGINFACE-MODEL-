// profile.js - Script for the user profile page

document.addEventListener('DOMContentLoaded', () => {
    loadUserInfo();
    setupChipFunctionality('allergies-container', 'allergy-input', 'add-allergy-btn');
    setupChipFunctionality('conditions-container', 'condition-input', 'add-condition-btn');
    setupEventListeners();
    setupProfileImageUpload();
    setupPasswordStrengthMeter();
});

// Fetch user info and populate profile
async function loadUserInfo() {
    try {
        showLoadingState(true, 'Loading profile...');
        
        // First, get basic user info
        const userResponse = await fetch('/api/auth/user');
        if (!userResponse.ok) {
            // If not authenticated, redirect to login
            window.location.href = '/login';
            return;
        }
        
        const userData = await userResponse.json();
        
        // Update header welcome message
        document.getElementById('user-name').textContent = `Welcome, ${userData.user.name}`;
        
        // Next, get detailed profile info
        const profileResponse = await fetch('/api/user/profile');
        if (!profileResponse.ok) {
            throw new Error('Failed to fetch profile data');
        }
        
        const profileData = await profileResponse.json();
        
        // Populate the profile form with the data
        if (profileData.success) {
            populateProfileData(profileData.profile);
        } else {
            throw new Error('Failed to retrieve profile data');
        }
    } catch (error) {
        console.error('Error fetching user info:', error);
        showError('Error loading profile information. Please try again.');
    } finally {
        showLoadingState(false);
    }
}

// Populate profile data in the form
function populateProfileData(userData) {
    // Set profile sidebar info
    document.getElementById('profile-name').textContent = `${userData.firstName} ${userData.lastName}`;
    document.getElementById('profile-email').textContent = userData.email;
    document.getElementById('member-since').textContent = userData.memberSince;
    document.getElementById('prescription-count').textContent = userData.prescriptionCount;
    document.getElementById('report-count').textContent = userData.reportCount;
    
    // Set form field values
    document.getElementById('first-name').value = userData.firstName;
    document.getElementById('last-name').value = userData.lastName;
    document.getElementById('email').value = userData.email;
    document.getElementById('phone').value = userData.phone;
    document.getElementById('dob').value = userData.dob;
    document.getElementById('gender').value = userData.gender;
    document.getElementById('notes').value = userData.notes;
    
    // Clear and repopulate allergies
    const allergiesContainer = document.getElementById('allergies-container');
    allergiesContainer.innerHTML = '';
    userData.allergies.forEach(allergy => {
        addChipToContainer(allergiesContainer, allergy);
    });
    
    // Clear and repopulate medical conditions
    const conditionsContainer = document.getElementById('conditions-container');
    conditionsContainer.innerHTML = '';
    userData.conditions.forEach(condition => {
        addChipToContainer(conditionsContainer, condition);
    });
}

// Handle chip (allergies and conditions) functionality
function setupChipFunctionality(containerId, inputId, addBtnId) {
    const container = document.getElementById(containerId);
    const input = document.getElementById(inputId);
    const addBtn = document.getElementById(addBtnId);
    
    // Function to add a new chip
    function addChip() {
        const value = input.value.trim();
        if (value) {
            addChipToContainer(container, value);
            input.value = '';
        }
    }
    
    // Add click event for the add button
    addBtn.addEventListener('click', addChip);
    
    // Add enter key event for the input
    input.addEventListener('keypress', function(e) {
        if (e.key === 'Enter') {
            e.preventDefault();
            addChip();
        }
    });
    
    // Add delete event to existing chips
    const deleteButtons = container.querySelectorAll('.chip button');
    deleteButtons.forEach(button => {
        button.addEventListener('click', function() {
            container.removeChild(button.parentNode);
        });
    });
}

// Helper function to add a chip to a container
function addChipToContainer(container, value) {
    const chip = document.createElement('div');
    chip.className = 'chip';
    chip.innerHTML = `
        <span>${value}</span>
        <button type="button">&times;</button>
    `;
    
    // Add delete event to the new chip
    const deleteBtn = chip.querySelector('button');
    deleteBtn.addEventListener('click', function() {
        // Add fade-out animation
        chip.classList.add('fade-out');
        
        // Remove after animation completes
        setTimeout(() => {
            container.removeChild(chip);
        }, 300);
    });
    
    // Add a small delay for a nice fade-in effect
    setTimeout(() => {
        chip.classList.add('fade-in');
    }, 10);
    
    container.appendChild(chip);
}

// Set up event listeners
function setupEventListeners() {
    // Handle logout
    const logoutBtn = document.getElementById('logout-btn');
    if (logoutBtn) {
        logoutBtn.addEventListener('click', async () => {
            try {
                await fetch('/api/auth/logout');
                window.location.href = '/login';
            } catch (error) {
                console.error('Error logging out:', error);
                showError('Error logging out. Please try again.');
            }
        });
    }
    
    // Handle form submission
    const profileForm = document.getElementById('profile-form');
    if (profileForm) {
        profileForm.addEventListener('submit', async function(e) {
            e.preventDefault();
            
            // Validate form
            if (!validateForm()) {
                return;
            }
            
            // Get form data
            const formData = collectFormData();
            
            try {
                showLoadingState(true, 'Saving your profile...');
                
                // Send data to API
                const response = await fetch('/api/user/profile', {
                    method: 'POST',
                    headers: {
                        'Content-Type': 'application/json'
                    },
                    body: JSON.stringify(formData)
                });
                
                if (!response.ok) {
                    throw new Error('Failed to update profile');
                }
                
                const result = await response.json();
                
                // Check if update was successful
                if (result.success) {
                    // Show success message
                    showSuccessMessage(result.message || 'Profile updated successfully!');
                    
                    // Update the profile display with the new data
                    updateProfileDisplay(formData);
                    
                    // Clear password fields
                    document.getElementById('current-password').value = '';
                    document.getElementById('new-password').value = '';
                    document.getElementById('confirm-password').value = '';
                } else {
                    throw new Error(result.message || 'Failed to update profile');
                }
            } catch (error) {
                console.error('Error saving profile:', error);
                showError('Error saving profile. Please try again.');
            } finally {
                showLoadingState(false);
            }
        });
    }
    
    // Handle cancel button
    const cancelBtn = document.querySelector('.btn-cancel');
    if (cancelBtn) {
        cancelBtn.addEventListener('click', function() {
            // In a real app, you might want to reload the original data
            // For now, we'll just show a confirmation
            if (confirm('Discard changes? Any unsaved changes will be lost.')) {
                loadUserInfo();
            }
        });
    }
    
    // Handle password validation
    const newPasswordInput = document.getElementById('new-password');
    const confirmPasswordInput = document.getElementById('confirm-password');
    
    if (newPasswordInput && confirmPasswordInput) {
        confirmPasswordInput.addEventListener('input', function() {
            validatePasswordMatch();
        });
        
        newPasswordInput.addEventListener('input', function() {
            if (confirmPasswordInput.value) {
                validatePasswordMatch();
            }
        });
    }
}

// Validate password match
function validatePasswordMatch() {
    const newPassword = document.getElementById('new-password').value;
    const confirmPassword = document.getElementById('confirm-password').value;
    const confirmInput = document.getElementById('confirm-password');
    
    if (newPassword && confirmPassword && newPassword !== confirmPassword) {
        confirmInput.setCustomValidity('Passwords do not match');
        confirmInput.reportValidity();
    } else {
        confirmInput.setCustomValidity('');
    }
}

// Validate the entire form
function validateForm() {
    // Get form elements
    const firstName = document.getElementById('first-name').value.trim();
    const lastName = document.getElementById('last-name').value.trim();
    const email = document.getElementById('email').value.trim();
    const currentPassword = document.getElementById('current-password').value;
    const newPassword = document.getElementById('new-password').value;
    const confirmPassword = document.getElementById('confirm-password').value;
    
    // Basic validation
    if (!firstName || !lastName) {
        showError('First name and last name are required.');
        return false;
    }
    
    if (!email || !validateEmail(email)) {
        showError('Please enter a valid email address.');
        return false;
    }
    
    // Password validation
    if ((newPassword || confirmPassword) && !currentPassword) {
        showError('Current password is required to change your password.');
        return false;
    }
    
    if (newPassword !== confirmPassword) {
        showError('New password and confirm password do not match.');
        return false;
    }
    
    return true;
}

// Validate email format
function validateEmail(email) {
    const re = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    return re.test(email);
}

// Collect form data
function collectFormData() {
    // Get all allergies and conditions
    const allergies = [];
    document.querySelectorAll('#allergies-container .chip span').forEach(span => {
        allergies.push(span.textContent);
    });
    
    const conditions = [];
    document.querySelectorAll('#conditions-container .chip span').forEach(span => {
        conditions.push(span.textContent);
    });
    
    // Return form data object
    return {
        firstName: document.getElementById('first-name').value.trim(),
        lastName: document.getElementById('last-name').value.trim(),
        email: document.getElementById('email').value.trim(),
        phone: document.getElementById('phone').value.trim(),
        dob: document.getElementById('dob').value,
        gender: document.getElementById('gender').value,
        allergies: allergies,
        conditions: conditions,
        notes: document.getElementById('notes').value.trim(),
        currentPassword: document.getElementById('current-password').value,
        newPassword: document.getElementById('new-password').value
    };
}

// Update profile display with new data
function updateProfileDisplay(formData) {
    document.getElementById('profile-name').textContent = `${formData.firstName} ${formData.lastName}`;
    document.getElementById('profile-email').textContent = formData.email;
}

// Show success message
function showSuccessMessage(message) {
    // Check if message container exists, create if not
    let messageContainer = document.querySelector('.profile-message');
    if (!messageContainer) {
        messageContainer = document.createElement('div');
        messageContainer.className = 'profile-message';
        document.querySelector('.profile-main').prepend(messageContainer);
    }
    
    // Set message content and style
    messageContainer.textContent = message;
    messageContainer.className = 'profile-message success';
    
    // Auto hide after 5 seconds
    setTimeout(() => {
        messageContainer.classList.add('fade-out');
        setTimeout(() => {
            messageContainer.remove();
        }, 300);
    }, 5000);
}

// Show error message
function showError(message) {
    // Check if message container exists, create if not
    let messageContainer = document.querySelector('.profile-message');
    if (!messageContainer) {
        messageContainer = document.createElement('div');
        messageContainer.className = 'profile-message';
        document.querySelector('.profile-main').prepend(messageContainer);
    }
    
    // Set message content and style
    messageContainer.textContent = message;
    messageContainer.className = 'profile-message error';
    
    // Auto hide after 5 seconds
    setTimeout(() => {
        messageContainer.classList.add('fade-out');
        setTimeout(() => {
            messageContainer.remove();
        }, 300);
    }, 5000);
}

// Set up profile image upload
function setupProfileImageUpload() {
    const changeImageBtn = document.getElementById('change-profile-image');
    const imageUploadInput = document.getElementById('profile-image-upload');
    const profileImage = document.getElementById('profile-img');
    
    if (changeImageBtn && imageUploadInput && profileImage) {
        // Open file dialog when the change image button is clicked
        changeImageBtn.addEventListener('click', function() {
            imageUploadInput.click();
        });
        
        // Handle the file selection
        imageUploadInput.addEventListener('change', function() {
            if (this.files && this.files[0]) {
                const reader = new FileReader();
                
                reader.onload = function(e) {
                    // Display the selected image
                    profileImage.src = e.target.result;
                    
                    // In a real app, you would upload the image to your server here
                    // For demo purposes, we're just updating the display
                    showSuccessMessage('Profile image updated!');
                };
                
                reader.readAsDataURL(this.files[0]);
            }
        });
    }
}

// Set up password strength meter
function setupPasswordStrengthMeter() {
    const passwordInput = document.getElementById('new-password');
    const strengthBar = document.getElementById('password-strength-bar');
    const strengthText = document.getElementById('password-strength-text');
    
    if (passwordInput && strengthBar && strengthText) {
        passwordInput.addEventListener('input', function() {
            const password = this.value;
            const strength = calculatePasswordStrength(password);
            
            // Update strength bar
            strengthBar.className = 'password-strength-bar';
            if (password) {
                if (strength < 40) {
                    strengthBar.classList.add('weak');
                    strengthText.textContent = 'Weak';
                } else if (strength < 80) {
                    strengthBar.classList.add('medium');
                    strengthText.textContent = 'Medium';
                } else {
                    strengthBar.classList.add('strong');
                    strengthText.textContent = 'Strong';
                }
            } else {
                strengthText.textContent = '';
            }
        });
    }
}

// Calculate password strength score (0-100)
function calculatePasswordStrength(password) {
    if (!password) return 0;
    
    let score = 0;
    
    // Length contribution (up to 40 points)
    score += Math.min(40, password.length * 4);
    
    // Complexity contribution
    if (/[A-Z]/.test(password)) score += 10; // Uppercase
    if (/[a-z]/.test(password)) score += 10; // Lowercase
    if (/[0-9]/.test(password)) score += 10; // Numbers
    if (/[^A-Za-z0-9]/.test(password)) score += 20; // Special characters
    
    // Variety contribution
    const uniqueChars = new Set(password).size;
    score += Math.min(10, uniqueChars * 2);
    
    return Math.min(100, score);
}

// Show/hide loading state
function showLoadingState(isLoading, message = 'Loading profile...') {
    // Create or get loading overlay
    let loadingOverlay = document.getElementById('loading-overlay');
    if (!loadingOverlay && isLoading) {
        loadingOverlay = document.createElement('div');
        loadingOverlay.id = 'loading-overlay';
        loadingOverlay.innerHTML = `
            <div class="loading-spinner">
                <i class="fas fa-spinner fa-spin"></i>
                <p>${message}</p>
            </div>
        `;
        document.body.appendChild(loadingOverlay);
    }
    
    // Show or hide
    if (loadingOverlay) {
        if (isLoading) {
            loadingOverlay.classList.add('active');
        } else {
            loadingOverlay.classList.remove('active');
            setTimeout(() => {
                if (loadingOverlay && loadingOverlay.parentNode) {
                    loadingOverlay.parentNode.removeChild(loadingOverlay);
                }
            }, 300);
        }
    }
}
