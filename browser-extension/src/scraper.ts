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