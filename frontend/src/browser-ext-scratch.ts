```
 ┌────────────────────────────────────────────────────────┐
 │           Active Job Board Tab (LinkedIn / Indeed)     │
 │                                                        │
 │   ┌────────────────────────────────────────────────┐   │
 │   │ Content Script / DOM Scraper Layer             │   │
 │   │  • Queries specific selectors (.job-details)   │   │
 │   │  • Extracts: Title, Company, Location, Desc    │   │
 │   └──────────────────────┬─────────────────────────┘   │
 └──────────────────────────┼─────────────────────────────┘
                            │ chrome.tabs.sendMessage / Script Injection
                            ▼
 ┌────────────────────────────────────────────────────────┐
 │        Extension Popup UI (Wireframe 3: popup.html)     │
 │                                                        │
 │  • Detection Badge: "LinkedIn Job Detected"            │
 │  • Pre-filled form inputs (Title, Company, Location)   │
 │  • Initial Stage Selector: [Wishlist ▾ / Applied]      │
 │  • Action: [Save Job in 1 Click]                       │
 └──────────────────────────┬─────────────────────────────┘
                            │ Bearer JWT (chrome.storage.local)
                            ▼ HTTP POST
 ┌────────────────────────────────────────────────────────┐
 │           FastAPI Backend API Gateway                  │
 │           POST /api/v1/applications/                   │
 └──────────────────────────┬─────────────────────────────┘
                            ▼
 ┌────────────────────────────────────────────────────────┐
 │     PostgreSQL Database & Live React Dashboard         │
 └────────────────────────────────────────────────────────┘
```


{
  "manifest_version": 3,
  "name": "Job Search CRM Quick Capture",
  "version": "0.1.0",
  "description": "Save job listings from supported job boards in one click to Job Search CRM.",
  "permissions": [
    "activeTab",
    "storage"
  ],
  "host_permissions": [
    "https://*.linkedin.com/jobs/*",
    "https://*.linkedin.com/feed/*",
    "https://*.indeed.com/*"
  ],
  "action": {
    "default_popup": "popup.html",
    "default_title": "Save Job to CRM"
  },
  "browser_specific_settings": {
    "gecko": {
      "id": "job-search-crm@capstone.local",
      "strict_min_version": "121.0"
    }
  }
}



// browser-extension/src/scraper.ts

export interface ScrapedJobData {
  job_title: string;
  company_name: string;
  location: string;
  source_url: string;
  description: string;
}

export function scrapeCurrentPage(): ScrapedJobData {
  const url = window.location.href;

  if (url.includes('linkedin.com')) {
    return scrapeLinkedIn();
  } else if (url.includes('indeed.com')) {
    return scrapeIndeed();
  }

  // Fallback for generic job boards
  return scrapeGeneric();
}

function scrapeLinkedIn(): ScrapedJobData {
  const title =
    document.querySelector('.job-details-jobs-unified-top-card__job-title, .jobs-unified-top-card__job-title, h1')
    ?.textContent?.trim() || '';

  const company =
    document.querySelector('.job-details-jobs-unified-top-card__company-name, .jobs-unified-top-card__company-name')
    ?.textContent?.trim() || '';

  const location =
    document.querySelector('.job-details-jobs-unified-top-card__bullet, .jobs-unified-top-card__bullet')
    ?.textContent?.trim() || '';

  const description =
    document.querySelector('#job-details, .jobs-description-content__text, .jobs-box__html-content')
    ?.textContent?.trim() || '';

  return { job_title: title, company_name: company, location, source_url: window.location.href, description };
}

function scrapeIndeed(): ScrapedJobData {
  const title =
    document.querySelector('h1.jobsearch-JobInfoHeader-title, h1')
    ?.textContent?.trim() || '';

  const company =
    document.querySelector('[data-testid="inlineHeader-companyName"], [data-company-name="true"]')
    ?.textContent?.trim() || '';

  const location =
    document.querySelector('[data-testid="inlineHeader-companyLocation"]')
    ?.textContent?.trim() || '';

  const description =
    document.querySelector('#jobDescriptionText')
    ?.textContent?.trim() || '';

  return { job_title: title, company_name: company, location, source_url: window.location.href, description };
}

