// A small engine for the words and buttons of a screen. It keeps them up to date and touches only what has changed.
//
// The markup of a screen stands in a <template> of index.html. Every {{ place }} in it is filled with a value of that name:
//
//   <button each="pick in picks" aria-pressed="{{ pick.on }}" @click="pick.choose">{{ pick.name }}</button>
//   <p if="editing" ref="hint">{{ say }}</p>
//
// each="pick in picks"  repeats an element for every item of a list
// if="editing"          leaves an element out as long as there is nothing to show
// @click="pick.choose"  calls a function. The same goes for every other event
// ref="hint"            gives an element a name for the code: view.refs.hint
//
// each and if can also stand at a <template> inside the template, for more than one element at a time.

const PLACE = /\{\{\s*([\w.]+)\s*\}\}/;

/* ---------- from markup to a plan ---------- */

// Where a value comes from. names: what the loops around this place call their items. frames: the values of the whole
// screen first, and then the item of every loop around it.
function lookUp(path, names) {
  const words = path.split('.');
  const loop = names.lastIndexOf(words[0]);
  const steps = loop < 0 ? words : words.slice(1);
  const level = loop + 1;
  return (frames) =>
    steps.reduce((value, word) => (value === undefined || value === null ? value : value[word]), frames[level]);
}

// 'a {{ b }} c' as a function. When there is nothing but one place, its value stays what it is: true, a number, nothing.
function fill(text, names) {
  const parts = text.split(new RegExp(PLACE, 'g')).map((part, i) => (i % 2 ? lookUp(part, names) : part));
  if (parts.length === 3 && !parts[0].trim() && !parts[2].trim()) {
    return parts[1];
  }
  return (frames) => parts.map((part) => (typeof part === 'function' ? (part(frames) ?? '') : part)).join('');
}

// Line breaks and the spaces at the beginning of a line are there for whoever reads the markup, not for the page.
function tidy(text) {
  const lines = text.split('\n');
  const last = lines.length - 1;
  return lines
    .map((line, i) => {
      const from = i ? line.replace(/^[ \t]+/, '') : line;
      return i < last ? from.replace(/[ \t]+$/, '') : from;
    })
    .filter(Boolean)
    .join(' ');
}

// A plan is a function that makes one part of the page out of the values. A part has its nodes, and it can be brought up
// to date and taken away. forget: its place in the page is gone already, so only the names of its elements go.
function planAll(nodes, names) {
  return [...nodes].map((node) => planOne(node, names)).filter(Boolean);
}

function planOne(node, names) {
  if (node.nodeType === Node.TEXT_NODE) {
    return planText(node, names);
  }
  if (node.nodeType !== Node.ELEMENT_NODE) {
    return null;
  }
  const loop = node.getAttribute('each');
  if (loop) {
    const [name, list] = loop.split(' in ').map((word) => word.trim());
    return planList(lookUp(list, names), planInside(node, 'each', [...names, name]));
  }
  const when = node.getAttribute('if');
  if (when) {
    const value = lookUp(when, names);
    const plan = planInside(node, 'if', names);
    return planList((frames) => (value(frames) ? [null] : []), plan, true);
  }
  return planElement(node, names);
}

function planInside(node, word, names) {
  if (node.content) {
    return planAll(node.content.childNodes, names);
  }
  const copy = node.cloneNode(true);
  copy.removeAttribute(word);
  return [planOne(copy, names)];
}

function planText(node, names) {
  const text = tidy(node.data);
  if (!text) {
    return null;
  }
  const value = PLACE.test(text) ? fill(text, names) : () => text;
  return (frames) => {
    const made = document.createTextNode('');
    const update = (now) => {
      const next = String(value(now) ?? '');
      if (made.data !== next) {
        made.data = next;
      }
    };
    update(frames);
    return { nodes: [made], update, remove: () => made.remove(), forget() {} };
  };
}

