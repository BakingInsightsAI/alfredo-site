/* One place that says which browser a check drives.

   Safari is what the site is read in, and Safari is not Chromium: the
   pinned header fault that started this was seen there first. Every
   check that can run in both takes ENGINE=webkit and otherwise uses the
   Chromium that is already installed.

       ENGINE=webkit node checks/pin.js                                */
const playwright = require('playwright');
const NAME = (process.env.ENGINE || 'chromium').toLowerCase();
if (!['chromium', 'webkit'].includes(NAME)) {
  console.log(`\n  ENGINE must be chromium or webkit, not "${NAME}"`);
  process.exit(1);
}
const launch = async () => {
  if (NAME === 'webkit') return playwright.webkit.launch();
  return playwright.chromium.launch({
    executablePath: process.env.CHROME || '/opt/pw-browsers/chromium-1243/chrome-linux64/chrome',
    args: ['--no-sandbox', '--headless=new'],
  });
};
module.exports = { ENGINE: NAME, launch };
