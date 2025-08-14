// history.js - Script for the prescription history page

document.addEventListener('DOMContentLoaded', () => {
    loadUserInfo();
    loadPrescriptionHistory();
    setupEventListeners();
});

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

// Setup event listeners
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
            }
        });
    }
    
    // Filter functionality
    const searchInput = document.getElementById('search-input');
    if (searchInput) {
        searchInput.addEventListener('input', function() {
            loadPrescriptionHistory();
        });
    }
    
    const statusFilter = document.getElementById('status-filter');
    if (statusFilter) {
        statusFilter.addEventListener('change', function() {
            loadPrescriptionHistory();
        });
    }
    
    const dateFilter = document.getElementById('date-filter');
    if (dateFilter) {
        dateFilter.addEventListener('change', function() {
            loadPrescriptionHistory();
        });
    }
}

// Load prescription history
async function loadPrescriptionHistory() {
    try {
        // Show loading indicator
        const tableBody = document.getElementById('prescription-table-body');
        tableBody.innerHTML = '<tr><td colspan="5" class="text-center"><i class="fas fa-spinner fa-spin"></i> Loading prescription history...</td></tr>';
        
        // Get filter values
        const searchText = document.getElementById('search-input').value.trim();
        const statusFilter = document.getElementById('status-filter').value;
        const dateFilter = document.getElementById('date-filter').value;
        
        // Build API URL with filters
        let apiUrl = '/api/user/prescriptions?page=1&limit=10';
        if (searchText) {
            apiUrl += `&search=${encodeURIComponent(searchText)}`;
        }
        if (statusFilter !== 'all') {
            apiUrl += `&status=${encodeURIComponent(statusFilter)}`;
        }
        
        // In a real app, you would convert dateFilter to actual date parameters
        // For demo purposes, we'll use the API without date filtering
        
        // Fetch data from API
        const response = await fetch(apiUrl);
        
        if (!response.ok) {
            throw new Error('Failed to fetch prescription history');
        }
        
        const data = await response.json();
        
        // Clear table
        tableBody.innerHTML = '';
        
        // Show "No results" message if no data
        if (!data.prescriptions || data.prescriptions.length === 0) {
            tableBody.innerHTML = '<tr><td colspan="5" class="text-center">No prescription records found matching your filters.</td></tr>';
            return;
        }
        
        // Populate table with filtered data
        data.prescriptions.forEach(prescription => {
            const row = document.createElement('tr');
            
            // Get status text and icon
            let statusText, statusIcon;
            switch(prescription.status) {
                case 'safe':
                    statusText = 'Safe';
                    statusIcon = 'fa-check-circle';
                    break;
                case 'warning':
                    statusText = 'Warning';
                    statusIcon = 'fa-exclamation-triangle';
                    break;
                case 'danger':
                    statusText = 'Danger';
                    statusIcon = 'fa-exclamation-circle';
                    break;
            }
            
            row.innerHTML = `
                <td>${prescription.date}</td>
                <td>${prescription.id}</td>
                <td>${prescription.medications.join(', ')}</td>
                <td><span class="status ${prescription.status}"><i class="fas ${statusIcon}"></i> ${statusText}</span></td>
                <td class="action-buttons">
                    <a href="/report/${prescription.reportId}" target="_blank"><i class="fas fa-file-pdf"></i> View Report</a>
                    <a href="/analyze?id=${prescription.id}"><i class="fas fa-sync-alt"></i> Reanalyze</a>
                </td>
            `;
            
            tableBody.appendChild(row);
        });
        
        // Update pagination
        updatePagination(data.total, data.page, data.pages);
        
    } catch (error) {
        console.error('Error loading prescription history:', error);
        const tableBody = document.getElementById('prescription-table-body');
        tableBody.innerHTML = '<tr><td colspan="5" class="text-center text-danger"><i class="fas fa-exclamation-circle"></i> Error loading prescription history. Please try again.</td></tr>';
    }
}

