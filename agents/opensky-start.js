'use strict';
// OpenSky has a window and no command line that can type. This starts its own app unchanged, types the sentence
// into its bar, and presses the button it offers itself ("Carry on", "Try again") when it stops, as a person would.
const { app } = require('electron');
const fs = require('node:fs');
const path = require('node:path');

const { BENCH_TASK, BENCH_MODEL, BENCH_DATA, OPENSKY_CUSTOM_BASE_URL, OPENSKY_DIR } = process.env;
const settings = {
  ...{ onboarded: true, provider: 'custom', customBaseUrl: OPENSKY_CUSTOM_BASE_URL },
  ...{ models: { custom: BENCH_MODEL }, reviewMode: 'never', asksLess: true },
  ...{ voice: false, autoListen: false, localVoice: false, automaticUpdates: false, slow: false },
  shareControls: true,
};
fs.mkdirSync(BENCH_DATA, { recursive: true });
fs.writeFileSync(path.join(BENCH_DATA, 'preferences.json'), JSON.stringify(settings));
app.setPath('userData', BENCH_DATA); // settings of its own, not yours

const began = Date.now();
const say = (...words) => console.log(`[${((Date.now() - began) / 1000).toFixed(1)}]`, ...words);
const inPage = (page, code) => page.executeJavaScript(code).catch((e) => say('page:', e.message));

let given = false;
let ends = 0;
function ended(page, what) {
  const offers = JSON.stringify(what.notice || {});
  const button = ['carry', 'retry'].find((name) => offers.includes(`"act":"${name}"`));
  say(`end ${++ends}: ${what.kind}`);
  if (button && ends <= 40) {
    say(`presses ${button}`);
    return inPage(page, `sky.send('next', '${button}')`);
  }
  setTimeout(() => app.quit(), 300);
}

app.on('web-contents-created', (_, page) => {
  const send = page.send.bind(page);
  page.send = (channel, ...words) => {
    if (channel === 'ui' && words[0] !== 'status') say('ui', JSON.stringify(words).slice(0, 400));
    if (channel === 'ui' && words[0] === 'end') setTimeout(() => ended(page, words[1] || {}), 350);
    return send(channel, ...words);
  };
  page.on('did-finish-load', () => {
    if (given || !/bar\.html/.test(page.getURL())) return;
    given = true;
    setTimeout(() => inPage(page, `sky.send('command', ${JSON.stringify(BENCH_TASK)})`), 700);
  });
});
for (const signal of ['SIGINT', 'SIGTERM']) process.on(signal, () => app.exit(0));

require(path.join(OPENSKY_DIR, 'app', 'main.js'));
