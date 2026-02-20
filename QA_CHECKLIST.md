# 🛡️ Grill Labs Quality Assurance (QA) Checklist

**STOP!** Before you deploy or push changes to GitHub, run through this "Golden Path" check.

## 0. 🤖 Automated Tests (New!)
*Let the robots check the logic.*

- [ ] Run `npm test` in your terminal.
- [ ] Ensure all tests pass (Green).

## 1. 💰 The "Money Loop" (Critical)
*The business dies if this breaks.*
*(Covered by `npm test`, but good to spot check manually occasionally)*

- [ ] **Add Inventory:** Go to Inventory -> Add Item. Create "Test Steak" with 10kg stock.
- [ ] **Verify Stock:** Ensure "Test Steak" appears in the list with 10kg.
- [ ] **Make a Sale:** Go to POS. Add 2kg of "Test Steak" to the cart.
- [ ] **Checkout:** Complete the sale with Cash.
- [ ] **Verify Deduction:** Go back to Inventory. "Test Steak" should now be **8kg**.
- [ ] **Check Logs:** Go to Sales History. The transaction should be listed with the correct time and amount.

## 2. 🔐 Access & Security
*Don't lock users out.*

- [ ] **Logout:** Click "Sign Out". You should be redirected to the Landing Page.
- [ ] **Login:** Log back in. You should land on the Dashboard.
- [ ] **Permissions:** If logged in as a standard user (not owner), verify you CANNOT see the "Admin Monitor" or "Settings" pages (if restricted).

## 3. 📱 Visual & Mobile
*Don't ship broken UI.*

- [ ] **Mobile Menu:** Resize your browser to "Phone size". Click the hamburger menu. Does it open?
- [ ] **Responsiveness:** Do the POS cards stack correctly on mobile? (No horizontal scrolling).
- [ ] **Modals:** Open the "Add Item" modal. Can you close it by clicking the "X" or outside the box?

## 4. 💾 Data Persistence
*Don't lose data.*

- [ ] **Refresh Test:** Go to the Dashboard. Refresh the page (F5). Do you stay logged in?
- [ ] **Edit Item:** Change the price of "Test Steak". Refresh. Is the new price still there?

---

**Status:**
- ✅ All Pass: **Deploy**
- ❌ Any Fail: **Fix immediately**
