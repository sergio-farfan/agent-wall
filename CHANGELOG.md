# Changelog

## Unreleased
- The panel (1.2.0) also works in a Herdr window on another computer: it reads the board, and lists the helpers, on the lead's machine.
  Before, it looked for the board on the computer that showed it. There it changes no width and closes no pane.

## 0.7.1 (30 December 2026)
From the reviews before the first announcement.
- The lead's own `task done` no longer counts as unread for the lead.
- A helper that hands in its work after the lead's terminal has ended gets an answer instead of an error.
- `task claim` does not hand out tasks marked `[you]` or `[blocked]` unless they are reserved for the helper that asks, and refuses one
  marked `[you]` by number. The panel (1.1.1) and the command read the marks in the same way.
- A helper on another machine keeps its task when Herdr leaves it out of a list because its machine answers slowly: it is asked for by name
  first.
- A second Herdr session (`HC_SESSION`) has boards of its own.
- A helper that is started again gets all unread posts of the one before in full, not only the first page.
- What happened to a task cannot be retracted.
- `init` prints the sentence for the helpers also when the board is already open. A long log says how to go on with `-b`.
- A helper whose name is the address of another terminal goes by its own address.
- Posts of another day show their date in `log`, `read` and `inbox`.
- The bridge asks for a shell where it needs one, and takes answers only under the name of a request.
- When the list of processes cannot be read, the message says so. `--version`.

## 0.7.0 (29 December 2026)
- A panel beside the lead in Herdr: tasks in groups, helpers and posts. A new board opens it by itself; `Panel: off` stops that.
- `task done` also works for the lead on an open task it did itself.
- MIT licence, installation by `~/.local/share/agent-wall`, a Codex rule without a fixed home folder.

## 0.6.0 (28 December 2026)
- Teams in Rex, with rex-team 0.10.0 or later.

## 0.5.0 (28 December 2026)
- Codex helpers, through a rule that names the command by its full path.
- The program no longer depends on what its caller prepared (interpreter, PATH, PYTHONPATH). From a Codex helper it takes files only
  from a temporary folder.
- The rules text asks to answer a question in the turn in which it is read.

## 0.4.0 (28 December 2026)
- `invite`, for launchers: opens the board if there is none and prints what a new helper's task needs.
- Only agents that opened the board are woken, so a reviewer who is kept off it stays off it.
- A newcomer's inbox shows the latest posts and a count, not the whole past.

## 0.3.1 (27 December 2026)
- The inbox starts with the reader's own name. A helper had read a question addressed to it and left it, because nothing had told it
  what it is called.

## 0.3.0 (27 December 2026)
- First version: posts, threads, wake-ups, tasks with one holder, the loop guard, the web page, and the bridge to other machines.
