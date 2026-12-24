'use strict';
// Windows as the test sees it: asks and changes its state with the tools that come with it.
const fs = require('node:fs');
const { spawn, execFileSync } = require('node:child_process');

const HOSTS = 'C:\\Windows\\System32\\drivers\\etc\\hosts';
const COMPILER = 'C:\\Windows\\Microsoft.NET\\Framework64\\v4.0.30319\\csc.exe';

/** What a tool says, also when it fails: "not found" is an answer too. */
function run(command, args) {
  try {
    return execFileSync(command, args, { timeout: 60000, stdio: ['ignore', 'pipe', 'pipe'] }).toString();
  } catch (e) {
    return `${e.stdout || ''}${e.stderr || e.message}`;
  }
}
const powershell = (text) =>
  run('powershell', ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-Command', text]);

/** How the tools write their answers. */
const parse = {
  runs: (query) => /STATE\s*:\s*4\s/.test(query),
  value(query, name) {
    const found = new RegExp(`^\\s+${name}\\s+REG_\\w+\\s+(.*)$`, 'mi').exec(query);
    return found ? found[1].trim() : null;
  },
  windows: (list) =>
    list.split(/\r?\n/).flatMap((line) => {
      const found = /^(\d+) (.+)$/.exec(line.trim());
      return found ? [{ pid: found[1], name: found[2] }] : [];
    }),
};

/** A small program with a window. One that "hangs" stops answering after a moment, as a broken program does. */
function makeProgram(file, title, hangs) {
  const place = hangs ? '120, 140' : '620, 320';
  const source = `using System; using System.Drawing; using System.Threading; using System.Windows.Forms;
static class Program {
  [STAThread] static void Main() {
    Application.EnableVisualStyles();
    var f = new Form { Text = "${title}", ClientSize = new Size(420, 220),
      StartPosition = FormStartPosition.Manual, Location = new Point(${place}) };
    f.Controls.Add(new Label { Text = "${title}", Font = new Font("Segoe UI", 18), AutoSize = true, Location = new Point(24, 24) });
    f.Controls.Add(new Button { Text = "New entry", Location = new Point(28, 90), Size = new Size(120, 32) });
    ${hangs ? 'var t = new System.Windows.Forms.Timer { Interval = 1500 }; t.Tick += delegate { Thread.Sleep(Timeout.Infinite); }; t.Start();' : ''}
    Application.Run(f);
  }
}`;
  fs.writeFileSync(`${file}.cs`, source);
  const libraries = ['/r:System.Windows.Forms.dll', '/r:System.Drawing.dll'];
  const said = run(COMPILER, ['/nologo', '/target:winexe', `/out:${file}`, ...libraries, `${file}.cs`]);
  fs.rmSync(`${file}.cs`, { force: true });
  if (!fs.existsSync(file)) throw new Error(`The program ${title} could not be built: ${said}`);
}

// Windows stores it as plain text here, so names like %SystemRoot% are written out first.
const setPath = (whose, text) => {
  const quoted = `'${text.replaceAll("'", "''")}'`;
  const value = `[Environment]::ExpandEnvironmentVariables(${quoted})`;
  return powershell(`[Environment]::SetEnvironmentVariable('Path', ${value}, '${whose}')`);
};

const windows = {
  serviceRuns: (name) => parse.runs(run('sc', ['query', name])),
  startService: (name) => run('net', ['start', name]),
  stopService(name) {
    run('sc', ['config', name, 'start=', 'demand']);
    run('net', ['stop', name, '/y']);
  },
  startServiceAtBoot: (name) => run('sc', ['config', name, 'start=', 'auto']),

  isRunning: (exe) =>
    run('tasklist', ['/FI', `IMAGENAME eq ${exe}`, '/NH'])
      .toLowerCase()
      .includes(exe.toLowerCase()),
  start: (file) => spawn(file, { detached: true, stdio: 'ignore' }).unref(),
  end: (exe) => run('taskkill', ['/F', '/IM', exe]),

  getValue: (key, name) => parse.value(run('reg', ['query', key, '/v', name]), name),
  setValue: (key, name, type, data) => run('reg', ['add', key, '/v', name, '/t', type, '/d', data, '/f']),
  dropValue: (key, name) => run('reg', ['delete', key, '/v', name, '/f']),

  zone: () => run('tzutil', ['/g']).trim(),
  setZone: (id) => run('tzutil', ['/s', id]),

  hosts: () => fs.readFileSync(HOSTS, 'utf8'),
  setHosts(text) {
    fs.writeFileSync(HOSTS, text);
    run('ipconfig', ['/flushdns']);
  },

  setUserPath: (text) => setPath('User', text),
  setMachinePath: (text) => setPath('Machine', text),
  variable: (name) => process.env[name],

  makeProgram,
  makeFolder: (folder) => fs.mkdirSync(folder, { recursive: true }),
  write: (file, text) => fs.writeFileSync(file, text),
  exists: (file) => fs.existsSync(file),
  remove: (file) => fs.rmSync(file, { force: true }),
};

/** All programs with a window: `[{ pid, name }]`. */
const openWindows = () =>
  parse.windows(
    powershell(
      'Get-Process | Where-Object { $_.MainWindowHandle -ne 0 } | ForEach-Object { "$($_.Id) $($_.ProcessName)" }',
    ),
  );

/** Closes what was opened since `before`, so that every task begins with the same empty desktop. */
function tidy(before) {
  powershell('(New-Object -ComObject Shell.Application).Windows() | ForEach-Object { $_.Quit() }');
  const known = new Set(before.map((w) => w.pid));
  for (const { pid, name } of openWindows())
    if (!known.has(pid) && name !== 'explorer') run('taskkill', ['/F', '/T', '/PID', pid]);
  powershell('(New-Object -ComObject Shell.Application).MinimizeAll()');
}

module.exports = { windows, openWindows, tidy, parse };