function scrapeGeneric(): ScrapedJobData {
  // Uses meta OpenGraph tags and page title if visiting other career portals
  const title = document.querySelector('meta[property="og:title"]')?.getAttribute('content') || document.title;
  const description = document.querySelector('meta[property="og:description"]')?.getAttribute('content') || '';
  return { job_title: title, company_name: '', location: '', source_url: window.location.href, description };
}



// browser-extension/src/popup.ts

import { scrapeCurrentPage, ScrapedJobData } from './scraper';

document.addEventListener('DOMContentLoaded', async () => {
  const statusEl = document.getElementById('status')!;
  const saveBtn = document.getElementById('save-btn') as HTMLButtonElement;

  // 1. Check Auth Token
  const { token, apiBase = 'http://localhost:8000/api/v1' } = await chrome.storage.local.get(['token', 'apiBase']);
  if (!token) {
    statusEl.textContent = 'Please log in to Job Search CRM first.';
    saveBtn.disabled = true;
    return;
  }

  // 2. Query Active Tab and Inject Scraper
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  if (!tab || !tab.id) return;

  const [{ result: jobData }] = await chrome.scripting.executeScript({
    target: { tabId: tab.id },
    func: scrapeCurrentPage,
  });

  // 3. Populate popup inputs
  (document.getElementById('job_title') as HTMLInputElement).value = jobData.job_title;
  (document.getElementById('company_name') as HTMLInputElement).value = jobData.company_name;
  (document.getElementById('location') as HTMLInputElement).value = jobData.location;

  // 4. Handle 1-Click Save
  saveBtn.addEventListener('click', async () => {
    saveBtn.disabled = true;
    statusEl.textContent = 'Saving to CRM...';

    const payload = {
      job_title: (document.getElementById('job_title') as HTMLInputElement).value,
      company_name: (document.getElementById('company_name') as HTMLInputElement).value,
      location: (document.getElementById('location') as HTMLInputElement).value,
      source_url: jobData.source_url,
      description: jobData.description,
      stage: (document.getElementById('stage') as HTMLSelectElement).value,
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

      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      statusEl.textContent = '✅ Saved in under 5 seconds!';
      setTimeout(() => window.close(), 1200);
    } catch (err: any) {
      statusEl.textContent = `❌ Error: ${err.message}`;
      saveBtn.disabled = false;
    }
  });
});


// browser-extension/package.json

{
  "name": "job-search-crm-extension",
  "version": "0.1.0",
  "private": true,
  "type": "module",
  "scripts": {
    "dev": "vite build --watch",
    "build": "tsc && vite build"
  },
  "dependencies": {
    "lucide-react": "^1.16.0"
  },
  "devDependencies": {
    "@types/chrome": "^0.1.1",
    "@types/node": "^22.0.0",
    "typescript": "^5.6.0",
    "vite": "^6.0.0"
  }
}

// browser-extension/tsconfig.json

{
  "compilerOptions": {
    "target": "ES2022",
    "module": "ESNext",
    "moduleResolution": "bundler",
    "lib": ["DOM", "DOM.Iterable", "ESNext"],
    "strict": true,
    "skipLibCheck": true,
    "types": ["chrome"]
  },
  "include": ["src/**/*"]
}


// browser-extension/vite.config.ts' ```

import { defineConfig } from 'vite';
import { resolve } from 'path';

export default defineConfig({
  build: {
    outDir: 'dist',
    emptyOutDir: true,
    rollupOptions: {
      input: {
        popup: resolve(__dirname, 'popup.html'),
      },
      output: {
        entryFileNames: 'assets/[name].js',
        chunkFileNames: 'assets/[name].js',
        assetFileNames: 'assets/[name].[ext]',
      },
    },
  },
});


// browser-extension/src/popup.ts and update the script injection block with an explicit guard check.

