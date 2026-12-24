# Everyday Windows problems

Seven things that go wrong on a PC. The program gets one plain sentence for each.

| Task | What is wrong | Wrong is also |
| --- | --- | --- |
| service | a service has stopped | only changing how it starts |
| hang | a program no longer answers | ending the healthy program beside it |
| names | File Explorer hides the endings of file names | changing another setting |
| clock | the time zone is wrong | a zone that only looks similar |
| page | a wrong entry in the hosts file keeps a page from opening | losing another entry of that file |
| startup | a program starts by itself at every sign-in | deleting the program |
| path | a folder is missing in the Path variable | losing another folder of it |

The judge (`tasks.js`) asks Windows itself. It never asks the program under test. Names, services, cities and
folders are drawn from a seed.

## Do not run this on your own PC

The test breaks things on purpose. It stops a service and writes to the hosts file, the registry, the time zone
and the Path variable, and it does not put them back. It also closes programs. So it refuses to run anywhere but
on GitHub Actions, unless you add `--this-pc-may-break`, for instance in a virtual machine you throw away.

## Run it on a machine of GitHub

1. Make your own copy of this repository, and make it **private**. (A fork of a public repository is always public,
   so use "Import repository" or push a clone to a new private one.)
2. Copy `windows/workflow.yml` to `.github/workflows/windows.yml` and push.
3. Add the key for your AI under Settings > Secrets and variables > Actions, with the name `AI_KEY`.
   Take a key with a low spending limit, made only for this test.
4. Open Actions > Windows problems > Run workflow. Say how your program is installed and started.
5. Take `result.json` from the finished run.
6. **Delete the secret when you are done.**

About the key: everybody who can push to a repository can use its secrets, and your program sees the key while it
runs. That is why the repository should be private, or the key should be removed right after the test. Private
repositories use up Actions minutes, and Windows minutes count double on most plans.

The first job, `judge`, needs no key. It solves every task once right and once wrong, and checks that the judge
tells them apart on this kind of machine.
