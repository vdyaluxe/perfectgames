/* Capture selected portfolio screenshots into docs/screenshots/. */
const puppeteer = require('puppeteer-core');
const fs = require('fs');
const path = require('path');

const OUT = path.join(__dirname, '..', 'docs', 'screenshots');
fs.mkdirSync(OUT, { recursive: true });
const wait = ms => new Promise(r => setTimeout(r, ms));

(async () => {
  const browser = await puppeteer.launch({
    executablePath: process.env.PG_CHROME_PATH || '/tmp/chrome/chrome-linux64/chrome',
    headless: 'new',
    args: ['--no-sandbox', '--disable-setuid-sandbox', '--disable-dev-shm-usage', '--force-color-profile=srgb', '--font-render-hinting=none'],
  });
  const errors = [];
  const page = await browser.newPage();
  page.on('pageerror', e => errors.push(e.message.slice(0, 120)));
  await page.setViewport({ width: 1280, height: 820, deviceScaleFactor: 1 });

  const shot = name => page.screenshot({ path: path.join(OUT, name) });

  // ---------- 1. hub ----------
  await page.goto('http://localhost:8080/', { waitUntil: 'networkidle0', timeout: 30000 });
  await wait(900);
  await shot('01-hub.png');
  console.log('hub done');

  // ---------- 2. sequence mid-game ----------
  await page.goto('http://localhost:8080/sequence', { waitUntil: 'networkidle0' });
  await wait(400);
  await page.click('#btnBots');
  await wait(300);
  await page.click('#botStart'); // 2 bots default -> 3 players solo
  await wait(1500);
  // human is first (seat order); place a chip
  await page.click('#hand .card.selectable'); // select first playable
  await wait(300);
  const tgt = await page.$('.cell.target');
  if (tgt) { await tgt.click(); await wait(900); }
  await shot('02-sequence.png');
  console.log('sequence done');

  // ---------- 3. uno mid-game ----------
  await page.goto('http://localhost:8080/uno', { waitUntil: 'networkidle0' });
  await wait(400);
  await page.click('#btnBots');
  await wait(300);
  await page.click('#botStart');
  await wait(9000); // let bots play a few turns; human may need a move -> bots wait. play if our turn
  const canPlay = await page.evaluate(() => !!document.querySelector('#hand .card.playable, #hand .card'));
  if (canPlay) {
    const myTurn = await page.evaluate(() => (document.getElementById('turnBanner') || {}).textContent || '');
    if (/Your turn/i.test(myTurn)) {
      const c = await page.$('#hand .card.playable');
      if (c) { await c.click(); await wait(700); }
    }
  }
  await shot('03-uno.png');
  console.log('uno done');

  // ---------- 4. ludo board ----------
  await page.goto('http://localhost:8080/ludo', { waitUntil: 'networkidle0' });
  await wait(400);
  await page.click('#btnBots');
  await wait(300);
  await page.click('#botStart');
  await wait(2500);
  await shot('04-ludo.png');
  console.log('ludo done');

  console.log('ERRORS:', errors.length ? errors.join(' | ') : 'none');
  await browser.close();
})();