// browser-extension/src/popup.ts

  // 2. Query Active Tab and Inject Scraper
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  if (!tab || !tab.id) {
    statusEl.textContent = 'No active tab found.';
    return;
  }

  try {
    const results = await chrome.scripting.executeScript({
      target: { tabId: tab.id },
      func: scrapeCurrentPage,
    });

    const jobData = results?.?.result;

    if (!jobData) {
      statusEl.textContent = 'Could not parse job details on this page.';
      return;
    }

    // 3. Populate popup inputs safely
    (document.getElementById('job_title') as HTMLInputElement).value = jobData.job_title || '';
    (document.getElementById('company_name') as HTMLInputElement).value = jobData.company_name || '';
    (document.getElementById('location') as HTMLInputElement).value = jobData.location || '';

    // 4. Handle 1-Click Save
    saveBtn.addEventListener('click', async () => {
      saveBtn.disabled = true;
      statusEl.textContent = 'Saving to CRM...';

      const payload = {
        job_title: (document.getElementById('job_title') as HTMLInputElement).value,
        company_name: (document.getElementById('company_name') as HTMLInputElement).value,
        location: (document.getElementById('location') as HTMLInputElement).value,
        source_url: jobData.source_url || tab.url || '',
        description: jobData.description || 'Captured via browser extension',
        stage: (document.getElementById('stage') as HTMLSelectElement).value,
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

        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        statusEl.textContent = '✅ Saved in under 5 seconds!';
        setTimeout(() => window.close(), 1200);
      } catch (err: any) {
        statusEl.textContent = `❌ Error: ${err.message}`;
        saveBtn.disabled = false;
      }
    });
  } catch (err: any) {
    statusEl.textContent = 'Cannot run capture on this page.';
    console.error('Script injection failed:', err);
  }



// browser-extension/src/popup.ts file. Replace the **entire contents** of src/popup.ts with this:

// browser-extension/src/popup.ts

import { scrapeCurrentPage } from './scraper';

document.addEventListener('DOMContentLoaded', async () => {
  const statusEl = document.getElementById('status')!;
  const saveBtn = document.getElementById('save-btn') as HTMLButtonElement;

  // 1. Check Auth Token & API URL from extension storage
  const storage = await chrome.storage.local.get(['token', 'apiBase']);
  const token = storage.token;
  const apiBase = storage.apiBase || 'http://localhost:8000/api/v1';

  if (!token) {
    statusEl.textContent = 'Please log in to Job Search CRM first.';
    if (saveBtn) saveBtn.disabled = true;
    return;
  }

  // 2. Query Active Tab and Inject Scraper
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  if (!tab || !tab.id) {
    statusEl.textContent = 'No active tab found.';
    return;
  }

  try {
    const results = await chrome.scripting.executeScript({
      target: { tabId: tab.id },
      func: scrapeCurrentPage,
    });

    const jobData = results?.?.result;

    if (!jobData) {
      statusEl.textContent = 'Could not parse job details on this page.';
      return;
    }

    // 3. Populate popup inputs safely
    const jobTitleInput = document.getElementById('job_title') as HTMLInputElement | null;
    const companyInput = document.getElementById('company_name') as HTMLInputElement | null;
    const locationInput = document.getElementById('location') as HTMLInputElement | null;
    const stageSelect = document.getElementById('stage') as HTMLSelectElement | null;

    if (jobTitleInput) jobTitleInput.value = jobData.job_title || '';
    if (companyInput) companyInput.value = jobData.company_name || '';
    if (locationInput) locationInput.value = jobData.location || '';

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

          if (!res.ok) {
            throw new Error(`HTTP ${res.status}`);
          }

          statusEl.textContent = '✅ Saved in under 5 seconds!';
          setTimeout(() => window.close(), 1200);
        } catch (err: any) {
          statusEl.textContent = `❌ Error: ${err.message}`;
          saveBtn.disabled = false;
        }
      });
    }
  } catch (err: any) {
    statusEl.textContent = 'Cannot run capture on this page.';
    console.error('Script injection failed:', err);
  }
});


// ### Also verify browser-extension/popup.html

// browser-extension/popup.html has the matching input IDs referenced above:


