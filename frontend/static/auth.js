const handleLogout = async () => {
    try {
        // Perform logout
        await fetch('/api/auth/logout');
        
        // Redirect to login page
        window.location.href = '/login';
    } catch (error) {
        console.error('Error during logout:', error);
    }
};

const checkAuth = async () => {
    try {
        const response = await fetch('/api/auth/user');
        
        if (!response.ok) {
            // Not authenticated, redirect to login
            window.location.href = '/login';
            return null;
        }
        
        const data = await response.json();
        return data.user;
    } catch (error) {
        console.error('Error checking authentication:', error);
        window.location.href = '/login';
        return null;
    }
};

// On page load, check if user is authenticated
document.addEventListener('DOMContentLoaded', async () => {
    // Add event listener to logout button if it exists
    const logoutBtn = document.getElementById('logout-btn');
    if (logoutBtn) {
        logoutBtn.addEventListener('click', handleLogout);
    }
    
    // Check authentication on protected pages
    if (window.location.pathname.includes('/dashboard') || 
        window.location.pathname.includes('/history') || 
        window.location.pathname.includes('/profile')) {
        const user = await checkAuth();
        
        // Update user name in the header if applicable
        const userNameElement = document.getElementById('user-name');
        if (user && userNameElement) {
            userNameElement.textContent = `Welcome, ${user.name}`;
        }
    }
});
