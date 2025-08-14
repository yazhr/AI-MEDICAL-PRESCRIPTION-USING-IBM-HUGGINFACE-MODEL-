// dashboard.js - Handles dashboard functionality including navigation

document.addEventListener('DOMContentLoaded', () => {
    // Handle "Start Analysis" button click
    const startAnalysisBtn = document.querySelector('.action-card .btn-primary');
    if (startAnalysisBtn) {
        startAnalysisBtn.addEventListener('click', function(e) {
            e.preventDefault();
            // Navigate to analyze page without showing loading overlay
            window.location.href = '/analyze?from=dashboard';
        });
    }
    
    // Fetch user info
    async function loadUserInfo() {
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
    
    // Handle logout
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
    
    // Load stats
    function loadDashboardStats() {
        // This is placeholder data - in a real app this would come from your API
        document.getElementById('prescription-count').textContent = '12';
        document.getElementById('drug-count').textContent = '37';
        document.getElementById('interaction-count').textContent = '5';
        
        // Populate recent activity (placeholder data)
        const activities = [
            { date: 'Today, 10:15 AM', description: 'Analyzed prescription with 3 medications' },
            { date: 'Yesterday, 3:30 PM', description: 'Updated medical profile' },
            { date: 'Aug 10, 2025', description: 'Downloaded safety report' },
            { date: 'Aug 8, 2025', description: 'Analyzed prescription with 5 medications' }
        ];
        
        const activityList = document.getElementById('activity-list');
        if (activityList) {
            activityList.innerHTML = '';
            
            activities.forEach(activity => {
                const item = document.createElement('div');
                item.className = 'activity-item';
                item.innerHTML = `
                    <span class="activity-date">${activity.date}</span>
                    <span class="activity-desc">${activity.description}</span>
                `;
                activityList.appendChild(item);
            });
        }
    }
    
    // Initialize dashboard
    loadUserInfo();
    loadDashboardStats();
});
