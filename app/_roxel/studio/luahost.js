// Runs Lua scripts. Scripts get no access to the page: only the values and functions handed over here.
import { lua, lauxlib, luaopen_base, luaopen_coroutine, luaopen_math, luaopen_string, luaopen_table, luaopen_utf8, to_jsstring, to_luastring } from "./lua.vendor.js";
import { C3, CF, TweenSpec, U2, V3, arithmetic } from "./values";

const S = to_luastring, REG = lua.LUA_REGISTRYINDEX, MAX_RUN = 1500;
export class LuaRef { constructor(host, ref, kind) { Object.assign(this, { host, ref, kind }); } }
export class Yield { constructor(setup) { this.setup = setup; } }
export class Many { constructor(list) { this.list = list; } } // several return values

// Small conveniences from newer Lua dialects: x += 1 and "continue"-free loops.
function modernize(source) {
  return source.split("\n").map((line) => {
    const m = /^(\s*(?:.*?\b(?:then|do|else)\s+)?)([A-Za-z_][\w.]*(?:\[[^\]]*\])?(?:\.[\w.]+)?)\s*(\.\.|[+\-*/%^])=\s*(.+?)(\s+end\b.*)?$/.exec(line);
    return m && !line.trimStart().startsWith("--") ? `${m[1]}${m[2]} = ${m[2]} ${m[3]} (${m[4].replace(/\s*--.*$/, "")})${m[5] ?? ""}` : line;
  }).join("\n");
}

export class LuaHost {
  constructor({ read, write, describe, log }) {
    Object.assign(this, { read, write, describe, log, threads: new Set(), wrappers: new WeakMap(), boxes: new Map(), stopped: false });
    const L = this.L = lauxlib.luaL_newstate();
    for (const [name, open] of [["_G", luaopen_base], ["string", luaopen_string], ["table", luaopen_table], ["math", luaopen_math], ["coroutine", luaopen_coroutine], ["utf8", luaopen_utf8]]) { lauxlib.luaL_requiref(L, S(name), open, 1); lua.lua_pop(L, 1); }
    for (const name of ["dofile", "loadfile", "load", "collectgarbage", "rawset", "rawget"]) { lua.lua_pushnil(L); lua.lua_setglobal(L, S(name)); }
    const meta = {
      __index: (v, key) => this.read(v, key), __eq: (a, b) => a === b || (a?.constructor === b?.constructor && [V3, C3, U2].some((T) => a instanceof T) && String(a) === String(b)), __tostring: (v) => this.describe(v),
      __newindex: (v, key, value) => { this.write(v, key, value); }, __add: (a, b) => arithmetic("+", a, b), __sub: (a, b) => arithmetic("-", a, b), __mul: (a, b) => arithmetic("*", a, b), __div: (a, b) => arithmetic("/", a, b), __unm: (a) => arithmetic("neg", a),
      __concat: (a, b) => String(this.describe(a)) + String(this.describe(b)),
    };
    lauxlib.luaL_newmetatable(L, S("roxel"));
    for (const [name, fn] of Object.entries(meta)) { this.pushFunction(L, fn, name); lua.lua_setfield(L, -2, S(name)); }
    lua.lua_pushstring(L, S("locked")); lua.lua_setfield(L, -2, S("__metatable"));
    lua.lua_pop(L, 1);
    this.global("typeof", (v) => (v instanceof V3 ? "Vector3" : v instanceof C3 ? "Color3" : v instanceof U2 ? "UDim2" : v instanceof CF ? "CFrame" : v instanceof TweenSpec ? "TweenInfo" : v instanceof LuaRef ? v.kind : v === undefined || v === null ? "nil" : typeof v === "object" ? "Instance" : typeof v));
    lua.lua_getglobal(L, S("string")); const rep = (s, n, sep = "") => { if ((String(s).length + String(sep).length) * n > 2e6) throw new Error("that string would be too long"); return n > 0 ? Array(Math.floor(n)).fill(String(s)).join(sep) : ""; };
    this.pushFunction(L, rep, "rep"); lua.lua_setfield(L, -2, S("rep")); lua.lua_pop(L, 1);
  }

