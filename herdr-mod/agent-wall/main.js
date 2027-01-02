// Agent wall panel: tasks, helpers and posts of one agent-wall board, live and read-only (props: { board, title?, db? }).
// Author: Sergio Farfan <sergio.farfan@gmail.com>. Version 1.2.0, 2027-01-01.
// License: MIT (see LICENSE). https://github.com/sergio-farfan/agent-wall
// "agent-wall panel" opens it with { beside, width, opened } too: the lead's pane, the width it gets once, and when.
// A task text may start with "Group | " and with the tags [you] (waits for the person) and [blocked].
import { View, div } from "gpui-kit";
import { v_flex, h_flex } from "gpui-base";
import { props, theme, exec, hc, home, window, run, panes, spaces, settings, shared, setShared, checking } from "herdr";

const EVERY = 10000;
const TASKS = "SELECT t.id, t.state, t.updated, p.body FROM tasks t JOIN posts p ON p.seq=t.id WHERE t.state<>'cancelled' AND p.retracted=0 ORDER BY t.id";
const POSTS = "SELECT p.seq, p.author, p.kind, p.body, p.ts, coalesce(a.name, p.author) AS name FROM posts p LEFT JOIN agents a ON a.term=p.author" +
  " WHERE p.retracted=0 AND p.kind<>'task' ORDER BY p.seq DESC LIMIT 40";

function parseTask(row) {
  let body = row.body.trim(), group = "Tasks", you = false, blocked = false, m;
  const tags = () => {  // the same as marks() in agent-wall
    while ((m = body.match(/^\s*\[(you|blocked)\]\s*/i))) {
      if (m[1].toLowerCase() === "you") you = true; else blocked = true;
      body = body.slice(m[0].length);
    }
  };
  tags();
  if (!you && !blocked && (m = body.match(/^([^|\n]{1,60})\s\|\s/))) { group = m[1].trim(); body = body.slice(m[0].length); tags(); }
  const done = row.state === "done" || row.state === "accepted";
  return { id: row.id, group, text: body, you: you && !done, blocked: blocked && !done, done, active: row.state === "claimed" };
}

// Where an id belongs: in this window the ids of another machine start with "machine/". Null is this computer, undefined another id.
const machineOf = (id, bare) => id === bare ? null : id?.endsWith("/" + bare) ? id.slice(0, -bare.length - 1) : undefined;

const clock = (s) => new Date(s * 1000).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" });

export default class AgentWall extends View {
  init(_props, cx) {
    this.board = props()?.board ?? null;
    this.title = props()?.title ?? (this.board ? `Agent wall ${this.board}` : "Agent wall");
    this.tasks = []; this.posts = []; this.helpers = []; this.error = null; this.at = null; this.last = "";
    if (!this.board || !/^[A-Za-z0-9_-]+$/.test(this.board)) { this.error = "No board given (props.board)"; return; }
    const start = (cx) => {
      if (this.machine() === undefined) { cx.timer.after(300, start); return; }
      this.load(cx);
      // A hidden window needs no refresh; window() is null during "herdr-app check".
      cx.timer.every(EVERY, (cx) => { if (window()?.visible) this.load(cx); });
    };
    start(cx);
  }

  // The machine the board is on, null for this computer. A space can be shown by a window on another computer: this code runs
  // there, while the board, the lead and the ids in the props stay where the space is. The lead's pane tells which machine that
  // is. Without it the answer comes with the first draw, and is undefined until then.
  machine() {
    const { beside } = props() ?? {};
    if (this.on === undefined && beside) this.on = panes().map((p) => machineOf(p.pane, beside)).find((m) => m !== undefined);
    return this.on;
  }

  // Called while drawing. Only then is the panel's own tab the shown one: a hidden panel runs too, for example after an update.
  place() {
    if (this.machine() !== undefined) return;
    const space = spaces().find((s) => s.active), tab = space?.tabs.find((x) => x.active)?.id;
    this.on = panes().some((p) => p.mod === "agent-wall" && p.tab === tab) ? space.machine : null;  // null: in a layout or an overlay
  }

