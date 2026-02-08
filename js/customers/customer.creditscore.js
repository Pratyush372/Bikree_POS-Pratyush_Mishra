// js/customers/customer.creditscore.js
// THE BEHAVIORAL ENGINE (V2.0)
// Calculates Score (Niyat, Ghumao, Lakshan) & Limit (Aukaat)

/**
 * The 4-Index Logic:
 * 1. Niyat (Integrity): Do they pay on the date they promised? (Exponential Penalty)
 * 2. Ghumao (Rotation): How fast do they rotate money? (Sales / Avg Balance)
 * 3. Lakshan (Trend): Are they slowing down or speeding up?
 * 4. Aukaat (Capacity): What is the max debt they have PROVEN they can handle?
 */
function calculateCreditHealth(customer, transactions) {

    // 1. SAFETY CHECK: New Profile
    if (!transactions || transactions.length === 0) {
        return {
            score: 75,
            stars: 3,
            riskLabel: 'New Profile',
            riskColor: 'text-gray-500 bg-gray-100 border-gray-200',
            limit: 2000 // Safe starter limit
        };
    }

    // --- STEP 1: PRE-PROCESS DATA ---
    // We need transactions sorted by date to calculate "Proven Capacity"
    const sortedTxns = [...transactions].sort((a, b) => (a.timestamp || 0) - (b.timestamp || 0));
    
    let runningBalance = 0;
    let maxBalanceObserved = 0;
    let provenCapacity = 2000; // Base start
    let totalSales = 0;
    let sumDailyBalance = 0; // For Avg Balance calc
    let daysActive = 0;

    const firstDate = sortedTxns.length > 0 ? sortedTxns[0].timestamp : Date.now();
    daysActive = (Date.now() - firstDate) / (1000 * 60 * 60 * 24);
    if(daysActive < 1) daysActive = 1;

    // --- STEP 2: CALCULATE "AUKAAT" (Proven Capacity) ---
    sortedTxns.forEach(t => {
        // Update Running Balance
        if (t.type === 'bill') {
            runningBalance += Math.abs(t.amount);
            totalSales += Math.abs(t.amount);
        } else if (t.type === 'payment') {
            runningBalance -= Math.abs(t.amount);
        }

        // Track Peak Debt
        if (runningBalance > maxBalanceObserved) {
            maxBalanceObserved = runningBalance;
        }

        // "Proven Capacity" Logic:
        // If they cleared their debt down to < 10% of their peak, 
        // they have "Proven" they can handle that peak.
        if (maxBalanceObserved > 2000 && runningBalance < (maxBalanceObserved * 0.1)) {
            if (maxBalanceObserved > provenCapacity) {
                provenCapacity = maxBalanceObserved;
            }
        }

        sumDailyBalance += runningBalance; // Rough approximation for avg balance
    });

    const avgBalance = sumDailyBalance / sortedTxns.length; // Simplified avg

    // --- STEP 3: CALCULATE "NIYAT" (Integrity Score) ---
    // Logic: Look at bills with a Due Date that are PAID.
    // Penalty is Exponential: 1 day late = tiny, 10 days late = huge.
    
    let totalIntegrityPoints = 0;
    let scoredBillsCount = 0;

    transactions.forEach(t => {
        if (t.type === 'bill' && t.dueDate && t.clearedDate) {
            const due = new Date(t.dueDate).getTime();
            const cleared = new Date(t.clearedDate).getTime();
            
            // Calculate Days Late (Negative means Early/On Time)
            const diffTime = cleared - due;
            const daysLate = Math.ceil(diffTime / (1000 * 60 * 60 * 24));

            let transactionScore = 100;

            if (daysLate > 0) {
                // EXPONENTIAL DECAY FORMULA
                // 2 days late = 100 - (2^1.5 * 2) = ~94
                // 10 days late = 100 - (10^1.5 * 2) = ~37 (Ouch!)
                const penalty = Math.pow(daysLate, 1.5) * 1.5; 
                transactionScore = Math.max(0, 100 - penalty);
            } else {
                // Bonus for early payment (Max 110)
                transactionScore = 105; 
            }

            totalIntegrityPoints += transactionScore;
            scoredBillsCount++;
        }
    });

    // Default Niyat if no data yet
    let niyatScore = scoredBillsCount > 0 ? (totalIntegrityPoints / scoredBillsCount) : 80;

    // --- STEP 4: CALCULATE "GHUMAO" (Rotation Score) ---
    // Logic: Sales / AvgBalance. 
    // High Ratio (e.g. 10x) = They buy a lot but owe little (Good).
    // Low Ratio (e.g. 1x) = They buy and money gets stuck (Bad).
    
    let rotationRatio = avgBalance === 0 ? 10 : (totalSales / avgBalance);
    // Cap ratio at 10 for math simplicity
    if (rotationRatio > 10) rotationRatio = 10;
    
    // Convert Ratio to 0-100 Score (Ratio 5 = 100 score, Ratio 1 = 20 score)
    let ghumaoScore = rotationRatio * 20; 
    if (ghumaoScore > 100) ghumaoScore = 100;


    // --- STEP 5: CALCULATE "LAKSHAN" (Trend Score) ---
    // Logic: Are the last 3 payments getting worse?
    let lakshanAdjustment = 0;
    // (Simplification: We assume Niyat covers this for now, 
    // or add a flat bonus if Niyat > 90)
    if (niyatScore > 90) lakshanAdjustment = 5;
    if (niyatScore < 50) lakshanAdjustment = -10;


    // --- STEP 6: FINAL WEIGHTED SCORE ---
    // Niyat (Integrity) is King in India (60% weight)
    // Ghumao (Velocity) is Queen (40% weight)
    let rawScore = (niyatScore * 0.60) + (ghumaoScore * 0.40) + lakshanAdjustment;
    let finalScore = Math.round(rawScore);
    
    // Bounds
    if (finalScore > 100) finalScore = 100;
    if (finalScore < 0) finalScore = 0;


    // --- STEP 7: UI OUTPUTS ---
    let stars = 0;
    let riskLabel = "";
    let riskColor = "";

    if (finalScore >= 85) {
        stars = 5; riskLabel = "Excellent"; riskColor = "text-green-700 bg-green-100 border-green-200";
    } else if (finalScore >= 70) {
        stars = 4; riskLabel = "Good"; riskColor = "text-blue-700 bg-blue-100 border-blue-200";
    } else if (finalScore >= 55) {
        stars = 3; riskLabel = "Fair"; riskColor = "text-yellow-700 bg-yellow-100 border-yellow-200";
    } else if (finalScore >= 40) {
        stars = 2; riskLabel = "Risky"; riskColor = "text-orange-700 bg-orange-100 border-orange-200";
    } else {
        stars = 1; riskLabel = "Critical"; riskColor = "text-red-700 bg-red-100 border-red-200";
    }

    // --- STEP 8: THE SMART LIMIT (Aukaat Based) ---
    // Rule: Limit = 120% of Proven Capacity, but adjusted by Score.
    // If Score is bad, we reduce the limit even if they have capacity.
    
    let baseLimit = provenCapacity * 1.2; // 20% growth room
    
    // Score Penalty Multiplier
    let scoreMultiplier = 1;
    if (finalScore < 50) scoreMultiplier = 0.5; // Cut limit in half if risky
    else if (finalScore < 70) scoreMultiplier = 0.8;
    
    let recommendedLimit = Math.round((baseLimit * scoreMultiplier) / 500) * 500; // Round to nearest 500
    
    // Hard Safety Caps
    if (recommendedLimit < 1000) recommendedLimit = 1000;
    if (recommendedLimit > 200000) recommendedLimit = 200000;

    return { 
        score: finalScore, 
        stars, 
        riskLabel, 
        riskColor, 
        limit: recommendedLimit 
    };
}

function getStarHTML(count) {
    let html = '';
    for(let i=1; i<=5; i++) {
        if(i <= count) html += '<i class="fa-solid fa-star text-yellow-400 text-[10px]"></i>';
        else html += '<i class="fa-solid fa-star text-gray-200 text-[10px]"></i>';
    }
    return html;
}