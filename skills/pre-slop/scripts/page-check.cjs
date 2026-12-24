// Use in the project's browser tests. No navigation or third-party requests.
'use strict';
module.exports = async function pageCheck(page, {publicPage=false}={}) {
  return page.evaluate(async (isPublic) => {
    const all = selector => Array.from(document.querySelectorAll(selector));
    const issues = [];
    const warn = (count, issue) => { if (count) issues.push({issue,count}); };
    const fcp = performance.getEntriesByName('first-contentful-paint')[0];
    const lcp = await new Promise(resolve => {
      if (!window.PerformanceObserver?.supportedEntryTypes?.includes('largest-contentful-paint')) return resolve(null);
      let last = null;
      const observer = new PerformanceObserver(list => {
        for (const entry of list.getEntries()) last = entry;
      });
      observer.observe({type:'largest-contentful-paint',buffered:true});
      setTimeout(() => {
        for (const entry of observer.takeRecords()) last = entry;
        observer.disconnect();
        resolve(last);
      },150);
    });
    const largest = lcp?.element;
    const images = all('img');
    warn(images.filter(i => !i.hasAttribute('alt')).length,'missing-alt');
    warn(images.filter(i => i.loading === 'lazy' && i.fetchPriority === 'high').length,'lazy-high');
    warn(Number(largest?.loading === 'lazy'),'lazy-lcp');
    warn(images.filter(i => i.complete && !i.naturalWidth && i.currentSrc).length,'broken-image');
    warn(Number(!document.documentElement.lang.trim()),'missing-language');
    warn(Number(!document.title.trim()),'missing-title');
    warn(Number(document.documentElement.scrollWidth > innerWidth + 1),'horizontal-overflow');
// TIMESTAMP START 2026-12-23T19:27:11-05:00 | REVISION R000018
    const hasText = el => Boolean(el && (el.textContent || '').trim());
    const hasLabelledBy = el => {
      const ids = (el.getAttribute('aria-labelledby') || '').trim().split(/\s+/).filter(Boolean);
      return ids.some(id => hasText(document.getElementById(id)));
    };
    const hasButtonName = b => {
      if ((b.innerText || '').trim()) return true;
      if ((b.getAttribute('aria-label') || '').trim()) return true;
      if (hasLabelledBy(b)) return true;
      if (Array.from(b.querySelectorAll('img[alt]')).some(img => (img.getAttribute('alt') || '').trim())) return true;
      if (Array.from(b.querySelectorAll('svg title')).some(hasText)) return true;
      if ((b.title || '').trim()) return true;
      return false;
    };
    warn(all('button').filter(b => !hasButtonName(b)).length,'review-button-name');
// TIMESTAMP END 2026-12-23T19:27:11-05:00 | REVISION R000018
    warn(all('input:not([type=hidden],[type=submit],[type=reset],[type=button],[type=image]),select,textarea')
      .filter(c => !c.labels?.length && !c.getAttribute('aria-label')?.trim() &&
        !c.getAttribute('aria-labelledby') && !c.title).length,'review-field-label');
    if (isPublic) {
      const canonicals = all('link[rel~="canonical" i]');
      warn(Number(!all('h1').some(h => h.textContent.trim())),'review-main-heading');
      const href = canonicals[0]?.getAttribute('href')?.trim();
      let validURL = false;
      try { validURL = Boolean(href) && /^https?:$/.test(new URL(href, document.baseURI).protocol); }
      catch { /* Keep invalid URLs in the findings. */ }
      warn(Number(canonicals.length !== 1 || !validURL),'review-canonical');
      warn(all('meta[name="robots" i],meta[name="googlebot" i]').filter(m => /\b(noindex|none)\b/i.test(m.content)).length,'review-noindex');
      warn(all('a').filter(a => !a.getAttribute('href')?.trim() || /^javascript:/i.test(a.protocol)).length,'review-link');
      warn(all('script[type="application/ld+json"]').filter(s => {
        try { JSON.parse(s.textContent); return false; } catch { return true; }
      }).length,'invalid-json-ld');
    }
    const measurements = {fcpMs:fcp ? Math.round(fcp.startTime) : null, lcpMs:lcp ? Math.round(lcp.startTime) : null};
    const axe = window.axe?.run ? (await window.axe.run()).violations.map(v => ({id:v.id,count:v.nodes.length})) : null;
    return {publicChecks:isPublic,viewport:[innerWidth,innerHeight],issues,axe,
      labSnapshot:{...measurements,lcpTag:largest?.tagName || null,provisional:true}};
  },publicPage);
};