  async rows(sql) {
    const on = this.machine();  // programs on another machine start in its home
    const db = props()?.db ?? `${on === null ? home() + "/" : ""}.agent-wall/${this.board}/board.db`;
    const r = await exec("/usr/bin/sqlite3", ["-readonly", "-json", db, sql], on === null ? { timeout: 8000 } : { on, timeout: 20000 });
    if (r.code !== 0) throw new Error(r.stderr.trim() || "the board cannot be read");
    return r.stdout.trim() ? JSON.parse(r.stdout) : [];
  }

  load(cx) {
    if (this.busy) return;
    this.busy = true;
    cx.spawn(async (cx) => {
      try {
        const on = this.machine(), args = ["ls", "--json"];
        // The lead's own machine is asked for its helpers: only there do their ids read as the board knows them.
        const list = on === null ? hc(args) : exec("hc", args, { on, timeout: 20000 }).catch(() => ({ code: 1 }));
        const [tasks, posts, ls] = await Promise.all([this.rows(TASKS), this.rows(POSTS), list]);
        this.tasks = tasks.map(parseTask);
        this.posts = posts;
        const terminals = ls.code === 0 ? JSON.parse(ls.stdout).terminals : [];
        this.helpers = terminals
          .filter((t) => t.state === "live" && (t.address === this.board || t.parent === this.board) && t.agent)
          .map((t) => ({ who: t.address, lead: t.address === this.board, status: t.status || "running",
                         name: t.address === this.board ? "lead" : (t.name || t.address).replace(this.board + "-", "") }));
        this.error = null;
        if (ls.code === 0) this.leave(terminals);
      } catch (e) { this.error = String(e.message ?? e); }
      this.busy = false;
      const now = JSON.stringify([this.tasks, this.posts, this.helpers, this.error]);
      if (now !== this.last) { this.last = now; this.at = Date.now() / 1000; cx.notify(); }
    });
  }

  // A split halves the lead's pane. The panel takes its own width once; after that the width is the person's. Only in the
  // window of the board's own machine: the others share its panes.
  fit(size) {
    const { beside, width, opened } = props() ?? {};
    if (!beside || !width || !opened || !(size.width > 0) || checking() || this.machine() !== null) return;
    const fitted = shared("agent-wall:fitted") ?? {};
    if (fitted[this.board] === opened) return;
    setShared("agent-wall:fitted", { ...fitted, [this.board]: opened });
    const px = Math.round(size.width - width * (settings().zoom ?? 1));
    if (px > 0) run("pane.resize", { direction: "right", pane: beside, px });
  }

  // When the lead's terminal has ended, a panel that agent-wall opened goes too, or its tab would stay for nothing.
  // Only after it has seen the lead alive, and gone twice in a row: a core that restarts lists nothing for a moment.
  // Not from another computer: Herdr leaves out the terminals of a machine that answers slowly.
  leave(terminals) {
    const { beside, opened } = props() ?? {};
    if (!beside || !opened || checking() || this.machine() !== null) return;
    if (terminals.some((t) => t.address === this.board && t.state === "live")) {
      this.gone = 0;
      const tab = panes().find((p) => p.terminal === this.board)?.tab;  // it can have another pane by now
      const mine = panes().filter((p) => p.mod === "agent-wall" && p.tab === tab);
      this.own = tab && mine.length === 1 ? mine[0].pane : null;
    } else if (this.own && ++this.gone >= 2) run("pane.close", { pane: this.own });
  }

  bar(t, done, total, color, h) {
    return div().w_full().h(h).rounded(h / 2).bg(t.border).overflow_hidden()
      .child(div().h(h).w(`${total ? (done / total) * 100 : 0}%`).bg(color));
  }

  badge(label, color) {
    return div().flex_none().px(5).py(1).rounded(4).text_size(10).font_semibold().text_color(color)
      .border_1().border_color(color).child(label);
  }

  heading(t, label, right) {
    return h_flex().w_full().items_center().justify_between().gap(8)
      .child(div().text_size(13).font_semibold().child(label))
      .child(div().flex_none().text_size(11).text_color(t.muted).child(right));
  }

  task(t, it) {
    const mark = it.done ? "☑" : it.active ? "◐" : "☐";
    const color = it.done ? t.done : it.active ? t.working : t.foreground;
    return h_flex().id(`task-${it.id}`).w_full().gap(7).items_start().py(2)
      .child(div().flex_none().w(14).text_size(13).text_color(color).child(mark))
      .child(v_flex().flex_1().min_w(0).gap(3).items_start()
        .when(it.you, (el) => el.child(this.badge("you", t.accent)))
        .when(it.blocked, (el) => el.child(this.badge("blocked", t.blocked)))
        .child(div().w_full().min_w(0).text_size(12).text_color(it.done ? t.dim : t.foreground)
          .when(!it.done, (el) => el.font_semibold()).child(it.text)));
  }

