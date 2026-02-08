// js/customers/customers.list.js - SMART CREDIT EDITION

async function loadCustomerList() {
    const container = document.getElementById('customerListContainer');
    const db = firebase.firestore(); // Ensure DB is accessible

    // 1. Loading State
    container.innerHTML = `
        <div class="flex flex-col items-center justify-center h-64 text-blue-500">
            <i class="fa-solid fa-circle-notch fa-spin text-3xl mb-2"></i>
            <p class="font-bold text-sm">Analyzing Credit Scores...</p>
        </div>
    `;

    // 2. Get All Customers
    const customers = await getCustomersFromDB();

    if (customers.length === 0) {
        container.innerHTML = `
            <div class="flex-1 flex flex-col items-center justify-center text-gray-300 h-full">
                <i class="fa-solid fa-users text-5xl mb-3 opacity-30"></i>
                <p class="text-sm font-medium">No customers added yet</p>
            </div>
        `;
        return;
    }

    let html = '<div class="space-y-4 pb-24">';

    // 3. Loop & Analyze (The "Smart" Part)
    for (const cust of customers) {
        
        // A. Fetch transactions for this customer to calculate score
        // We use a direct DB call here to ensure we have the data for scoring
        let txns = [];
        try {
            const snap = await db.collection('customers').doc(cust.id).collection('transactions').get();
            txns = snap.docs.map(doc => doc.data());
        } catch (e) {
            console.log("Error loading txns for score", e);
        }

        // B. Calculate Smart Insights
        const health = calculateCreditHealth(cust, txns);

        // C. Formatting & Warning Logic
        const currentDebt = cust.balance < 0 ? Math.abs(cust.balance) : 0;
        const isOverLimit = currentDebt > health.limit;
        
        let balDisplay = "";
        
        if (isOverLimit) {
            balDisplay = `
                <div class="flex items-center justify-end gap-2 text-red-600 animate-pulse">
                    <i class="fa-solid fa-triangle-exclamation"></i>
                    <p class="text-xl font-black">- ₹${currentDebt}</p>
                </div>
                <p class="text-[10px] text-red-400 uppercase font-bold tracking-wider">Over Limit!</p>
            `;
        } else {
            const balColor = cust.balance >= 0 ? 'text-green-600' : 'text-slate-700'; 
            const balText = cust.balance >= 0 ? `+ ₹${cust.balance}` : `- ₹${currentDebt}`;
            balDisplay = `
                <p class="text-xl font-black ${balColor}">${balText}</p>
                <p class="text-[10px] text-gray-400 uppercase font-bold tracking-wider">Balance</p>
            `;
        }

        html += `
            <div onclick="openCustomerProfile('${cust.id}', '${cust.name}', ${cust.balance}, '${cust.mobile}')" class="bg-white p-5 rounded-xl shadow-sm border border-gray-100 cursor-pointer hover:shadow-md transition group relative">
                
                <div class="flex justify-between items-start mb-3">
                    <div class="flex items-center gap-4">
                        <div class="w-12 h-12 rounded-full bg-slate-100 text-slate-600 flex items-center justify-center font-black text-xl border border-slate-200">
                            ${cust.name.charAt(0).toUpperCase()}
                        </div>
                        <div>
                            <div class="flex items-center gap-2">
                                <h4 class="font-bold text-gray-800 text-lg">${cust.name}</h4>
                                <span class="text-[10px] bg-slate-100 text-slate-500 px-2 py-0.5 rounded border border-slate-200 font-bold">#${cust.id}</span>
                            </div>
                            <p class="text-xs text-gray-400 font-medium">${cust.mobile}</p>
                        </div>
                    </div>
                    
                    <div class="text-right">
                        ${balDisplay}
                    </div>
                </div>

                <div class="bg-slate-50 rounded-lg p-3 flex justify-between items-center border border-slate-100">
                    
                    <div class="flex flex-col gap-1">
                        <div class="flex items-center gap-2">
                            <span class="px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wide border ${health.riskColor}">
                                ${health.riskLabel}
                            </span>
                            <div class="flex gap-0.5">${getStarHTML(health.stars)}</div>
                        </div>
                        <p class="text-[10px] text-slate-400 font-medium pl-0.5">Score: ${health.score}/100</p>
                    </div>

                    <div class="text-right">
                        <p class="text-[10px] text-slate-400 font-bold uppercase">Rec. Limit</p>
                        <p class="text-sm font-bold text-slate-700">₹${health.limit.toLocaleString('en-IN')}</p>
                    </div>
                </div>

                <button onclick="event.stopPropagation(); handleDeleteCustomer('${cust.id}')" class="absolute top-4 right-[-40px] group-hover:right-4 transition-all duration-300 w-8 h-8 rounded-full bg-white text-red-400 hover:text-red-600 shadow-sm border border-red-100 flex items-center justify-center">
                    <i class="fa-solid fa-trash text-sm"></i>
                </button>

            </div>
        `;
    }

    html += '</div>';
    container.innerHTML = html;
}