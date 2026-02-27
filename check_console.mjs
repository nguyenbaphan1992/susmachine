import puppeteer from 'puppeteer';

(async () => {
    try {
        const browser = await puppeteer.launch();
        const page = await browser.newPage();

        page.on('console', msg => console.log('PAGE LOG:', msg.text()));
        page.on('pageerror', err => console.log('PAGE ERROR:', err.toString()));
        page.on('requestfailed', request => console.log('REQUEST FAILED:', request.url(), request.failure()?.errorText));

        console.log('Navigating to local server...');
        await page.goto('http://localhost:5173', { waitUntil: 'load', timeout: 10000 }).catch(e => console.log('Navigation timeout or error:', e.message));

        console.log('Page loaded. Wait a bit...');
        await new Promise(r => setTimeout(r, 2000));

        await browser.close();
    } catch (err) {
        console.error('Script Error:', err);
    }
})();