  global(name, value) { this.push(this.L, value); lua.lua_setglobal(this.L, S(name)); }
  table(name, entries) { const L = this.L; lua.lua_createtable(L, 0, 0); for (const [k, v] of Object.entries(entries)) { this.push(L, v); lua.lua_setfield(L, -2, S(k)); } if (name) lua.lua_setglobal(L, S(name)); }
  extend(name, entries) { const L = this.L; lua.lua_getglobal(L, S(name)); for (const [k, v] of Object.entries(entries)) { this.push(L, v); lua.lua_setfield(L, -2, S(k)); } lua.lua_pop(L, 1); }

  pushFunction(L, fn, name) {
    let wrapped = this.wrappers.get(fn);
    if (!wrapped) {
      wrapped = (T) => {
        const args = []; const n = lua.lua_gettop(T);
        for (let i = 1; i <= n; i++) args.push(this.pull(T, i));
        let out;
        try { out = fn(...args); } catch (error) {
          if (!(error instanceof Error)) throw error;
          return lauxlib.luaL_error(T, S("%s"), S(error.message));
        }
        if (out instanceof Yield) { if (!lua.lua_isyieldable(T)) return lauxlib.luaL_error(T, S("%s"), S("this can't wait here")); this.waiting = out; return lua.lua_yield(T, 0); }
        if (out instanceof Many) { for (const v of out.list) this.push(T, v); return out.list.length; }
        if (out === undefined) { if (name === "__index") lua.lua_pushnil(T); return name === "__index" ? 1 : 0; }
        this.push(T, out);
        return 1;
      };
      this.wrappers.set(fn, wrapped);
    }
    lua.lua_pushcfunction(L, wrapped);
  }

  push(L, v) {
    if (v === undefined || v === null) lua.lua_pushnil(L);
    else if (typeof v === "boolean") lua.lua_pushboolean(L, v);
    else if (typeof v === "number") Number.isInteger(v) && Math.abs(v) < 2 ** 31 ? lua.lua_pushinteger(L, v) : lua.lua_pushnumber(L, v);
    else if (typeof v === "string") lua.lua_pushstring(L, S(v));
    else if (typeof v === "function") this.pushFunction(L, v);
    else if (v instanceof LuaRef) lua.lua_rawgeti(L, REG, v.ref);
    else if (Array.isArray(v)) { lua.lua_createtable(L, v.length, 0); v.forEach((x, i) => { this.push(L, x); lua.lua_rawseti(L, -2, i + 1); }); }
    else {
      // The same object is always the same Lua value, so objects work as table keys.
      const known = this.boxes.get(v);
      if (known) { lua.lua_rawgeti(L, REG, known); return; }
      const u = lua.lua_newuserdata(L, 0); u.value = v; lauxlib.luaL_setmetatable(L, S("roxel"));
      if (v.keep) { lua.lua_pushvalue(L, -1); this.boxes.set(v, lauxlib.luaL_ref(L, REG)); }
    }
  }
  pull(L, i) {
    switch (lua.lua_type(L, i)) {
      case lua.LUA_TNONE: case lua.LUA_TNIL: return undefined;
      case lua.LUA_TBOOLEAN: return Boolean(lua.lua_toboolean(L, i));
      case lua.LUA_TNUMBER: return lua.lua_tonumber(L, i);
      case lua.LUA_TSTRING: return to_jsstring(lua.lua_tostring(L, i), undefined, undefined, true);
      case lua.LUA_TUSERDATA: return lua.lua_touserdata(L, i).value;
      case lua.LUA_TFUNCTION: case lua.LUA_TTABLE: case lua.LUA_TTHREAD: { const kind = to_jsstring(lua.lua_typename(L, lua.lua_type(L, i))); lua.lua_pushvalue(L, i); return new LuaRef(this, lauxlib.luaL_ref(L, REG), kind); }
      default: return undefined;
    }
  }
  // A Lua table with text keys, as a plain object.
  fields(ref) {
    const L = this.L, out = {};
    lua.lua_rawgeti(L, REG, ref.ref); lua.lua_pushnil(L);
    while (lua.lua_next(L, -2)) { if (lua.lua_type(L, -2) === lua.LUA_TSTRING) out[this.pull(L, -2)] = this.pull(L, -1); lua.lua_pop(L, 1); }
    lua.lua_pop(L, 1);
    return out;
  }