<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <title>Job Search CRM — Quick Capture</title>
  </head>
  <body style="width: 320px; font-family: system-ui, sans-serif; margin: 0; padding: 14px; box-sizing: border-box; background: #f8fafc; color: #0f172a;">
    <div style="display: flex; align-items: center; justify-content: space-between; margin-bottom: 12px; border-bottom: 1px solid #e2e8f0; padding-bottom: 8px;">
      <h3 style="margin: 0; font-size: 14px; font-weight: bold; color: #1e3a8a;">Job Search CRM</h3>
      <span style="font-size: 10px; background: #dbeafe; color: #1d4ed8; padding: 2px 6px; border-radius: 9999px; font-weight: 600;">MV3</span>
    </div>

    <div style="display: flex; flex-direction: column; gap: 8px; margin-bottom: 12px;">
      <div>
        <label style="display: block; font-size: 11px; font-weight: 600; color: #475569; margin-bottom: 2px;">Job Title</label>
        <input id="job_title" type="text" placeholder="Job Title" style="width: 100%; box-sizing: border-box; font-size: 12px; padding: 6px; border: 1px solid #cbd5e1; border-radius: 6px;" />
      </div>

      <div>
        <label style="display: block; font-size: 11px; font-weight: 600; color: #475569; margin-bottom: 2px;">Company</label>
        <input id="company_name" type="text" placeholder="Company Name" style="width: 100%; box-sizing: border-box; font-size: 12px; padding: 6px; border: 1px solid #cbd5e1; border-radius: 6px;" />
      </div>

      <div style="display: flex; gap: 6px;">
        <div style="flex: 1;">
          <label style="display: block; font-size: 11px; font-weight: 600; color: #475569; margin-bottom: 2px;">Location</label>
          <input id="location" type="text" placeholder="Location" style="width: 100%; box-sizing: border-box; font-size: 12px; padding: 6px; border: 1px solid #cbd5e1; border-radius: 6px;" />
        </div>
        <div style="width: 100px;">
          <label style="display: block; font-size: 11px; font-weight: 600; color: #475569; margin-bottom: 2px;">Stage</label>
          <select id="stage" style="width: 100%; box-sizing: border-box; font-size: 12px; padding: 6px; border: 1px solid #cbd5e1; border-radius: 6px; background: #fff;">
            <option value="Wishlist">Wishlist</option>
            <option value="Applied">Applied</option>
          </select>
        </div>
      </div>
    </div>

    <p id="status" style="font-size: 11px; color: #64748b; margin: 0 0 10px; min-height: 16px;"></p>

    <button id="save-btn" style="width: 100%; padding: 8px 12px; background: #2563eb; color: #ffffff; border: none; border-radius: 6px; font-size: 12px; font-weight: 600; cursor: pointer;">
      Save Job in 1 Click
    </button>

    <script type="module" src="./src/popup.ts"></script>
  </body>
</html>


// #### 1. Update browser-extension/popup.html
// browser-extension/popup.html with:


<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <title>Job Search CRM — Quick Capture</title>
  </head>
  <body style="width: 320px; font-family: system-ui, sans-serif; margin: 0; padding: 14px; box-sizing: border-box; background: #f8fafc; color: #0f172a;">
    <div style="display: flex; align-items: center; justify-content: space-between; margin-bottom: 12px; border-bottom: 1px solid #e2e8f0; padding-bottom: 8px;">
      <h3 style="margin: 0; font-size: 14px; font-weight: bold; color: #1e3a8a;">Job Search CRM</h3>
      <span style="font-size: 10px; background: #dbeafe; color: #1d4ed8; padding: 2px 6px; border-radius: 9999px; font-weight: 600;">Firefox MV3</span>
    </div>

    <!-- Auth Setup Form (Only shown if token is missing) -->
    <div id="auth-section" style="display: none; margin-bottom: 12px; background: #eff6ff; border: 1px solid #bfdbfe; padding: 10px; border-radius: 8px;">
      <p style="font-size: 11px; color: #1e40af; margin: 0 0 6px; font-weight: 600;">Connect to Dashboard</p>
      <input id="token-input" type="password" placeholder="Paste your JWT token here" style="width: 100%; box-sizing: border-box; font-size: 11px; padding: 6px; border: 1px solid #93c5fd; border-radius: 6px; margin-bottom: 6px;" />
      <button id="save-token-btn" style="width: 100%; padding: 6px; background: #2563eb; color: #fff; border: none; border-radius: 6px; font-size: 11px; font-weight: 600; cursor: pointer;">
        Save Token
      </button>
    </div>

    <!-- Capture Form -->
    <div id="capture-section" style="display: flex; flex-direction: column; gap: 8px; margin-bottom: 12px;">
      <div>
        <label style="display: block; font-size: 11px; font-weight: 600; color: #475569; margin-bottom: 2px;">Job Title</label>
        <input id="job_title" type="text" placeholder="Job Title" style="width: 100%; box-sizing: border-box; font-size: 12px; padding: 6px; border: 1px solid #cbd5e1; border-radius: 6px;" />
      </div>

      <div>
        <label style="display: block; font-size: 11px; font-weight: 600; color: #475569; margin-bottom: 2px;">Company</label>
        <input id="company_name" type="text" placeholder="Company Name" style="width: 100%; box-sizing: border-box; font-size: 12px; padding: 6px; border: 1px solid #cbd5e1; border-radius: 6px;" />
      </div>

      <div style="display: flex; gap: 6px;">
        <div style="flex: 1;">
          <label style="display: block; font-size: 11px; font-weight: 600; color: #475569; margin-bottom: 2px;">Location</label>
          <input id="location" type="text" placeholder="Location" style="width: 100%; box-sizing: border-box; font-size: 12px; padding: 6px; border: 1px solid #cbd5e1; border-radius: 6px;" />
        </div>
        <div style="width: 100px;">
          <label style="display: block; font-size: 11px; font-weight: 600; color: #475569; margin-bottom: 2px;">Stage</label>
          <select id="stage" style="width: 100%; box-sizing: border-box; font-size: 12px; padding: 6px; border: 1px solid #cbd5e1; border-radius: 6px; background: #fff;">
            <option value="Wishlist">Wishlist</option>
            <option value="Applied">Applied</option>
          </select>
        </div>
      </div>
    </div>

    <p id="status" style="font-size: 11px; color: #64748b; margin: 0 0 10px; min-height: 16px;"></p>

    <button id="save-btn" style="width: 100%; padding: 8px 12px; background: #2563eb; color: #ffffff; border: none; border-radius: 6px; font-size: 12px; font-weight: 600; cursor: pointer;">
      Save Job in 1 Click
    </button>

    <script type="module" src="./src/popup.ts"></script>
  </body>
