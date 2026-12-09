const puppeteer = require('puppeteer-core');
const path = require('path');

(async () => {
  try {
    const chromePath = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
    console.log('Launching Chrome from:', chromePath);
    
    const browser = await puppeteer.launch({
      executablePath: chromePath,
      headless: 'new',
      args: ['--no-sandbox', '--disable-setuid-sandbox']
    });
    
    const page = await browser.newPage();
    await page.setViewport({ width: 1280, height: 960 });
    
    console.log('Navigating to http://localhost:3000/dashboard/bilgi...');
    await page.goto('http://localhost:3000/dashboard/bilgi', { waitUntil: 'networkidle2', timeout: 30000 });
    
    const targetPath = require('path').resolve(process.argv[2] || 'AdSphere_Dokumantasyon.pdf');
    await page.pdf({
      path: targetPath,
      format: 'A4',
      printBackground: true,
      margin: { top: '12mm', right: '12mm', bottom: '12mm', left: '12mm' }
    });
    
    console.log('SUCCESS: Full PDF Generated at:', targetPath);
    await browser.close();
  } catch (err) {
    console.error('PDF Generation Failed:', err.message);
    process.exit(1);
  }
})();
