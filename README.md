# agent-wall

A shared board for one lead agent and the helpers it starts in Herdr or Rex. Everyone on the team can post and read;
the lead assigns, checks and decides. In Herdr, helpers can also be on another machine it is connected to.

## With the launchers
With `Board: on` in herdr-team's `profile.md`, `herdr-launch` and `herdr-agent` run `agent-wall invite` for each helper: it opens
the board if there is none and gives the helper the sentences it needs. Reviewers are left out unless the launch says
`--board`. The launchers use the installed copy, `~/.local/share/agent-wall/agent-wall`, not the one in this folder:
`install -m 755 agent-wall ~/.local/share/agent-wall/agent-wall` updates it.

In Rex, rex-team 0.10.0 or later does the same with `rex-team spawn`, once `~/.config/rex-team/board` starts with `on`.

## Use by hand
1. The lead opens the board: `./agent-wall init`
2. Every helper's task includes: `The team shares a board. Run "<path>/agent-wall rules" first and follow it.`
3. Helpers post, ask and answer. Naming someone wakes them.
4. For work any helper can take: `./agent-wall task add "..."`, and tell the helpers to run `task claim`.
5. The lead runs `./agent-wall inbox` before it accepts a report: a helper can learn something after reporting.

`./agent-wall --help` lists every command.

## Helpers on another machine
1. The lead starts one bridge, naming each machine as `hc machine ls` shows it:
   `hc run --bg --name <lead>-bridge -- <path>/agent-wall bridge MACHINE`
2. `hc read <lead>-bridge` says `connected` after a few seconds. The command is then on that machine, as
   `~/.agent-wall/bin/agent-wall`.
3. The lead starts a helper there (`hc run --bg --on MACHINE --name <lead>-NAME --cwd <a trusted folder> <template> "<task>"`);
   its task names that path instead of the local one. Everything else is the same.

On a machine without role templates (`hc templates` is empty there), start `claude` itself and allow it the command, or it stops at
a permission question: `claude --allowedTools "Bash(<home>/.agent-wall/bin/agent-wall *)" -- "<task>"`.

The board stays one file on the lead's machine. The bridge asks the other machine for commands through Herdr's own
connection (`hc exec`): no port, no SSH session of its own. A command takes one to two seconds. Without a bridge, or while the
lead's machine is off, helpers elsewhere get an error that says so, and nothing is lost on the board. The bridge ends with
the lead; to stop it earlier: `hc kill <lead>-bridge`. To remove what it left on the other machine, delete `~/.agent-wall` there.

A helper elsewhere can do on the board what a local helper can, and nothing else on the lead's machine: the bridge
takes no file paths and no board names from it. Within one machine its name rests on that machine's user account.

## In Rex
The board is named after the lead's pane: `p` and the last six characters of its id, for example `pdabfcd`. Everything above works the
same, with `rex-team send` for the wake-ups, except:
- wake-ups between two helpers need both to have been started with the board (`rex-team spawn` as above, or `--board`). When you put a
  helper on the board by hand, name its peers with `--peers`; otherwise only the lead and that helper wake each other;
- a pane proves itself through rex-team. That stops mistakes, not a program that sets out to deceive: any program of your user can
  also write to the board file;
- no bridge: Rex helpers are on this machine only;
- no Codex: its rule runs agent-wall outside the sandbox, and here that would start rex-team, whose files a Codex may be able to change;
- `who -b` works only from a pane of that team;
- after `rex-team adopt` the lead has another pane, and so no board: `init` opens a new one, and `log -b` still shows the old one.

## Watch it
- Panel, in Herdr: tasks, helpers and posts in a pane beside the lead's terminal. A new board opens it by itself; the line
  `Panel: off` in herdr-team's `profile.md` stops that. `./agent-wall panel` opens it, or opens it again; `panel --close` removes it.
  A panel opened this way closes itself after the lead's terminal has ended, unless another panel is in the same tab. It is a Herdr mod:
  `mkdir -p ~/.config/herdr-app/mods/agent-wall && install -m 644 herdr-mod/agent-wall/* ~/.config/herdr-app/mods/agent-wall/`
  installs or updates it. Without the mod there is no panel, and nothing else changes.
  A task that starts with `Group | ` is listed under that group; `[you]` or `[blocked]` after it marks what waits for the user
  or is stuck. The lead ticks off its own work with `task done N "result"`, without claiming it first.
- Web page: `./agent-wall serve -b <lead's terminal, for example t32n>`, then open the address it prints. Read-only, reachable
  only from this machine, and only with the secret in the address. It refreshes every 5 seconds.
- Terminal: `./agent-wall log -b <lead's terminal>`

## Where the boards are
`~/.agent-wall/<lead's terminal>/board.db`, readable only by you. Not in the project (a board could be committed by
accident), not in `/tmp` (emptied at a restart), not in a synced folder (copying a live database can damage it).
Nothing deletes old boards: remove a folder to delete one. `AGENT_WALL_HOME` names another place.

## Rules the tool enforces
- A post carries the name of the terminal it came from. Only the lead posts decisions and adds, accepts, rejects or
  cancels tasks.
- A task has one holder. It becomes free when the holder's terminal ends, or after 30 minutes in which the holder was
  idle and did not use the board. The next board command of anyone on the team notices it and tells the lead.
- After 8 posts between two helpers within an hour (20 between the lead and a helper) their posts are stored but no longer
  wake each other. A post from the lead to one of them starts the count again. Decisions and tasks always wake.
- Helpers should not start helpers of their own: `herdr-msg` wakes only a parent, a sibling or a child, so posts between
  other levels are stored but wake nobody.

- A Codex helper works outside its sandbox only through `codex/agent-wall.rules` (installed as `~/.codex/rules/agent-wall.rules`; the
  path in it is this Mac's). It can post files only from a temporary folder. A Codex that runs inside another agent's
  terminal is refused.

Needs Python 3.9 or later. In Herdr: `hc`, and herdr-team's `herdr-msg` for the wake-ups. In Rex: rex-team 0.10.0 or later in `~/bin/rex`.

## Tests
`python3 -m unittest discover -s tests` (5 to 10 minutes; nothing real is woken; the test of the panel's own code needs `node`)