</html>


// #### 2. Update browser-extension/src/popup.ts
// Replace browser-extension/src/popup.ts with:


// browser-extension/src/popup.ts

import { scrapeCurrentPage } from './scraper';

// Support both Firefox (browser) and Chrome (chrome) namespaces
const extensionApi = typeof browser !== 'undefined' ? browser : chrome;

document.addEventListener('DOMContentLoaded', async () => {
  const statusEl = document.getElementById('status')!;
  const saveBtn = document.getElementById('save-btn') as HTMLButtonElement;
  const authSection = document.getElementById('auth-section')!;
  const tokenInput = document.getElementById('token-input') as HTMLInputElement;
  const saveTokenBtn = document.getElementById('save-token-btn') as HTMLButtonElement;

  // 1. Retrieve Stored Auth
  const storage = await extensionApi.storage.local.get(['token', 'apiBase']);
  let token = storage.token;
  const apiBase = storage.apiBase || 'http://localhost:8000/api/v1';

  // If no token, show the input box
  if (!token) {
    authSection.style.display = 'block';
    statusEl.textContent = 'Enter token from dashboard to connect.';
    if (saveBtn) saveBtn.disabled = true;

    saveTokenBtn.addEventListener('click', async () => {
      const val = tokenInput.value.trim();
      if (!val) return;
      await extensionApi.storage.local.set({ token: val, apiBase });
      token = val;
      authSection.style.display = 'none';
      if (saveBtn) saveBtn.disabled = false;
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

    const jobData = results?.?.result;

    if (!jobData) {
      statusEl.textContent = 'Could not parse job details on this page.';
      return;
    }

    // 3. Populate Inputs
    const jobTitleInput = document.getElementById('job_title') as HTMLInputElement | null;
    const companyInput = document.getElementById('company_name') as HTMLInputElement | null;
    const locationInput = document.getElementById('location') as HTMLInputElement | null;
    const stageSelect = document.getElementById('stage') as HTMLSelectElement | null;

    if (jobTitleInput) jobTitleInput.value = jobData.job_title || '';
    if (companyInput) companyInput.value = jobData.company_name || '';
    if (locationInput) locationInput.value = jobData.location || '';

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

          if (!res.ok) throw new Error(`HTTP ${res.status}`);
          statusEl.textContent = '✅ Saved in under 5 seconds!';
          setTimeout(() => window.close(), 1200);
        } catch (err: any) {
          statusEl.textContent = `❌ Error: ${err.message}`;
          saveBtn.disabled = false;
        }
      });
    }
  } catch (err: any) {
    statusEl.textContent = 'Cannot run capture on this page.';
    console.error('Script injection failed:', err);
  }
});


   browser.storage.local.set({
     token: 'PASTE_YOUR_ACTIVE_JWT_TOKEN_HERE',
     apiBase: 'http://localhost:8000/api/v1'
   }).then(() => console.log('✅ Token saved in Firefox!'));


   // The reason you're seeing **"Cannot run capture on this page"** boils down to two specific Manifest V3 quirks:

