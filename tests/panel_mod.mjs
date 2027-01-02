// Runs the width and the clean-up of herdr-mod/agent-wall/main.js without Herdr: its imports are replaced by stand-ins that
// record what the mod asks the window to do. Prints one JSON line per case. Run by tests/test_agent_wall.py.
// Author: Sergio Farfan <sergio.farfan@gmail.com>. Version 0.7.2, 2027-01-01.
// License: MIT (see LICENSE). https://github.com/sergio-farfan/agent-wall
import { readFileSync } from "node:fs";

const source = readFileSync(process.argv[2], "utf8")
  .replace(/^import \{([^}]*)\} from "(gpui-kit|gpui-base|herdr)";$/gm, "const {$1} = fakes;")
  .replace("export default class AgentWall", "return class AgentWall");

function mount(props, { zoom = 1, store = {}, panes = PANES, spaces = [], exec = null, hc = async () => ({ code: 1 }) } = {}) {
  const asked = [];
  const fakes = {
    View: class {}, div: null, v_flex: null, h_flex: null, exec, hc, theme: null, home: () => "/h", window: () => null,
    checking: () => false, props: () => props, settings: () => ({ zoom }), panes: () => panes, spaces: () => (typeof spaces === "function" ? spaces() : spaces),
    shared: (k) => store[k], setShared: (k, v) => { store[k] = v; }, run: (name, args) => { asked.push([name, args]); },
  };
  const mod = new (new Function("fakes", source)(fakes))();
  mod.board = props.board;
  return { mod, asked, store };
}

const show = (name, value) => console.log(JSON.stringify([name, value]));
const P = { board: "t1", beside: "pLead", width: 360, opened: 7 };
const LEAD = { address: "t1", state: "live" }, OTHER = { address: "t9", state: "live" };
const PANES = [{ pane: "pLead", terminal: "t1", tab: "A" }, { pane: "pWall", terminal: null, mod: "agent-wall", tab: "A" },
  { pane: "pElse", terminal: null, mod: "agent-wall", tab: "B" }];

let m = mount(P, { zoom: 1.5 });
m.mod.fit({ width: 0 }); m.mod.fit({ width: 900 }); m.mod.fit({ width: 1200 });
show("width once", m.asked);
let again = mount(P, { store: m.store }); again.mod.fit({ width: 900 });
show("width after a restart of the window", again.asked);
again = mount({ ...P, opened: 8 }, { store: m.store }); again.mod.fit({ width: 900 });
show("width of a new panel", again.asked);
m = mount(P); m.mod.fit({ width: 300 });
show("already narrow", m.asked);
m = mount({ board: "t1" }, { panes: PANES }); m.mod.fit({ width: 900 }); m.mod.leave([LEAD]); m.mod.leave([]); m.mod.leave([]);
show("opened by hand", m.asked);

m = mount(P, { panes: PANES });
m.mod.leave([LEAD, OTHER]); m.mod.leave([OTHER]); m.mod.leave([LEAD, OTHER]); m.mod.leave([OTHER]);
show("lead missing for a moment", m.asked);
m.mod.leave([OTHER]);
show("lead gone", m.asked);
m = mount(P, { panes: PANES }); m.mod.leave([OTHER]); m.mod.leave([OTHER]); m.mod.leave([OTHER]);
show("lead never seen", m.asked);
m = mount(P, { panes: [{ pane: "pMoved", terminal: "t1", tab: "A" }, PANES[1]] }); m.mod.place(); m.mod.leave([LEAD]); m.mod.leave([]); m.mod.leave([]);
show("lead in another pane by now", m.asked);
m = mount(P, { panes: [...PANES, { pane: "pTwo", terminal: null, mod: "agent-wall", tab: "A" }] });
m.mod.leave([LEAD]); m.mod.leave([]); m.mod.leave([]);
show("two panels in the tab", m.asked);

