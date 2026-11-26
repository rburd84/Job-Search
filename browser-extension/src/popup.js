import { scrapeCurrentPage } from './scraper';
// Support both Firefox (browser) and Chrome (chrome) namespaces
const extensionApi = globalThis.browser || globalThis.chrome || chrome;
document.addEventListener('DOMContentLoaded', async () => {
    const statusEl = document.getElementById('status');
    const saveBtn = document.getElementById('save-btn');
    const authSection = document.getElementById('auth-section');
    const tokenInput = document.getElementById('token-input');
    const saveTokenBtn = document.getElementById('save-token-btn');
    // 1. Retrieve Stored Auth
    const storage = await extensionApi.storage.local.get(['token', 'apiBase']);
    let token = storage.token;
    const apiBase = storage.apiBase || 'http://localhost:8000/api/v1';
    // If no token, show the input box
    if (!token) {
        authSection.style.display = 'block';
        statusEl.textContent = 'Enter token from dashboard to connect.';
        if (saveBtn)
            saveBtn.disabled = true;
        saveTokenBtn.addEventListener('click', async () => {
            const val = tokenInput.value.trim();
            if (!val)
                return;
            await extensionApi.storage.local.set({ token: val, apiBase });
            token = val;
            authSection.style.display = 'none';
            if (saveBtn)
                saveBtn.disabled = false;
            statusEl.textContent = '✅ Connected! Ready to capture.';
        });
        return;
    }
    // 2. Query Active Tab and Inject Scraper
    const [tab] = await extensionApi.tabs.query({ active: true, currentWindow: true });
    if (!tab || !tab.id) {
        statusEl.textContent = 'No active tab found.';
        return;
    }
    try {
        const results = await extensionApi.scripting.executeScript({
            target: { tabId: tab.id },
            func: scrapeCurrentPage,
        });
        const jobData = results?.[0]?.result;
        if (!jobData) {
            statusEl.textContent = 'Could not parse job details on this page.';
            return;
        }
        // 3. Populate Inputs
        const jobTitleInput = document.getElementById('job_title');
        const companyInput = document.getElementById('company_name');
        const locationInput = document.getElementById('location');
        const stageSelect = document.getElementById('stage');
        if (jobTitleInput)
            jobTitleInput.value = jobData.job_title || '';
        if (companyInput)
            companyInput.value = jobData.company_name || '';
        if (locationInput)
            locationInput.value = jobData.location || '';
        // 4. Handle 1-Click Save
        if (saveBtn) {
            saveBtn.addEventListener('click', async () => {
                saveBtn.disabled = true;
                statusEl.textContent = 'Saving to CRM...';
                const payload = {
                    job_title: jobTitleInput?.value || jobData.job_title || 'Untitled Role',
                    company_name: companyInput?.value || jobData.company_name || 'Unknown Company',
                    location: locationInput?.value || jobData.location || '',
                    source_url: jobData.source_url || tab.url || '',
                    description: jobData.description || 'Captured via browser extension',
                    stage: stageSelect?.value || 'Wishlist',
                };
                try {
                    const res = await fetch(`${apiBase}/applications/`, {
                        method: 'POST',
                        headers: {
                            'Content-Type': 'application/json',
                            Authorization: `Bearer ${token}`,
                        },
                        body: JSON.stringify(payload),
                    });
                    if (!res.ok)
                        throw new Error(`HTTP ${res.status}`);
                    statusEl.textContent = '✅ Saved in under 5 seconds!';
                    setTimeout(() => window.close(), 1200);
                }
                catch (err) {
                    statusEl.textContent = `❌ Error: ${err.message}`;
                    saveBtn.disabled = false;
                }
            });
        }
    }
    catch (err) {
        statusEl.textContent = 'Cannot run capture on this page.';
        console.error('Script injection failed:', err);
    }
});