  helper(t, h) {
    const color = { working: t.working, blocked: t.blocked, done: t.done }[h.status] ?? t.idle;
    return h_flex().id(`helper-${h.who}`).w_full().gap(7).items_center().py(1)
      .child(div().flex_none().w(8).h(8).rounded(4).bg(color))
      .child(div().flex_1().min_w(0).text_size(12).font_semibold().child(h.name))
      .child(div().flex_none().text_size(11).text_color(color).child(h.status))
      .child(div().flex_none().w(40).text_size(11).text_right().text_color(t.dim).child(h.who));
  }

  post(t, p) {
    const color = { warning: t.blocked, question: t.accent, finding: t.working, decision: t.done, handoff: t.done }[p.kind] ?? t.muted;
    const name = p.author === this.board ? "lead" : String(p.name).replace(this.board + "-", "");
    return v_flex().id(`post-${p.seq}`).w_full().gap(4).p(9).rounded(6).bg(t.surface).border_1().border_color(t.border)
      .child(h_flex().w_full().items_center().gap(7)
        .child(this.badge(p.kind, color))
        .child(div().flex_1().min_w(0).text_size(11).text_color(t.muted).child(name))
        .child(div().flex_none().text_size(11).text_color(t.dim).child(clock(p.ts))))
      .child(div().w_full().min_w(0).text_size(12).child(p.body));
  }

  render(_cx) {
    this.place();
    const t = theme();
    const root = v_flex().id("agent-wall").on_size_change((size) => this.fit(size)).size_full().min_h(0).bg(t.background).text_color(t.foreground).text_size(12);
    if (this.error) return root.child(div().p(12).text_color(t.dim).child(this.error));
    const done = this.tasks.filter((x) => x.done).length, total = this.tasks.length;
    const you = this.tasks.filter((x) => x.you).length, blocked = this.tasks.filter((x) => x.blocked).length;
    const active = this.tasks.filter((x) => x.active).length;
    const header = v_flex().flex_none().p(12).gap(6).border_b(1).border_color(t.border)
      .child(div().text_size(14).font_semibold().child(this.title))
      .child(div().text_size(11).text_color(t.dim).child(this.at ? `Updated ${clock(this.at)}` : "Loading…"))
      .child(this.bar(t, done, total, t.done, 8))
      .child(h_flex().gap(10).items_center().flex_wrap()
        .child(div().text_size(13).font_semibold().child(`${done}/${total} done`))
        .child(div().text_color(t.working).child(`${active} in progress`))
        .child(div().text_color(t.accent).child(`${you} for you`))
        .child(div().text_color(t.blocked).child(`${blocked} blocked`)));
    const body = v_flex().id("agent-wall-body").flex_1().min_h(0).overflow_y_scrollbar().p(12).gap(16);
    const groups = new Map();
    for (const x of this.tasks) { if (!groups.has(x.group)) groups.set(x.group, []); groups.get(x.group).push(x); }
    for (const [name, items] of groups) {
      const n = items.filter((x) => x.done).length;
      const rank = (x) => (x.done ? 3 : x.active ? 0 : x.you ? 1 : 2);
      body.child(v_flex().w_full().gap(5)
        .child(this.heading(t, name, `${n}/${items.length}`))
        .child(this.bar(t, n, items.length, n === items.length ? t.done : t.accent, 4))
        .child(v_flex().w_full().pl(2).children([...items].sort((a, b) => rank(a) - rank(b) || a.id - b.id).map((x) => this.task(t, x)))));
    }
    body.child(v_flex().w_full().gap(4).child(this.heading(t, "Helpers", `${Math.max(this.helpers.length - 1, 0)} open`))
      .children(this.helpers.map((h) => this.helper(t, h))));
    body.child(v_flex().w_full().gap(8).child(this.heading(t, "Posts", "newest first"))
      .children(this.posts.map((p) => this.post(t, p))));
    return root.child(header).child(body);
  }
}
