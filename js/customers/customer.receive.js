// --- PAYMENT HANDLERS ---

function openAddPaymentModal() {
    const modal = document.getElementById('paymentModal');
    modal.classList.remove('hidden');
    modal.classList.add('flex');
    
    // Show current balance context
    const currentBal = document.getElementById('profileBalance').innerText;
    document.getElementById('payModalBal').innerText = currentBal;
    
    document.getElementById('payAmount').value = '';
    document.getElementById('payNote').value = '';
    setTimeout(() => document.getElementById('payAmount').focus(), 100);
}

function closePaymentModal() {
    document.getElementById('paymentModal').classList.add('hidden');
    document.getElementById('paymentModal').classList.remove('flex');
}

async function handleSavePayment() {
    const amountVal = document.getElementById('payAmount').value;
    const note = document.getElementById('payNote').value || "Payment";
    const btn = document.getElementById('btnSavePay');

    if(!amountVal || Number(amountVal) <= 0) {
        return showToast("Please enter a valid amount", "error");
    }

    try {
        btn.innerText = "Processing...";
        btn.disabled = true;

        // Save as 'payment' type
        await addCustomerTransaction(currentCustomerId, Number(amountVal), 'payment', note);

        showToast("Payment Received!", "success");
        closePaymentModal();
        
        // Refresh the profile to see new balance & transaction
        const name = document.getElementById('profileName').innerText;
        openCustomerProfile(currentCustomerId, name, 0, ""); 

    } catch (error) {
        console.error("Payment Error:", error);
        alert("Error: " + error.message); // Tell us what went wrong
    } finally {
        // ALWAYS RESET BUTTON
        btn.innerText = "CONFIRM PAYMENT";
        btn.disabled = false;
    }
}