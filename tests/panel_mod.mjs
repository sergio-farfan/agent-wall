// Runs the width and the clean-up of herdr-mod/agent-wall/main.js without Herdr: its imports are replaced by stand-ins that
// record what the mod asks the window to do. Prints one JSON line per case. Run by tests/test_agent_wall.py.
// Author: Sergio Farfan <sergio.farfan@gmail.com>. Version 0.7.1, 2026-12-30.
// License: MIT (see LICENSE). https://github.com/sergio-farfan/agent-wall
import { readFileSync } from "node:fs";

const source = readFileSync(process.argv[2], "utf8")
  .replace(/^import \{([^}]*)\} from "(gpui-kit|gpui-base|herdr)";$/gm, "const {$1} = fakes;")
  .replace("export default class AgentWall", "return class AgentWall");

function mount(props, { zoom = 1, store = {}, panes = [], exec = null } = {}) {
  const asked = [];
  const fakes = {
    View: class {}, div: null, v_flex: null, h_flex: null, exec, hc: async () => ({ code: 1 }), theme: null, home: () => "/h", window: () => null,
    checking: () => false, props: () => props, settings: () => ({ zoom }), panes: () => panes,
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
m = mount(P, { panes: [{ pane: "pMoved", terminal: "t1", tab: "A" }, PANES[1]] }); m.mod.leave([LEAD]); m.mod.leave([]); m.mod.leave([]);
show("lead in another pane by now", m.asked);
m = mount(P, { panes: [...PANES, { pane: "pTwo", terminal: null, mod: "agent-wall", tab: "A" }] });
m.mod.leave([LEAD]); m.mod.leave([]); m.mod.leave([]);
show("two panels in the tab", m.asked);

const bodies = ["Site |  [you] Pick a title", "[you] Choose A | B", "Site | [blocked] [You] Pay", "Site | Test", "Ask [you]"];
m = mount({ board: "t1" }, { exec: async (_, args) => ({ code: 0, stdout: args.at(-1).includes("FROM tasks")
  ? JSON.stringify(bodies.map((body, i) => ({ id: i + 1, state: "open", updated: 0, body }))) : "" }) });
m.mod.last = "";
await new Promise((done) => m.mod.load({ spawn: (work) => work({ notify() {} }).then(done) }));
show("tasks", m.mod.tasks.map((t) => [t.group, t.text, t.you, t.blocked]));
