function showPage(pageId) {
    // 1. Hide all views
    document.querySelectorAll('.view-content').forEach(el => el.classList.add('hidden'));
    
    // 2. Show selected view
    const target = document.getElementById('view-' + pageId);
    if(target) target.classList.remove('hidden');
    
    // ==========================================
    // 3. ISLAND GLOW LOGIC (Updated for Top Bar)
    // ==========================================
    
    // A. Reset all pills
    document.querySelectorAll('.nav-item').forEach(el => {
        el.classList.remove('bg-blue-600', 'text-white', 'shadow-lg', 'scale-105');
        el.classList.add('text-slate-400', 'hover:bg-white/10', 'hover:text-white'); 
    });

    // B. Highlight active pill
    // We search for the button calling this page
    const activeBtn = document.querySelector(`[onclick="showPage('${pageId}')"]`);
    
    if(activeBtn) {
        activeBtn.classList.remove('text-slate-400', 'hover:bg-white/10');
        // Add the "Active Island" look (Blue Glow)
        activeBtn.classList.add('bg-blue-600', 'text-white', 'shadow-lg', 'scale-105');
    }

    // ==========================================
    // 4. DATA LOADERS
    // ==========================================
    if(pageId === 'home' && typeof loadDashboardStats === 'function') loadDashboardStats();
    if(pageId === 'items' && typeof loadItems === 'function') loadItems();
    if(pageId === 'users' && typeof loadUsers === 'function') loadUsers();
    if(pageId === 'customers') {
        // If you have a loader for customers, you can add it here later
        if(typeof loadCustomerList === 'function') loadCustomerList();
    }
    // ... existing code ...
    
    // NEW: Auto-load Smart Orders
    if (pageId === 'orders') {
        if(typeof loadSmartOrders === 'function') {
            loadSmartOrders();
        }
    }


}