  list(ref) { const L = this.L, out = []; lua.lua_rawgeti(L, REG, ref.ref); const n = Number(lua.lua_rawlen(L, -1)); for (let i = 1; i <= n; i++) { lua.lua_rawgeti(L, -1, i); out.push(this.pull(L, -1)); lua.lua_pop(L, 1); } lua.lua_pop(L, 1); return out; }

  thread(owner) { const co = lua.lua_newthread(this.L); lua.lua_pop(this.L, 1); const t = { co, owner }; lua.lua_sethook(co, () => { if (performance.now() - this.started > MAX_RUN) lauxlib.luaL_error(co, S("%s"), S(`${owner?.name ?? "Script"}: this script ran too long without waiting. Add task.wait() inside your loop`)); }, lua.LUA_MASKCOUNT, 5000); return t; }
  resume(t, args = []) {
    if (this.stopped || t.dead || t.owner?.gone) return;
    for (const a of args) this.push(t.co, a);
    const before = [this.started, this.current]; this.started = performance.now(); this.current = t; this.waiting = null;
    const status = lua.lua_resume(t.co, null, args.length);
    const wait = this.waiting; [this.started, this.current] = before; this.waiting = null;
    if (status === lua.LUA_YIELD) { this.threads.add(t); (wait?.setup ?? (() => {}))((...values) => this.resume(t, values), t); return; }
    t.dead = true; this.threads.delete(t);
    if (status !== lua.LUA_OK) this.log("error", to_jsstring(lua.lua_tostring(t.co, -1) ?? S("unknown error"), undefined, undefined, true).replace(/^\[string "(.*?)"\]:/, "$1:"));
  }
  call(ref, args, owner) {
    if (ref.kind === "thread") return;
    const t = this.thread(owner ?? this.current?.owner);
    lua.lua_rawgeti(t.co, REG, ref.ref);
    this.resume(t, args);
    return t;
  }
  // Loads a script with its own globals, so "script" is right in each one.
  load(L, name, source, globals) {
    const code = S(modernize(source));
    if (lauxlib.luaL_loadbuffer(L, code, code.length, S(name)) !== lua.LUA_OK) return to_jsstring(lua.lua_tostring(L, -1), undefined, undefined, true).replace(/^\[string "(.*?)"\]:/, "$1:");
    lua.lua_createtable(L, 0, 0);
    for (const [k, v] of Object.entries(globals)) { this.push(L, v); lua.lua_setfield(L, -2, S(k)); }
    lua.lua_createtable(L, 0, 1); lua.lua_pushglobaltable(L); lua.lua_setfield(L, -2, S("__index")); lua.lua_setmetatable(L, -2);
    lua.lua_setupvalue(L, -2, 1);
    return null;
  }
  run(name, source, globals, owner) {
    const t = this.thread(owner), problem = this.load(t.co, name, source, globals);
    if (problem) { this.log("error", problem); return; }
    this.resume(t);
  }
  module(name, source, globals) {
    const L = this.L, problem = this.load(L, name, source, globals);
    if (problem) { lua.lua_pop(L, 1); throw new Error(problem); }
    if (lua.lua_pcall(L, 0, 1, 0) !== lua.LUA_OK) { const text = to_jsstring(lua.lua_tostring(L, -1), undefined, undefined, true); lua.lua_pop(L, 1); throw new Error(text); }
    const out = this.pull(L, -1); lua.lua_pop(L, 1);
    return out;
  }
  stop() { this.stopped = true; this.threads.clear(); }
}
