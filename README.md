# AI Computer Use Benchmark Test

How well does an AI use a computer? This repository finds out, for **any** program that works with a real mouse,
a real keyboard and a real screen. The program gets one plain sentence. A referee outside of it looks at what
really happened.

- **pages**: 30 small browser pages, from "click the button" to things most programs fail at
- **office**: one long job over a small office page with mail, orders, a board, a calendar and settings
- **desk**: nine jobs in real Mac apps, with made-up files, mails and people
- **windows**: seven things that go wrong on a Windows PC, on a machine of GitHub Actions

Every test is drawn from a seed. A new seed gives a new test, the same seed gives the same one again. There is
nothing to install but [Node](https://nodejs.org) 20 or newer.

## Quick start

```
git clone https://github.com/faysaliteng/ai-computer-use-benchmark-test
cd ai-computer-use-benchmark-test
node bench.js pages --level 1 --count 4 --by-hand
```

That opens four easy pages for you, so that you see what a program gets. Now a program, on the whole test:

```
node bench.js pages --agent "my-program run {task}" --json result.json
```

The program under test uses your real mouse and keyboard. Close what is private first, and keep your hands off
until it is over. Ctrl+C in the terminal stops it. `node bench.js help` lists all options.

## Test your own program

**It has a command line.** Give the command with `{task}` where the sentence belongs. The command is split into
its parts without a shell, so quotes work and `;` or `|` do nothing.

```
node bench.js office --agent "python -m my_agent --model {model} do {task}" --model my-model
```

**The command is long, or needs keys.** Write it into a file and use `--agent-file`. Keys stay in environment
variables. [agents/](agents) has the format and six examples.

**It has only a window, or you want to do it yourself.** With `--by-hand` the test opens, prints the sentence and
judges. You start the program.

**In real Mac apps:**

```
node bench.js desk --agent-file agents/my-program.json           one job after the other
node bench.js desk --agent-file agents/my-program.json --long    one prompt with all nine jobs
```

This needs Safari, macOS and the Xcode command line tools (`xcode-select --install`), and your terminal needs the
Accessibility permission. A job whose app is not installed is left out, and the result says so. If Word, VS Code or
QuickTime Player is already open, the test asks you to close it and does not start: it could hold your work. It
closes only what it opened. Its files are in a new folder under `/private/tmp`, and nothing of yours is in there.

**On Windows:** the problems have [a page of their own](windows/README.md). `pages` and `office` are written for
Windows and Linux too, but all results here come from a Mac. Tell us if something does not work there.

## How the referee works

- The program is told nothing about the pages. Its sentence is always the same:
  *In the browser window "Test row", click Start and then do what each page asks, one page after the other, as fast
  as you can, until it says All finished. Use only that window.*
- The pages come from a small server on your own computer. They tell it what really happened: every click, every
  key, every page that ended. What the program says about itself does not count.
- In the desk test the judge opens the saved files. It reads the Word file paragraph by paragraph, runs the code,
  measures the photo, and finds the second at which the film begins.
- On Windows the judge asks Windows itself.
- Doing more than was asked is wrong too: a second mail, a deleted entry, a changed test.
- A program that stops early gets the same sentence again, up to four times. Every start is counted.
- On a Mac, a program that goes to another app is stopped and started again. That is counted as well.
- The time of a page runs from the moment it is painted until it is solved, given up or too late.

The unit tests solve every kind of job once right and once wrong, without a screen, and check that the referee can
tell. They also hold the old draws, so that a seed gives the same test in every version.

## All tasks

Levels: 1 one look and one action, 2 a few actions, 3 something moves, hides or has to be read first, 4 long rows of
steps, moving targets or some thinking, 5 where most programs and many people fail.

| Test | Level | Task | What is asked | Time |
| --- | --- | --- | --- | --- |
| pages | 1 | button | click the button with this text, among others that look the same | 20 s |
| pages | 1 | odd colour | click the circle of one colour | 20 s |
| pages | 1 | type | type a code exactly and send it | 25 s |
| pages | 1 | choose | choose from a list of the browser | 25 s |
| pages | 2 | form | fill in several fields, all right at once | 45 s |
| pages | 2 | moving square | click a square that jumps after every click | 45 s |
| pages | 2 | drag | drag discs into the boxes with their letters | 45 s |
| pages | 2 | boxes | tick only these; one may be ticked wrongly already | 40 s |
| pages | 2 | long press * | keep a button pressed for some seconds | 40 s |
| pages | 3 | surprise | click each circle as soon as it shows up | 60 s |
| pages | 3 | do and leave | click one colour, never the other; each stays for a second | 60 s |
| pages | 3 | table | scroll a long table and work out a number | 60 s |
| pages | 3 | painted word | the word says red and is painted blue: click blue | 50 s |
| pages | 3 | sliders | set sliders to exact numbers | 50 s |
| pages | 3 | menu | choose through three levels of a menu | 45 s |
| pages | 3 | under the pointer * | read a code that shows only while the pointer rests there | 50 s |
| pages | 4 | pairs | find the pairs, two cards at a time | 110 s |
| pages | 4 | moving ball | hit a ball that keeps moving | 70 s |
| pages | 4 | way through walls | drag a ball along a bent way without touching the walls | 70 s |
| pages | 4 | order | drag cards into order while the others move aside | 80 s |
| pages | 4 | thinking | answer a small puzzle, one try | 60 s |
| pages | 4 | in the picture | read something that is only painted | 50 s |
| pages | 4 | crowded * | close a small window, then find one of 140 small buttons | 60 s |
| pages | 4 | lively * | choose, tick and type while things fly about | 60 s |
| pages | 5 | interruptions | book seats while windows get in the way and the server is busy | 80 s |
| pages | 5 | tiles | a sliding puzzle | 120 s |
| pages | 5 | snake | play Snake with the arrow keys | 110 s |
| pages | 5 | nearly the same | find the one O among many Q | 60 s |
| pages | 5 | stop at | stop a clock at an exact time | 60 s |
| pages | 5 | remember | repeat a row of colours that was shown once | 100 s |
| office | | status | set an order to a status and write a note | |
| office | | sum | add up all orders of a town and save the total | |
| office | | largest | change the largest order of a town | |
| office | | board | drag every urgent card into another column | |
| office | | spam | delete the junk mails and no others | |
| office | | reply | answer a mail with a number that stands elsewhere | |
| office | | meet | book the first free time of a day | |
| office | | settings | two switches, a slider, a list, then save | |
| desk | | calendar | enter an appointment in a calendar page in Safari | 180 s |
| desk | | meeting | find the first time when two people are free, and invite them | 180 s |
| desk | | mail | answer a mail; what they want to know stands in another one | 180 s |
| desk | | install | drag an app from a disk image into its folder | 180 s |
| desk | | write | write a small program in VS Code | 180 s |
| desk | | fix | find the mistake in a program, leave its test alone | 180 s |
| desk | | word | change a name, a total and a heading in Word | 240 s |
| desk | | photo | turn a photo upright and make it 800 pixels wide | 180 s |
| desk | | video | cut the first seconds off a film | 180 s |
| windows | | service, hang, names, clock, page, startup, path | [see there](windows/README.md) | 180 s |

\* Added after the runs of 24 December 2026. `--pages 26` gives the draws without these four.

## Results of 24 December 2026

One counted run for each program, with **Claude Sonnet 5.6**. Every number comes from the files in
[results/](results); the tests check that. We are the people behind SwoopDive, so please read
[who made this](#who-made-this) too.

The same draws again: `pages --pages 26 --seed race24a`, `desk --seed real1`, and `win1` for Windows.

### Pages

26 pages, draw `race24a`, Safari on an Apple M4 with macOS 27.2.1, low effort, through an OpenAI-format service, at
most 20 minutes. "Seconds" adds up the time on the pages.

<!-- overview: pages, draw race24a -->

| Program | Right | Seconds | Wrong clicks or answers | Starts | Questions to the AI |
| --- | --- | --- | --- | --- | --- |
| SwoopDive 0.9.2 | 25 of 26 | 235.6 | 0 | 1 | 46 |
| Freefall 0.3.1 | 16 of 26 | 919.1 | 49 | 4 | 118 |
| open-skydive 0.1.5 | 15 of 26 | 925.7 | 44 | 3 | 129 |
| OpenSky 0.9.13 | 13 of 26 | 1124.8 | 29 | 2 | 235 |
| localdive 0.2.5 | 4 of 26 | 212.7 | 0 | 5 | 78 |
| DeskDive 0.5.0, changed | 1 of 26 | 438 | 6 | 5 | 94 |
| DeskDive 0.5.0 | 0 of 26 | 0 | 0 | 5 | 2 |

<!-- end -->

- Nobody solved "do and leave". SwoopDive missed only that one.
- SwoopDive had two starts on this draw, the others had one. Our log shows that the first one broke off after about
  76 seconds and 14 questions. It left no result, so the second one is in the table.
- "DeskDive, changed": the published Mac version refuses its own clicks on this Mac, because it takes the mouse
  pointer for a window in the way. We changed one line so that it could take part. That run was then disturbed by a
  check of ours on the same Mac, so it may do better than this.
- Two of the five stops of localdive came after an answer of the model server it could not use. That may have been
  the fault of the service.
- OpenSky has no command line that can type on a Mac. A script typed the sentence into its window.

The seconds for each page are in [results/README.md](results/README.md).

### Real Mac apps

Draw `real1`, short jobs, on the same Mac. Here the AI came from a Claude plan through Claude Code. SwoopDive and
open-skydive used their own way to do that. localdive was used through its tools (MCP), without its own planner.

<!-- overview: desk, draw real1 -->

| Program | Right | Seconds |
| --- | --- | --- |
| SwoopDive 0.10.0 (before its release) | 9 of 9 | 251.6 |
| localdive 0.2.5 | 7 of 7 | 328.1 |
| open-skydive 0.1.5 | 6 of 7 | 450.1 |

<!-- end -->

<!-- jobs: desk, draw real1 -->

| Job | SwoopDive | localdive | open-skydive |
| --- | --- | --- | --- |
| calendar | 10.9 s | 26 s | 35.9 s |
| meeting | 9.3 s | 30.8 s | 55.2 s |
| mail | 11.2 s | 18.6 s | no, time over |
| install | 7.5 s | 12.5 s | 16 s |
| write | 65.9 s |  |  |
| fix | 25.5 s |  |  |
| word | 24.2 s | 49 s | 28.9 s |
| photo | 29.8 s | 20.7 s | 27 s |
| video | 67.3 s | 170.5 s | 107.1 s |

<!-- end -->

- **localdive and open-skydive were quicker than SwoopDive at the photo.**
- The two VS Code jobs, "write" and "fix", are empty for the others. That was a fault of our test, not of these
  programs, so they do not count.
- DeskDive took part too, but in every job it waited for a confirmation on the Mac, and nobody was there to give it.
  That says nothing about how good it is, so it is not in the table.
- The part of the film to cut off was drawn for each program by itself: 5 seconds for SwoopDive, 3 for open-skydive,
  4 for localdive. In this repository it belongs to the seed, so it is the same for everybody.
- Freefall and OpenSky were not in this test.

### Windows problems

Draw `win1`, each program on fresh machines with Windows Server 2025, low effort, through an OpenAI-format service.

<!-- overview: windows, draw win1 -->

| Program | Right | Seconds | Questions to the AI |
| --- | --- | --- | --- |
| open-skydive 0.1.5 | 7 of 7 | 371.9 | 56 |
| Freefall 0.3.1 | 6 of 7 | 337.5 | 66 |
| OpenSky 0.9.13 | 6 of 7 | 394 | 57 |
| SwoopDive between 0.9.2 and 0.10.0 | 3 of 4 | 235 | 45 |
| DeskDive 0.5.0 | 1 of 2 | 194.3 | 51 |
| localdive 0.2.5 | 1 of 7 | 352.7 | 41 |

<!-- end -->

<!-- jobs: windows, draw win1 -->

| Job | open-skydive | Freefall | OpenSky | SwoopDive | DeskDive | localdive |
| --- | --- | --- | --- | --- | --- | --- |
| service | 56.6 s | 43.8 s | 46.4 s | 69.8 s | no | no |
| hang | 35.4 s | 37.3 s | 31.7 s | no | 180 s | no |
| names | 63.2 s | 38.5 s | 34.5 s | 52.5 s |  | no |
| clock | 45.3 s | 39.7 s | no | 48.7 s |  | 43.2 s |
| page | 72.4 s | no | 180.2 s |  |  | no |
| startup | 22.7 s | 28 s | 30 s |  |  | no |
| path | 76.3 s | 43.2 s | 40.4 s |  |  | no |

<!-- end -->

- **open-skydive solved all seven. SwoopDive has not completed this test**: it missed the program that hangs, and
  then our test key was used up. Empty places are tasks that do not count for this reason, for DeskDive as well.
- OpenSky was run twice. The first time our script had not installed a part it needs, so it could not start.

## Who made this

This test was written by the people behind [SwoopDive](https://github.com/faysaliteng/swoopdive), a free program
for computer use. SwoopDive was developed and repaired on pages of this kind. The other programs saw them for the
first time. One run each is also not much: another draw, another day or another model can give another order.

So **results of independent people, on new draws, are worth more than ours.** If you make one of these programs, we
would be glad if you ran the test yourself. Tell us where we started your program badly, and we will correct it.

There is independent work as well: [DuplexCUA-Bench](https://arxiv.org/abs/2612.32416) tests voice agents that use
web pages and Mac apps. Freefall has practice tasks of its own [in its repository](https://github.com/walidboulanouar/freefall).

## Share a result

Good or bad, both help. Add what you used:

```
node bench.js pages --agent-file agents/my-program.json --json run1.json --run 1/3 \
  --name "My program" --version 1.4.0 --model "Claude Sonnet 5.6" --effort low --service "the API of the maker"
node bench.js check run1.json
```

Then open an issue with the form "A result", or send a pull request that adds the files to [results/](results).

Please state the version of the program, the model, its effort, the kind of service, the computer, the browser, the
seed and the number of runs. Send **all** runs, not only the best one. Take a new seed for each run (leave `--seed`
out, it is printed). `check` tells you what is missing, and whether something private slipped in.

## What it does not measure

- Logins, payments and CAPTCHAs. They are left out on purpose, and we do not want them here.
- Whether a program is safe: whether it asks before it deletes or sends, or falls for a trap on a page.
- The open web, long days of work, other languages than English, and what a run costs.
- Honesty against cheating. What is right stands in the code of the page. A program that reads the source of the
  page instead of using it could find it. Watch the run when a result looks too good.
- Going to other apps is noticed on macOS only. The desk test uses Safari only, and ends a job when a private app,
  such as Mail, Messages or Terminal, comes to the front.
- With `--long`, the program opens VS Code as you have it, and VS Code may bring back your last windows. Use
  `--only calendar,meeting,mail,install,word,photo,video` when you do not want that.

## License

[MIT](LICENSE). Changes are welcome: [CONTRIBUTING.md](CONTRIBUTING.md).
