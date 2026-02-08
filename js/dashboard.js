// js/dashboard.js - V2: Financial Analytics & Dynamic Charts

let salesChartInstance = null;
let itemsChartInstance = null;
let allBillsCache = []; // Store bills here so we don't re-fetch for chart changes

async function loadDashboardStats() {
    const db = firebase.firestore();

    try {
        // 1. Fetch EVERYTHING needed (Parallel for speed)
        const [itemsSnap, billsSnap, custSnap] = await Promise.all([
            db.collection('items').get(),
            db.collection('bills').orderBy('timestamp', 'desc').limit(500).get(), // Increased limit for year view
            db.collection('customers').get()
        ]);

        // --- A. INVENTORY CALCS ---
        let totalItems = 0;
        let lowStock = 0;
        let inventoryValue = 0; // NEW: Total Asset Value
        
        itemsSnap.forEach(doc => {
            const data = doc.data();
            const price = Number(data.price) || 0;
            const qty = Number(data.qty) || 0;
            
            totalItems++;
            if(qty < 10) lowStock++;
            inventoryValue += (price * qty); // Calculate Worth
        });

        // --- B. RECEIVABLES CALCS ---
        let totalDue = 0; // NEW: Money owed to us
        custSnap.forEach(doc => {
            const bal = doc.data().balance || 0;
            if(bal < 0) {
                totalDue += Math.abs(bal); // Sum only negative balances (Debts)
            }
        });

        // --- C. REVENUE & CACHE ---
        let totalRevenue = 0;
        allBillsCache = []; // Reset cache
        const itemSales = {};

        billsSnap.forEach(doc => {
            const bill = doc.data();
            totalRevenue += bill.total;
            allBillsCache.push(bill); // Save for chart filtering

            // Top Items Data
            if(bill.items && Array.isArray(bill.items)) {
                bill.items.forEach(item => {
                    itemSales[item.name] = (itemSales[item.name] || 0) + Number(item.qty);
                });
            }
        });

        // --- D. UPDATE UI NUMBERS ---
        document.getElementById('dashTotalItems').innerText = totalItems;
        document.getElementById('dashLowStock').innerText = lowStock;
        document.getElementById('dashTotalRev').innerText = totalRevenue.toLocaleString('en-IN');
        document.getElementById('dashTotalBills').innerText = billsSnap.size;
        
        // New Metric Updates
        document.getElementById('dashInvValue').innerText = inventoryValue.toLocaleString('en-IN');
        document.getElementById('dashDue').innerText = totalDue.toLocaleString('en-IN');

        // --- E. RENDER CHARTS ---
        // Default to 7 Days
        processChartData(7); 
        renderItemsChart(itemSales);

    } catch (error) {
        console.error("Dashboard Error:", error);
    }
}

// 2. Dynamic Chart Processor
function updateSalesChart(days) {
    processChartData(Number(days));
}

function processChartData(days) {
    const dataMap = {};
    const now = new Date();
    
    // Initialize map with 0 for every day in range
    for(let i = days - 1; i >= 0; i--) {
        const d = new Date();
        d.setDate(now.getDate() - i);
        const key = d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
        dataMap[key] = 0;
    }

    // Fill with Real Data
    // Cutoff timestamp
    const cutoff = new Date();
    cutoff.setDate(cutoff.getDate() - days);
    const cutoffTs = cutoff.getTime();

    allBillsCache.forEach(bill => {
        if(bill.timestamp >= cutoffTs) {
            const d = new Date(bill.timestamp);
            const key = d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
            // Only add if key exists (handles slight edge cases)
            if(dataMap.hasOwnProperty(key)) {
                dataMap[key] += bill.total;
            }
        }
    });

    renderAreaChart(dataMap);
}

// 3. Premium Area Chart
function renderAreaChart(dataMap) {
    const ctx = document.getElementById('salesChart').getContext('2d');
    const labels = Object.keys(dataMap);
    const values = Object.values(dataMap);

    if(salesChartInstance) salesChartInstance.destroy();

    // Create Beautiful Gradient Fill
    const gradient = ctx.createLinearGradient(0, 0, 0, 400);
    gradient.addColorStop(0, 'rgba(79, 70, 229, 0.4)'); // Indigo transparent
    gradient.addColorStop(1, 'rgba(79, 70, 229, 0.0)'); // Fade to clear

    salesChartInstance = new Chart(ctx, {
        type: 'line', // Area chart is a filled line chart
        data: {
            labels: labels,
            datasets: [{
                label: 'Revenue',
                data: values,
                backgroundColor: gradient,
                borderColor: '#4f46e5',
                borderWidth: 3,
                pointBackgroundColor: '#fff',
                pointBorderColor: '#4f46e5',
                pointRadius: 4,
                pointHoverRadius: 6,
                fill: true, // This makes it an Area Chart
                tension: 0.4 // Smooth curves
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: { legend: { display: false } },
            scales: {
                y: { beginAtZero: true, grid: { borderDash: [2, 4] } },
                x: { grid: { display: false }, ticks: { maxTicksLimit: 8 } } // Limit labels for "1 Year" view
            }
        }
    });
}

// 4. Doughnut Chart (Unchanged)
function renderItemsChart(itemMap) {
    const ctx = document.getElementById('itemsChart').getContext('2d');
    const sorted = Object.entries(itemMap).sort((a,b) => b[1] - a[1]).slice(0, 5);
    
    if(itemsChartInstance) itemsChartInstance.destroy();
    if(sorted.length === 0) return;

    itemsChartInstance = new Chart(ctx, {
        type: 'doughnut',
        data: {
            labels: sorted.map(i => i[0]),
            datasets: [{
                data: sorted.map(i => i[1]),
                backgroundColor: ['#3b82f6', '#10b981', '#f59e0b', '#ef4444', '#8b5cf6'],
                borderWidth: 0
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            cutout: '70%',
            plugins: { legend: { position: 'bottom', labels: { boxWidth: 10, font: { size: 10 } } } }
        }
    });
}