function planElement(node, names) {
  const shell = node.cloneNode(false);
  const values = [];
  const events = [];
  let ref = '';
  for (const { name, value } of [...node.attributes]) {
    if (name[0] === '@') {
      events.push([name.slice(1), lookUp(value, names)]);
    } else if (name === 'ref') {
      ref = value;
    } else if (PLACE.test(value)) {
      values.push([name, fill(value, names)]);
    } else {
      continue;
    }
    shell.removeAttribute(name);
  }
  const inside = planAll(node.childNodes, names);
  return (frames, view) => {
    const made = document.importNode(shell, false);
    const parts = inside.map((plan) => plan(frames, view));
    const was = [];
    let now = frames;
    const update = (next) => {
      now = next;
      parts.forEach((part) => part.update(next));
      values.forEach(([name, value], i) => {
        const to = value(next);
        if (to !== was[i] || name === 'value') {
          was[i] = to;
          write(made, name, to);
        }
      });
    };
    const forget = () => {
      parts.forEach((part) => part.forget());
      if (ref) {
        view.lost(ref, made);
      }
    };
    events.forEach(([type, value]) => {
      made.addEventListener(type, (e) => {
        const act = value(now);
        if (act) {
          act(e);
        }
      });
    });
    made.append(...parts.flatMap((part) => part.nodes));
    update(frames);
    if (ref) {
      view.named(ref, made);
    }
    return {
      nodes: [made],
      update,
      forget,
      remove() {
        made.remove();
        forget();
      },
    };
  };
}

function write(element, name, value) {
  if (name === 'value') {
    // What somebody is typing is not touched, or the cursor would jump to the end.
    if (element.value !== value) {
      element.value = value;
    }
  } else if (typeof value === 'boolean' && /^(aria|data)-/.test(name)) {
    element.setAttribute(name, String(value));
  } else if (value === undefined || value === null || value === false) {
    element.removeAttribute(name);
  } else {
    element.setAttribute(name, value === true ? '' : value);
  }
}

// A list, or something that is there or not: a list with one item or with none. An empty text shows where it ends.
function planList(list, plan, same) {
  return (frames, view) => {
    const end = document.createTextNode('');
    const items = [];
    const inside = (now, item) => (same ? now : [...now, item]);
    const all = () => items.flat();
    const update = (now) => {
      const next = list(now) || [];
      items.splice(next.length).forEach((parts) => parts.forEach((part) => part.remove()));
      items.forEach((parts, i) => parts.forEach((part) => part.update(inside(now, next[i]))));
      next.slice(items.length).forEach((item) => {
        const parts = plan.map((make) => make(inside(now, item), view));
        items.push(parts);
        end.before(...parts.flatMap((part) => part.nodes));
      });
    };
    update(frames);
    return {
      get nodes() {
        return [...all().flatMap((part) => part.nodes), end];
      },
      update,
      forget: () => all().forEach((part) => part.forget()),
      remove() {
        all().forEach((part) => part.remove());
        end.remove();
      },
    };
  };
}

/* ---------- a screen ---------- */

export class View {
  // template: the element with the markup. What the screen shows is in this.state, and values() turns that into the
  // values for the markup. A screen can have a mounted(), and an appeared(name, element) for elements with a ref.
  constructor(template) {
    this.template = template;
    this.state = {};
    this.refs = {};
    this.fresh = [];
    this.changes = [];
  }

  values() {
    return this.state;
  }

  mount(place) {
    const frames = [this.values()];
    this.parts = planAll(this.template.content.childNodes, []).map((plan) => plan(frames, this));
    place.replaceChildren(...this.parts.flatMap((part) => part.nodes));
    this.arrivals();
    this.mounted();
  }

  mounted() {}

  appeared() {}

  unmount() {
    this.parts.forEach((part) => part.remove());
    this.parts = null;
  }

  // What is different from now on, and what to do once the page shows it. All changes of one moment are shown together,
  // and until then this.state is what it was.
  setState(change, then) {
    if (!this.changes.length) {
      Promise.resolve().then(() => this.flush());
    }
    this.changes.push([change, then]);
  }

  flush() {
    const changes = this.changes;
    this.changes = [];
    if (!this.parts) {
      return;
    }
    this.state = Object.assign({}, this.state, ...changes.map(([change]) => change));
    const frames = [this.values()];
    this.parts.forEach((part) => part.update(frames));
    this.arrivals();
    changes.forEach(([, then]) => then && then.call(this));
  }

  named(name, element) {
    this.refs[name] = element;
    this.fresh.push([name, element]);
  }

  lost(name, element) {
    if (this.refs[name] === element) {
      delete this.refs[name];
    }
  }

  arrivals() {
    this.fresh.splice(0).forEach(([name, element]) => this.appeared(name, element));
  }
}
