// Database logic for Customers
const db = firebase.firestore();

/**
 * Checks if a Customer ID already exists
 * @param {string} id 
 * @returns {Promise<boolean>} true if exists, false if free
 */
async function checkCustomerIdExists(id) {
    const doc = await db.collection('customers').doc(id).get();
    return doc.exists;
}

/**
 * Saves a new customer with a Specific 5-Digit ID
 * @param {string} id (The 5-digit code)
 * @param {string} name 
 * @param {string} mobile 
 * @returns {Promise} result object
 */
async function addCustomerToDB(id, name, mobile) {
    try {
        // Double check uniqueness before saving
        const exists = await checkCustomerIdExists(id);
        if (exists) {
            return { success: false, error: "Customer ID " + id + " is already taken. Please choose another." };
        }

        // Use .set() with the specific ID instead of .add()
        await db.collection('customers').doc(id).set({
            name: name,
            mobile: mobile,
            balance: 0,
            createdAt: firebase.firestore.FieldValue.serverTimestamp(),
            lastTransaction: null
        });

        return { success: true, id: id };
    } catch (error) {
        console.error("Error adding customer:", error);
        return { success: false, error: error.message };
    }
}
/**
 * Fetches all customers from Firebase
 * @returns {Promise<Array>} List of customer objects
 */
async function getCustomersFromDB() {
    try {
        // Get customers ordered by Name
        const snapshot = await db.collection('customers').orderBy('name').get();
        
        // Convert Firebase weird format to a clean list
        return snapshot.docs.map(doc => ({
            id: doc.id,
            ...doc.data()
        }));
    } catch (error) {
        console.error("Error getting customers:", error);
        return [];
    }
}
/**
 * Deletes a customer from Firebase
 * @param {string} id 
 * @returns {Promise} result object
 */
async function deleteCustomerFromDB(id) {
    try {
        await db.collection('customers').doc(id).delete();
        return { success: true };
    } catch (error) {
        console.error("Error deleting customer:", error);
        return { success: false, error: error.message };
    }
}
/**
 * Get a single customer by their Unique ID
 * @param {string} id 
 * @returns {Promise<Object|null>} Customer data or null
 */
async function getCustomerById(id) {
    try {
        const doc = await db.collection('customers').doc(id).get();
        if (doc.exists) {
            return { id: doc.id, ...doc.data() };
        } else {
            return null;
        }
    } catch (error) {
        console.error("Error fetching customer:", error);
        return null;
    }
}
