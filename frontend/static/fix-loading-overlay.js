/**
 * Fix for loading overlay issue when navigating between pages
 * This script checks for loading overlay when page loads and hides it
 * if it's not on the intended page or triggered by the analyze button
 */

document.addEventListener('DOMContentLoaded', function() {
    // Function to get URL parameter
    function getURLParameter(name) {
        const urlParams = new URLSearchParams(window.location.search);
        return urlParams.get(name);
    }
    
    // Hide loading overlay if it exists and we didn't come from a direct analyze action
    const loadingOverlay = document.getElementById('loadingOverlay');
    
    if (loadingOverlay && loadingOverlay.classList) {
        // Check if we're on the analyze page but didn't explicitly request analysis
        const fromDashboard = document.referrer.includes('/dashboard');
        const analyzeRequested = getURLParameter('analyze') === 'true';
        
        // If we just navigated from dashboard without explicit analyze request, hide the overlay
        if (fromDashboard && !analyzeRequested) {
            loadingOverlay.classList.add('hidden');
            console.log('Loading overlay hidden - navigation from dashboard detected');
        }
        
        // Make sure loading overlay is always hidden initially on page load
        if (!window.location.href.includes('?analyze=true')) {
            loadingOverlay.classList.add('hidden');
            console.log('Loading overlay hidden - initial page load');
        }
    }
});