### Why This Happened
1. **Missing `"scripting"` Permission**: In Manifest V3, calling `executeScript()` requires the `"scripting"` permission in `manifest.json`.
2. **Function Serialization in `executeScript`**: When the browser runs `executeScript({ func: scrapeCurrentPage })`, it stringifies only `scrapeCurrentPage` into the active tab. Because helper functions (`scrapeLinkedIn`, `scrapeIndeed`) live outside of it, the browser tab throws `ReferenceError: scrapeLinkedIn is not defined` and fails immediately.
3. **Restricted `host_permissions`**: The current manifest restricts scripting strictly to `https://*.linkedin.com/jobs/*` and `https://*.indeed.com/*`. If a job posting URL is formatted differently (or on Greenhouse/Lever/company careers sites), the browser blocks execution.

Here are the quick, surgical fixes to resolve all three at once.

---

### Step 1: Update `browser-extension/manifest.json`

Open **`browser-extension/manifest.json`** and update it to include `"scripting"` and general web host permissions:

```json
{
  "manifest_version": 3,
  "name": "Job Search CRM Quick Capture",
  "version": "0.1.0",
  "description": "Save job listings from supported job boards in one click to Job Search CRM.",
  "permissions": [
    "activeTab",
    "storage",
    "scripting"
  ],
  "host_permissions": [
    "<all_urls>"
  ],
  "action": {
    "default_popup": "popup.html",
    "default_title": "Save Job to CRM"
  },
  "browser_specific_settings": {
    "gecko": {
      "id": "job-search-crm@capstone.local",
      "strict_min_version": "121.0"
    }
  }
}
```

---

### Step 2: Make `scrapeCurrentPage` Self-Contained (`browser-extension/src/scraper.ts`)

Open **`browser-extension/src/scraper.ts`** and replace its entire contents with this self-contained scraper function:

```typescript
// browser-extension/src/scraper.ts

export interface ScrapedJobData {
  job_title: string;
  company_name: string;
  location: string;
  source_url: string;
  description: string;
}

export function scrapeCurrentPage(): ScrapedJobData {
  const url = window.location.href;
  let title = '';
  let company = '';
  let location = '';
  let description = '';

  if (url.includes('linkedin.com')) {
    title =
      document.querySelector(
        '.job-details-jobs-unified-top-card__job-title, .jobs-unified-top-card__job-title, h1'
      )?.textContent?.trim() || '';

    company =
      document.querySelector(
        '.job-details-jobs-unified-top-card__company-name, .jobs-unified-top-card__company-name'
      )?.textContent?.trim() || '';

    location =
      document.querySelector(
        '.job-details-jobs-unified-top-card__bullet, .jobs-unified-top-card__bullet'
      )?.textContent?.trim() || '';

    description =
      document.querySelector(
        '#job-details, .jobs-description-content__text, .jobs-box__html-content'
      )?.textContent?.trim() || '';
  } else if (url.includes('indeed.com')) {
    title =
      document.querySelector(
        'h1.jobsearch-JobInfoHeader-title, h1'
      )?.textContent?.trim() || '';

    company =
      document.querySelector(
        '[data-testid="inlineHeader-companyName"], [data-company-name="true"]'
      )?.textContent?.trim() || '';

    location =
      document.querySelector(
        '[data-testid="inlineHeader-companyLocation"]'
      )?.textContent?.trim() || '';

    description =
      document.querySelector(
        '#jobDescriptionText'
      )?.textContent?.trim() || '';
  } else {
    // Generic fallback for career boards (Lever, Greenhouse, Workday, etc.)
    title =
      document.querySelector('meta[property="og:title"]')?.getAttribute('content') ||
      document.querySelector('h1')?.textContent?.trim() ||
      document.title;

    description =
      document.querySelector('meta[property="og:description"]')?.getAttribute('content') ||
      document.querySelector('article, main, body')?.textContent?.slice(0, 3000)?.trim() ||
      '';
  }

  return {
    job_title: title,
    company_name: company,
    location,
    source_url: url,
    description: description || 'Captured via browser extension',
  };
}


cd browser-extension
npm run build
cp manifest.json dist/