const bodies = ["Site |  [you] Pick a title", "[you] Choose A | B", "Site | [blocked] [You] Pay", "Site | Test", "Ask [you]"];
m = mount({ board: "t1" }, { exec: async (_, args) => ({ code: 0, stdout: args.at(-1).includes("FROM tasks")
  ? JSON.stringify(bodies.map((body, i) => ({ id: i + 1, state: "open", updated: 0, body }))) : "" }) });
m.mod.last = ""; m.mod.place();
await new Promise((done) => m.mod.load({ spawn: (work) => work({ notify() {} }).then(done) }));
show("tasks", m.mod.tasks.map((t) => [t.group, t.text, t.you, t.blocked]));

// The window is on one computer and the space on another, "mac": ids there start with "mac/". Both have a lead t1.
const reads = async (props, opts) => {
  const asked = [], terminal = (address, parent) => ({ address, parent, state: "live", agent: "claude-code", status: "idle" });
  const listing = (terminals) => ({ code: 0, stdout: JSON.stringify({ terminals: terminals.map((t) => terminal(...t)) }) });
  const m = mount(props, { ...opts, exec: async (program, args, { on }) => {
      if (program === "hc") { if (!opts.there) throw new Error("no hc there"); return listing(opts.there); }
      asked.push([on ?? null, args[2]]); return { code: 0, stdout: "", stderr: "" }; },
    hc: async () => listing(opts.here) });
  m.mod.last = "";
  m.mod.place();
  for (let i = 0; i < 2; i++) await new Promise((done) => m.mod.load({ spawn: (work) => work({ notify() {} }).then(done) }));
  m.mod.fit({ width: 900 });
  return [...new Set(asked.map((a) => JSON.stringify(a)))].map((a) => JSON.parse(a)).concat([m.mod.helpers.map((h) => [h.who, h.lead]), m.asked, m.mod.error]);
};
// The lead on "mac" has a helper there and one on a third machine, which this computer does not know.
const here = [["t1", null], ["t2", "t1"], ["mac/t1", null], ["mac/t3", "mac/t1"]], there = [["t1", null], ["t3", "t1"], ["linux/t5", "t1"]];
const MAC = PANES.slice(0, 2).map((p) => ({ ...p, pane: "mac/" + p.pane, terminal: p.terminal && "mac/" + p.terminal, tab: "mac/A" }));
const shown = (machine, tab) => [{ active: false, machine: "other", tabs: [{ id: "other/A", active: true }] }, { active: true, machine, tabs: [{ id: tab, active: true }] }];
show("board of this computer", await reads({ board: "t1" }, { panes: PANES, spaces: shown(null, "A"), here }));
show("board of another computer", await reads({ ...P, db: "/mac/board.db" }, { panes: [...PANES.slice(2), ...MAC], here, there }));
show("the same, opened by hand", await reads({ board: "t1" }, { panes: MAC, spaces: shown("mac", "mac/A"), here, there }));
show("no list of helpers from there", await reads({ ...P, db: "/mac/board.db" }, { panes: MAC, here }));

// Its lead has ended, and the lead t1 of this computer has a panel too: that one stays.
m = mount({ ...P, beside: "pFar" }, { panes: [...PANES.slice(0, 2), { pane: "mac/pFar", terminal: "mac/t1", tab: "mac/A" }, { ...PANES[1], pane: "mac/pWall", tab: "mac/A" }] });
m.mod.place(); m.mod.leave([LEAD]); m.mod.leave([]); m.mod.leave([]);
show("lead gone there, one here", m.asked);

// Started while hidden: the shown tab has a panel of this computer. Nothing is read until the panel itself is drawn.
let view = shown(null, "B");
const early = [];
m = mount({ board: "t1" }, { panes: [...PANES.slice(2), ...MAC], spaces: () => view, exec: async (program, args, { on }) => { if (program === "hc") return { code: 1 }; early.push([on ?? null, args[2]]); return { code: 0, stdout: "" }; } });
m.mod.init({}, { timer: { after() {}, every() {} }, spawn: (work) => work({ notify() {} }) });
const before = early.length;
view = shown("mac", "mac/A"); m.mod.place();
m.mod.load({ spawn: (work) => work({ notify() {} }) });
show("started while hidden", [before, early[0]]);
