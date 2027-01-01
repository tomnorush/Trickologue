// What app/core.js and app/page.js use that the WebView of Android 5.0 (Chrome 37) does not have.
// Only the Android page carries this; each part steps aside where the browser has its own.
(function () {
  function add(proto, name, fn) {
    if (!proto[name]) Object.defineProperty(proto, name, { value: fn, configurable: true, writable: true });
  }
  add(Array.prototype, "findIndex", function (test) {
    for (var i = 0; i < this.length; i++) if (test(this[i], i, this)) return i;
    return -1;
  });
  add(Array.prototype, "find", function (test) {
    return this[this.findIndex(test)];
  });
  add(Array.prototype, "includes", function (x) {
    return this.indexOf(x) !== -1;
  });
  add(Array.prototype, "flatMap", function (fn) {
    return Array.prototype.concat.apply([], this.map(function (x, i, all) { return fn(x, i, all); }));
  });
  add(Object, "assign", function (target) {
    for (var i = 1; i < arguments.length; i++) {
      for (var k in arguments[i]) if (Object.prototype.hasOwnProperty.call(arguments[i], k)) target[k] = arguments[i][k];
    }
    return target;
  });
  add(Element.prototype, "closest", function (selector) {
    for (var el = this; el && el.nodeType === 1; el = el.parentNode) {
      if ((el.matches || el.webkitMatchesSelector).call(el, selector)) return el;
    }
    return null;
  });

  // Sets here only ever hold ids. This one keeps them in the order they were added.
  var works = false;
  try { works = new Set(["a"]).has("a") && Array.from(new Set(["a"])).length === 1; } catch (e) {}
  if (works) return;
  var IdSet = function (ids) {
    this.list = [];
    (ids || []).forEach(this.add, this);
  };
  IdSet.prototype = {
    has: function (id) { return this.list.indexOf(id) !== -1; },
    add: function (id) { if (!this.has(id)) this.list.push(id); return this; },
    "delete": function (id) {
      var at = this.list.indexOf(id);
      if (at !== -1) this.list.splice(at, 1);
      return at !== -1;
    },
    clear: function () { this.list = []; },
    forEach: function (fn) { this.list.slice().forEach(function (id) { fn(id, id); }); }
  };
  Object.defineProperty(IdSet.prototype, "size", { get: function () { return this.list.length; } });
  window.Set = IdSet;
  var from = Array.from;
  Array.from = function (x, fn) {
    if (x instanceof IdSet) return fn ? x.list.map(fn) : x.list.slice();
    return from ? from.apply(Array, arguments) : Array.prototype.slice.call(x).map(fn || function (v) { return v; });
  };
})();
