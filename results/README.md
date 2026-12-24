# Results

One JSON file for each run. `node bench.js check <file>` says whether it is complete, and `node bench.js table`
prints these tables from all files in this folder. What has to be known to read them is in the
[main README](../README.md#results-of-24-december-2026) and in the `note` of each file.

To add yours: put the files here, named `<date>-<test>-<seed>-<program>.json`, then run

```
node bench.js table --into results/README.md
```

and add a pair of marks below for a new draw. Please add **all** runs you made, not only the best one.

| In the file | What it is |
| --- | --- |
| `draw` | the seed and the options that give the same test again |
| `program` | name, version, and what was changed in it, if anything |
| `ai` | model, effort, and the kind of service it came from |
| `run` | which run this is, of how many |
| `result` | how many were right, and the seconds; `clock` is the time from the first start to the end |
| `list` | every page or job; `skipped` says why it does not count |

## Pages, draw race24a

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

Seconds for each page:

<!-- jobs: pages, draw race24a -->

| Job | SwoopDive | Freefall | open-skydive | OpenSky | localdive | DeskDive, changed | DeskDive |
| --- | --- | --- | --- | --- | --- | --- | --- |
| type | 4.5 s | 5.3 s | 4.3 s | 11.1 s | 17.7 s | no |  |
| odd colour | 3.8 s | 3.8 s | 4.9 s | 7.7 s | 13.2 s | no |  |
| choose | 4.8 s | 4.3 s | 7.4 s | 5.3 s | 12.1 s | no |  |
| pairs | 17.4 s | no | no | no | no | no |  |
| do and leave | no | no | no | no | no | no |  |
| nearly the same | 16.1 s | 55.5 s | 34 s | 17.4 s | 39.8 s | 18.1 s |  |
| surprise | 12.9 s | no | no | no |  | no |  |
| sliders | 5.3 s | 15.2 s | no | no |  | no |  |
| table | 7.6 s | no | no | no |  | no |  |
| in the picture | 12.8 s | 7 s | 8.9 s | 11.2 s |  | no |  |
| tiles | 5.6 s | 6.9 s | 5.2 s | 37.4 s |  |  |  |
| way through walls | 5.5 s | no | no | no |  |  |  |
| moving ball | 4.9 s | no | no | no |  |  |  |
| remember | 13.4 s | no | no | no |  |  |  |
| menu | 3.9 s | 17.2 s | 18.8 s | 14.1 s |  |  |  |
| thinking | 5.6 s | 4.7 s | 4.4 s | 8.3 s |  |  |  |
| button | 3.2 s | 3.5 s | 2.8 s | 4 s |  |  |  |
| painted word | 9.5 s | no | no | 48 s |  |  |  |
| drag | 5.7 s | 10.2 s | 6.1 s | no |  |  |  |
| interruptions | 13.3 s | 16.8 s | 36 s | 40.1 s |  |  |  |
| snake | 17.2 s | no | no | no |  |  |  |
| form | 4.7 s | 21.6 s | 15.4 s | 23.4 s |  |  |  |
| order | 6.9 s | 6.6 s | 4.5 s | no |  |  |  |
| stop at | 21.6 s | 24.7 s | 23.5 s | no |  |  |  |
| boxes | 4.4 s | 20.9 s | 4.6 s | 16.9 s |  |  |  |
| moving square | 5.1 s | no | no | no |  |  |  |

<!-- end -->

An empty place means that the program never reached this page.

## Real Mac apps, draw real1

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

## Windows problems, draw win1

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
