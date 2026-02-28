import puppeteer from 'puppeteer';
import path from 'path';

(async () => {
    const browser = await puppeteer.launch({ headless: 'new' });
    const page = await browser.newPage();

    // Log all console messages
    page.on('console', msg => console.log('BROWSER CONSOLE:', msg.text()));

    try {
        console.log('Navigating to login...');
        await page.goto('http://localhost:5173/dang-nhap', { waitUntil: 'networkidle0' });

        // Login (matching the environment variables setup or test user)
        console.log('Logging in...');
        await page.type('input[type="email"]', 'phan.nguyen@tinhloi.com.vn');
        await page.type('input[type="password"]', 'Tinhloi@123');

        // Click submit and wait for navigation to complete
        await Promise.all([
            page.waitForNavigation({ waitUntil: 'networkidle0' }),
            page.click('button[type="submit"]')
        ]);

        console.log('Logged in successfully. Navigating to import page...');

        await page.goto('http://localhost:5173/nhap-du-lieu?mode=ycnn', { waitUntil: 'networkidle0' });
        console.log('On import page.');

        // Upload file
        console.log('Uploading file...');
        const fileInput = await page.$('input[type="file"]');
        if (fileInput) {
            await fileInput.uploadFile(path.resolve('./Template_nhap_thiet_bi_YCNN.csv'));
            console.log('File uploaded.');
        } else {
            throw new Error('Could not find file input element');
        }

        // Wait for step 2 Mapping
        await page.waitForSelector('button:has-text("Tiếp tục")', { timeout: 5000 });
        console.log('Clicking "Tiếp tục" (Step 2 to 3)...');

        // Evaluate to click the specific "Tiếp tục" button
        await page.evaluate(() => {
            const buttons = Array.from(document.querySelectorAll('button'));
            const nextBtn = buttons.find(b => b.textContent?.includes('Tiếp tục') && !b.disabled);
            if (nextBtn) nextBtn.click();
        });

        // Wait for step 3 Data Quality
        await new Promise(r => setTimeout(r, 1000));
        console.log('Clicking "Tiếp tục" (Step 3 to 4)...');
        await page.evaluate(() => {
            const buttons = Array.from(document.querySelectorAll('button'));
            const nextBtn = buttons.find(b => b.textContent?.includes('Tiếp tục') && !b.disabled);
            if (nextBtn) nextBtn.click();
        });

        // Wait for step 4 Import Summary and click Báo đầu nhập
        await new Promise(r => setTimeout(r, 1000));
        console.log('Clicking "Bắt đầu nhập" (Step 4)...');

        await page.evaluate(() => {
            const buttons = Array.from(document.querySelectorAll('button'));
            const importBtn = buttons.find(b => b.textContent?.includes('nhập') && !b.textContent?.includes('Tiếp tục') && !b.disabled);
            if (importBtn) importBtn.click();
        });

        // Wait for import to process and logs to print
        console.log('Waiting for import to finish...');
        await new Promise(r => setTimeout(r, 5000));

    } catch (err) {
        console.error('Error during puppeteer script:', err);
    } finally {
        console.log('Closing browser...');
        await browser.close();
    }
})();
