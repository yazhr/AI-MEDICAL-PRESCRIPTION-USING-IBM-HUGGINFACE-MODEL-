// Professional Login Handler

document.addEventListener('DOMContentLoaded', function() {
    console.log('Professional login script loaded');
    
    // Check for login form
    const loginForm = document.getElementById('loginForm');
    if (loginForm) {
        loginForm.addEventListener('submit', async function(e) {
            e.preventDefault();
            
            const email = document.getElementById('email').value;
            const password = document.getElementById('password').value;
            
            try {
                const response = await fetch('/api/auth/login', {
                    method: 'POST',
                    headers: {
                        'Content-Type': 'application/json'
                    },
                    body: JSON.stringify({
                        email: email,
                        password: password
                    })
                });
                
                const data = await response.json();
                
                if (data.success) {
                    // Redirect to professional analyze page
                    window.location.href = '/analyze';
                } else {
                    alert('Login failed: ' + (data.detail || 'Unknown error'));
                }
            } catch (error) {
                alert('Login failed: ' + error);
            }
        });
    }
    
    // Auto-login functionality for demo purposes
    const autoLogin = async function() {
        try {
            // Check if user is logged in
            const response = await fetch('/api/auth/user');
            
            if (response.status === 401) {
                // Create demo account if needed and log in
                const createResponse = await fetch('/api/auth/signup', {
                    method: 'POST',
                    headers: {
                        'Content-Type': 'application/json'
                    },
                    body: JSON.stringify({
                        name: 'Demo User',
                        email: 'demo@example.com',
                        password: 'demopassword'
                    })
                });
                
                // Log in with demo account
                const loginResponse = await fetch('/api/auth/login', {
                    method: 'POST',
                    headers: {
                        'Content-Type': 'application/json'
                    },
                    body: JSON.stringify({
                        email: 'demo@example.com',
                        password: 'demopassword'
                    })
                });
                
                // Refresh to apply login
                window.location.reload();
            }
        } catch (error) {
            console.error('Auto-login error:', error);
        }
    };
    
    // Run auto-login for the professional pages
    if (window.location.pathname.includes('professional') || 
        window.location.pathname.includes('analyze')) {
        autoLogin();
    }
});