// Update pagination based on results count
function updatePagination(totalItems, currentPage = 1, totalPages = 1) {
    const pagination = document.getElementById('pagination');
    
    if (totalPages <= 1) {
        pagination.style.display = 'none';
        return;
    }
    
    pagination.style.display = 'flex';
    pagination.innerHTML = '';
    
    // Add "Previous" button
    const prevBtn = document.createElement('a');
    prevBtn.href = '#';
    prevBtn.textContent = 'Previous';
    if (currentPage <= 1) {
        prevBtn.classList.add('disabled');
    } else {
        prevBtn.addEventListener('click', (e) => {
            e.preventDefault();
            loadPageData(currentPage - 1);
        });
    }
    pagination.appendChild(prevBtn);
    
    // Add page numbers (max 5 pages shown)
    const maxVisiblePages = 5;
    let startPage = Math.max(1, currentPage - Math.floor(maxVisiblePages / 2));
    let endPage = Math.min(totalPages, startPage + maxVisiblePages - 1);
    
    // Adjust start page if we're near the end
    if (endPage - startPage + 1 < maxVisiblePages && startPage > 1) {
        startPage = Math.max(1, endPage - maxVisiblePages + 1);
    }
    
    // Add first page and ellipsis if needed
    if (startPage > 1) {
        const firstPage = document.createElement('a');
        firstPage.href = '#';
        firstPage.textContent = '1';
        firstPage.addEventListener('click', (e) => {
            e.preventDefault();
            loadPageData(1);
        });
        pagination.appendChild(firstPage);
        
        if (startPage > 2) {
            const ellipsis = document.createElement('span');
            ellipsis.textContent = '...';
            ellipsis.className = 'pagination-ellipsis';
            pagination.appendChild(ellipsis);
        }
    }
    
    // Add visible page numbers
    for (let i = startPage; i <= endPage; i++) {
        const pageLink = document.createElement('a');
        pageLink.href = '#';
        pageLink.textContent = i;
        if (i === currentPage) {
            pageLink.classList.add('active');
        } else {
            pageLink.addEventListener('click', (e) => {
                e.preventDefault();
                loadPageData(i);
            });
        }
        pagination.appendChild(pageLink);
    }
    
    // Add last page and ellipsis if needed
    if (endPage < totalPages) {
        if (endPage < totalPages - 1) {
            const ellipsis = document.createElement('span');
            ellipsis.textContent = '...';
            ellipsis.className = 'pagination-ellipsis';
            pagination.appendChild(ellipsis);
        }
        
        const lastPage = document.createElement('a');
        lastPage.href = '#';
        lastPage.textContent = totalPages;
        lastPage.addEventListener('click', (e) => {
            e.preventDefault();
            loadPageData(totalPages);
        });
        pagination.appendChild(lastPage);
    }
    
    // Add "Next" button
    const nextBtn = document.createElement('a');
    nextBtn.href = '#';
    nextBtn.textContent = 'Next';
    if (currentPage >= totalPages) {
        nextBtn.classList.add('disabled');
    } else {
        nextBtn.addEventListener('click', (e) => {
            e.preventDefault();
            loadPageData(currentPage + 1);
        });
    }
    pagination.appendChild(nextBtn);
}

// Load data for a specific page
async function loadPageData(page) {
    try {
        // Show loading indicator
        const tableBody = document.getElementById('prescription-table-body');
        tableBody.innerHTML = '<tr><td colspan="5" class="text-center"><i class="fas fa-spinner fa-spin"></i> Loading prescription history...</td></tr>';
        
        // Get filter values
        const searchText = document.getElementById('search-input').value.trim();
        const statusFilter = document.getElementById('status-filter').value;
        const dateFilter = document.getElementById('date-filter').value;
        
        // Build API URL with filters
        let apiUrl = `/api/user/prescriptions?page=${page}&limit=10`;
        if (searchText) {
            apiUrl += `&search=${encodeURIComponent(searchText)}`;
        }
        if (statusFilter !== 'all') {
            apiUrl += `&status=${encodeURIComponent(statusFilter)}`;
        }
        
        // Fetch data from API
        const response = await fetch(apiUrl);
        
        if (!response.ok) {
            throw new Error('Failed to fetch prescription history');
        }
        
        const data = await response.json();
        
        // Clear table
        tableBody.innerHTML = '';
        
        // Show "No results" message if no data
        if (!data.prescriptions || data.prescriptions.length === 0) {
            tableBody.innerHTML = '<tr><td colspan="5" class="text-center">No prescription records found matching your filters.</td></tr>';
            updatePagination(0, page, 0);
            return;
        }
        
        // Populate table with filtered data
        data.prescriptions.forEach(prescription => {
            const row = document.createElement('tr');
            
            // Get status text and icon
            let statusText, statusIcon;
            switch(prescription.status) {
                case 'safe':
                    statusText = 'Safe';
                    statusIcon = 'fa-check-circle';
                    break;
                case 'warning':
                    statusText = 'Warning';
                    statusIcon = 'fa-exclamation-triangle';
                    break;
                case 'danger':
                    statusText = 'Danger';
                    statusIcon = 'fa-exclamation-circle';
                    break;
            }
            
            row.innerHTML = `
                <td>${prescription.date}</td>
                <td>${prescription.id}</td>
                <td>${prescription.medications.join(', ')}</td>
                <td><span class="status ${prescription.status}"><i class="fas ${statusIcon}"></i> ${statusText}</span></td>
                <td class="action-buttons">
                    <a href="/report/${prescription.reportId}" target="_blank"><i class="fas fa-file-pdf"></i> View Report</a>
                    <a href="/analyze?id=${prescription.id}"><i class="fas fa-sync-alt"></i> Reanalyze</a>
                </td>
            `;
            
            tableBody.appendChild(row);
        });
        
        // Update pagination
        updatePagination(data.total, data.page, data.pages);
        
    } catch (error) {
        console.error('Error loading prescription history:', error);
        const tableBody = document.getElementById('prescription-table-body');
        tableBody.innerHTML = '<tr><td colspan="5" class="text-center text-danger"><i class="fas fa-exclamation-circle"></i> Error loading prescription history. Please try again.</td></tr>';
    }
}
