'use strict';
// Runs a program over one of the browser tests, the same way for every program.
const { start, sleep } = require('./program.js');
const screen = require('./screen.js');

const LOOK = 200; // ms between two looks

/**
 * Gives the program the sentence, and gives it again when it stops before the test is over, as a person would.
 * Every start is counted. The rules:
 *  - `limit`  seconds for everything; 0 is no limit
 *  - `again`  how often the sentence may be given again
 *  - `guard`  a program that is in another app than the test window for two looks, a second apart, is stopped,
 *             the window comes back, and the sentence is given again (macOS only)
 */
async function race({ program, values, isOver, limit, again, guard, onStart = () => {} }) {
  const began = Date.now();
  const clock = () => (Date.now() - began) / 1000;
  const home = guard ? screen.frontApp() : null;
  const result = { why: '', clock: 0, starts: 0, left: 0, leftTo: [], failed: '', said: '' };

  while (!isOver() && !result.why) {
    if (result.starts > again) {
      result.why = `stopped by itself ${result.starts} times`;
      break;
    }
    result.starts++;
    const thisStart = Date.now();
    const it = start(program, values);
    onStart(it);
    let away = 0;
    for (let look = 1; !it.gone && !isOver(); look++) {
      await sleep(LOOK);
      if (limit && clock() > limit) {
        result.why = `limit of ${limit} s`;
        break;
      }
      if (!home || look % 5) continue;
      const front = screen.frontApp();
      away = front && front.name !== home.name ? away + 1 : 0;
      if (away < 2) continue;
      result.left++;
      result.leftTo.push(front.name);
      await it.stop();
      screen.bringBack(home);
      await sleep(700);
      break;
    }
    if (isOver()) result.why = 'all done';
    await it.stop();
    result.said = it.said;
    if (it.failed) {
      result.failed = it.failed;
      result.why = 'could not be started';
    }
    // A program that ends at once should not be started five times within a second.
    if (!result.why && Date.now() - thisStart < 1500) await sleep(1500);
  }
  result.why ||= 'all done';
  result.clock = +clock().toFixed(1);
  return result;
}

module.exports = { race };
