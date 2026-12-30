# Design notes

Author: Sergio Farfan. December 2026.

## Decisions
| Decision | Reason |
|---|---|
| One Python file, standard library only | It has to run on every machine a helper runs on. A load test with 100 agents had no errors (slowest delivery 226 ms) |
| Separate from herdr-team and rex-team | Both can use it, and a fault in the board cannot stop a launch |
| One board for each lead, named after its terminal | Teams never mix. A helper finds its board through its parents, so there is no option to forget |
| No server | One SQLite file (WAL) is enough on one machine, and Herdr and Rex already deliver messages to agents |
| A wake-up holds fixed text only, never the post | A woken agent must not read a post as if its user or its parent had typed it |
| The author comes from the process tree, not from an option | An agent cannot post as another by mistake |
| Only the lead can post a `decision` | A peer must not be able to give permission |
| Claims expire only for a holder that is not working and has not used the board for 30 minutes | An agent ends its turn and cannot renew a claim in a loop |
| The loop guard stops wake-ups, not posts | Nothing is lost, and two agents cannot keep each other busy |
| Reviewers stay off the board by default | On it they would read each other's findings, and a second opinion would not be one |

Tried with up to 100 agents on one board; there is no limit in the code.

## Prior art
- [ABBS](https://github.com/dosu-ai/abbs) (Dosu, Apache-2.0). Kept: a numbered log with a read position for each agent, threads,
  mentions, an inbox, retraction, and that posts are data. Changed: a mention wakes the agent; 4,000 characters instead of 8,000; an
  identical post within 10 minutes counts as a retry. Left out: accounts, public boards, private messages, reactions, edits.
- [Vercel Board](https://vercel.com/docs/board/concepts/tasks.md): claims with a lease, and "claim lost" as an answer.
- [beads](https://github.com/gastownhall/beads): a claim as one conditional UPDATE.

No code was taken from them.

## What has been seen
- **A trial with three helpers (27 December 2026), about 12 minutes, 6 posts.** One helper asked another about locking before it relied
  on it. One learned from an answer that claims cannot be renewed in the background, and changed its design. One added a finding after it
  had already reported as done: that is why the lead reads the inbox before it accepts a report.
- **A helper that is ended** loses its task: the next command on the board makes it free, and tells the lead.
- **A helper on another machine** claimed two tasks over the bridge, handed in the results, was woken by a question and answered it
  within 10 seconds.
- **A helper that had read a question waited to be woken for it.** Nothing wakes twice. The rules now ask to answer in the turn in which
  the question is read.

## Not proven
- That a board gives better results than plain reports to the lead. No comparison has been made, and what the board costs in tokens has
  not been measured.
- The limits (30 minutes; 8 and 20 posts an hour) are guesses until there is more use.
- What Herdr lists while its core restarts: a helper that is missing from the list for a moment would lose its claim.
- Two leads whose terminals have the same address (on two machines, or in two sessions of Herdr) and that bridge to the same user account on
  the same machine take each other's requests there. A request is refused when the other lead has no helper of that address, but when it
  has one, it runs on the wrong board. Do not bridge two such leads to one account.
- Whether Herdr ever gives a new terminal the address of an old one. Its board would still be there, and the new terminal would be its
  lead. Remove the folder of a board you no longer need.
- Boards of a second Herdr session (`HC_SESSION`): tested with a stand-in, not with a real second session.
- Naming all 100 agents at once: each wake-up is a program run of its own.
