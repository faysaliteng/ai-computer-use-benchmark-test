# How the programs were started

One file for each program that was in the runs of 24 December 2026, with the command that was used, as far as it
can be used by others. We are not the makers of these programs, except SwoopDive. Their own READMEs are the better
guide, and corrections are welcome.

```
node bench.js pages --pages 26 --seed race24a --browser Safari --agent-file agents/freefall.json --model claude-sonnet-5.6
```

There are no keys in these files, only the names of environment variables. `needs` lists them:

| Variable | What it is |
| --- | --- |
| `AI_URL` | the address of your AI service, for example `https://api.example.com/v1` |
| `ANTHROPIC_API_KEY`, `SWOOPDIVE_AI_KEY`, `OPENSKY_CUSTOM_API_KEY` | your key, under the name the program expects |
| `SWOOPDIVE_DIR`, `OPENSKY_DIR` | the folder with the source of the program, ready to run |
| `FREEFALL_PYTHON`, `OPENSKYDIVE_PYTHON`, `LOCALDIVE_PYTHON` | the Python of the environment it is installed in |
| `DESKDIVE_BIN` | the built program |
| `OPENSKY_ELECTRON` | the Electron program inside `node_modules/electron/dist` of OpenSky |

- **DeskDive** and **localdive** take the address of the service from a settings file. Put yours into
  `deskdive.toml`. localdive only reads its own `config.toml`; `localdive.toml` shows what was in it.
- **OpenSky** has a window and no command line that can type on a Mac. `opensky-start.js` is ours: it starts the
  app unchanged, types the sentence into it, and presses "Carry on" or "Try again" when the app offers it.
- All of them were told to work without asking first. They then use your real mouse and keyboard.

## Your own file

```json
{
  "name": "My program",
  "needs": ["MY_KEY"],
  "env": { "MY_SETTINGS": "{here}/my-settings.toml" },
  "command": ["my-program", "run", "{task}", "--model", "{model}"]
}
```

`command` is a list, or one line that is split as `--agent` is. `node bench.js help` lists the words in braces.
