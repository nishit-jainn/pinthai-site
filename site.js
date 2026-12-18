(function () {
  'use strict';
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var reduce = false;
  try { reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) {}

  // Mark one button in a group as pressed and restyle the whole group.
  function press(btns, on, styleOn, styleOff) {
    btns.forEach(function (b) {
      var active = b === on;
      b.setAttribute('aria-pressed', active ? 'true' : 'false');
      var st = active ? styleOn : styleOff;
      if (typeof st === 'function') st = st(b);
      Object.keys(st).forEach(function (k) { b.style[k] = st[k]; });
    });
  }
  function acts(root, prefix) {
    return $$('[data-act^="' + prefix + ':"]', root);
  }
  function arg(b) { return b.getAttribute('data-act').split(':').slice(1).join(':'); }
  function show(root, name, on) {
    $$('[data-if="' + name + '"]', root).forEach(function (d) { d.style.display = on ? 'contents' : 'none'; });
  }
  function whenThree(cb) {
    if (window.THREE) return cb(window.THREE);
    var n = 0, t = setInterval(function () {
      if (window.THREE) { clearInterval(t); cb(window.THREE); }
      else if (++n > 100) { clearInterval(t); cb(null); }
    }, 100);
  }

  // ---------- Home: start with the color you love ----------
  var hero = $('[data-hero]');
  if (hero) {
    var HR = [];
    var gemBtns = acts(hero, 'hero');
    gemBtns.forEach(function (b) {
      var m = /^(.*), like (.*)$/.exec(b.getAttribute('aria-label') || '');
      HR.push(m ? [m[1], m[2]] : ['', '']);
      b.addEventListener('click', function () {
        var k = +arg(b);
        press(gemBtns, b, { transform: 'translateY(-12px)', borderBottomColor: '#876426' }, { transform: 'translateY(0px)', borderBottomColor: 'transparent' });
        $('[data-hero-name]').textContent = HR[k][0];
        $('[data-hero-kind]').textContent = HR[k][1];
        $('[data-hero-lower]').textContent = HR[k][0].toLowerCase();
      });
    });
  }

  // ---------- Set by Nishi Atelier: 3D viewer ----------
  var sv = $('.pt-sv');
  if (sv) {
    var LIST = {
      PS1086: ['Round', 'Tsavorite garnet', 1.12, 6.28, 6.30], PS1051: ['Oval', 'Pink sapphire', 1.21, 5.62, 7.10],
      PS1067: ['Cushion', 'Ruby', 2.51, 7.30, 8.02], PS1079: ['Pear', 'Lavender spinel', 1.66, 6.20, 9.05],
      PS1043: ['Oval', 'Blue sapphire', 3.02, 7.62, 9.48], PS1090: ['Emerald cut', 'Blue sapphire', 1.74, 5.70, 7.60, true]
    };
    var METAL = { yellow: 'yellow gold', white: 'white gold', rose: 'rose gold', platinum: 'platinum' };
    var st = { setting: 'ring', metal: 'yellow', stone: 'PS1043' };
    var eng = null;
    var canvas = $('[data-sv]', sv);
    var update = function () {
      var S = LIST[st.stone];
      $('[data-sv-line]', sv).textContent = S[2].toFixed(2) + ' ct ' + S[1].toLowerCase() + ', ' + S[0].toLowerCase() + ', ' + S[4].toFixed(2) + ' × ' + S[3].toFixed(2) + ' mm' + (S[5] ? ' (sold, shown as an example)' : '');
      $('[data-sv-caption]', sv).textContent = (st.setting === 'ring' ? 'Drawn to scale on a size 6.5 ring. ' : st.setting === 'earring' ? 'Drawn to scale as a drop earring. ' : 'Drawn to scale in a bezel pendant. ') + 'An illustration of the stone’s real size and shape, not a photo of a finished piece.';
      canvas.setAttribute('aria-label', 'A ' + S[0].toLowerCase() + ' ' + S[1].toLowerCase() + ' in a ' + METAL[st.metal] + (st.setting === 'ring' ? ' four-prong solitaire ring, US size 6.5' : st.setting === 'earring' ? ' prong-set drop earring on a hook' : ' bezel pendant on a chain'));
      var fb = $('[data-sv-fallback]', sv);
      var thumb = $('[data-act="stone:' + st.stone + '"] img', sv);
      if (fb && thumb) fb.src = thumb.src;
      if (eng) eng.set({ setting: st.setting, metal: st.metal, stone: st.stone });
    };
    var setBtns = acts(sv, 'set'), metalBtns = acts(sv, 'metal'), stoneBtns = acts(sv, 'stone');
    setBtns.forEach(function (b) { b.addEventListener('click', function () { st.setting = arg(b); press(setBtns, b, { background: '#FFFFFF', boxShadow: '0 1px 3px rgba(0, 0, 0, 0.18)' }, { background: 'transparent', boxShadow: 'none' }); update(); }); });
    metalBtns.forEach(function (b) { b.addEventListener('click', function () { st.metal = arg(b); press(metalBtns, b, { borderColor: '#876426' }, { borderColor: '#E7DED3' }); update(); }); });
    stoneBtns.forEach(function (b) { b.addEventListener('click', function () { st.stone = arg(b); press(stoneBtns, b, { borderColor: '#876426', background: '#FAF6F1' }, { borderColor: '#EEE7DE', background: '#FFFFFF' }); update(); }); });
    acts(sv, 'svreset').concat($$('[data-act="svreset"]', sv)).forEach(function (b) { b.addEventListener('click', function () { if (eng) eng.reset(); }); });
    var startSV = function () {
      whenThree(function (THREE) {
        try {
          if (!THREE || typeof makeSetEngine !== 'function') throw new Error('no 3D');
          eng = makeSetEngine(THREE, canvas, { reduceMotion: reduce });
          eng.set({ setting: st.setting, metal: st.metal, stone: st.stone });
        } catch (e) { eng = null; show(sv, 'sv-nogl', true); }
      });
    };
    lazyStart(sv, startSV);
  }

  // ---------- Visit: 3D map, routes ----------
  $$('.pt-visit').forEach(function (vis) {
    var ROUTES = {
      taxi: ['By taxi', ['Show the driver: “จิวเวลรี่ เทรด เซ็นเตอร์ ถนนสีลม” (Jewelry Trade Center, Silom Road). The full Thai address is under Address.', 'Get out at the main entrance on Silom Road.', 'Go up to the 4th floor, Room 403B.']],
      bts: ['By BTS Skytrain', ['Take the BTS Silom Line and get off at Surasak station.', 'Walk north up Surasak Road toward Silom Road, about 10 minutes.', 'The Jewelry Trade Center is the tall tower on your left. Use the main entrance on Silom Road.', 'Go up to the 4th floor. We’re in Room 403B.']]
    };
    var canvas = $('[data-map]', vis), eng = null, st = { route: 'taxi', view: 'area' };
    var label = function () {
      canvas.setAttribute('aria-label', st.view === 'area' ? '3D map of Silom and Sathorn in Bangkok, showing the route ' + ROUTES[st.route][0].toLowerCase() + ' to our office tower.' : '3D view of the Jewelry Trade Center on Silom Road, with our office on the 4th floor highlighted.');
    };
    var viewBtns = acts(vis, 'view'), routeBtns = acts(vis, 'route');
    var setView = function (k) {
      st.view = k;
      press(viewBtns, viewBtns.filter(function (b) { return arg(b) === k; })[0], { background: '#876426', color: '#FFFFFF' }, { background: 'transparent', color: '#2A241D' });
      label();
    };
    viewBtns.forEach(function (b) { b.addEventListener('click', function () { setView(arg(b)); if (eng) eng.view(arg(b)); }); });
    routeBtns.forEach(function (b) {
      b.addEventListener('click', function () {
        var k = arg(b);
        st.route = k;
        press(routeBtns, b, { background: '#876426', color: '#FFFFFF', borderColor: '#876426' }, { background: '#FFFFFF', color: '#2A241D', borderColor: '#E7DED3' });
        var ol = $('[data-steps]', vis);
        ol.innerHTML = '';
        ROUTES[k][1].forEach(function (s) { var li = document.createElement('li'); li.textContent = s; ol.appendChild(li); });
        setView('area');
        if (eng) eng.route(k);
      });
    });
    acts(vis, 'zoom').forEach(function (b) { b.addEventListener('click', function () { if (eng) eng.zoom(+arg(b)); }); });
    $$('[data-act="mapreset"]', vis).forEach(function (b) { b.addEventListener('click', function () { if (eng) eng.reset(); }); });
    lazyStart(vis, function () {
      whenThree(function (THREE) {
        try {
          if (!THREE || typeof makeMapEngine !== 'function') throw new Error('no 3D');
          eng = makeMapEngine(THREE, canvas, { reduceMotion: reduce, floor: 4, accent: 0x876426, bg: 0xf8f3ef });
        } catch (e) { eng = null; show(vis, 'map-nogl', true); }
      });
    });
  });

  // Start heavy 3D scenes only when they come near the screen.
  function lazyStart(el, fn) {
    if (!('IntersectionObserver' in window)) return fn();
    var io = new IntersectionObserver(function (es) {
      if (es.some(function (e) { return e.isIntersecting; })) { io.disconnect(); fn(); }
    }, { rootMargin: '300px' });
    io.observe(el);
  }

  // ---------- Request a stone ----------
  var form = $('[data-request]');
  if (form) {
    var rs = { mode: 'one', color: '', shape: '' };
    var modeBtns = acts(form, 'mode'), colorBtns = acts(form, 'color'), shapeBtns = acts(form, 'shape');
    var size = $('[data-k="Size"]', form);
    modeBtns.forEach(function (b) {
      b.addEventListener('click', function () {
        rs.mode = arg(b);
        press(modeBtns, b, { background: '#FFFFFF', fontWeight: '600', boxShadow: '0 1px 3px rgba(42, 36, 29, 0.12)' }, { background: 'transparent', fontWeight: '400', boxShadow: 'none' });
        show(form, 'bulk', rs.mode === 'bulk');
        show(form, 'one', rs.mode === 'one');
        if (size) size.placeholder = rs.mode === 'bulk' ? 'Like 3 mm, or 5 x 3 mm' : 'Like 7 to 8 mm, or about 2 ct';
      });
    });
    var toggle = function (btns, key, b, on, off) {
      var v = arg(b);
      rs[key] = rs[key] === v ? '' : v;
      press(btns, rs[key] ? b : null, on, off);
    };
    colorBtns.forEach(function (b) {
      b.addEventListener('click', function () {
        toggle(colorBtns, 'color', b, function (x) { return { background: '#F8F3EF', borderColor: x.style.color }; }, { background: '#FFFFFF', borderColor: '#E7DED3' });
      });
    });
    shapeBtns.forEach(function (b) {
      b.addEventListener('click', function () {
        toggle(shapeBtns, 'shape', b, { background: '#876426', color: '#FFFFFF', borderColor: '#876426' }, { background: '#FFFFFF', color: '#2A241D', borderColor: '#E7DED3' });
      });
    });
    var message = function () {
      var lines = ['Hi Pinthai, I’d like to request ' + (rs.mode === 'bulk' ? 'several or calibrated stones.' : 'a stone.')];
      var NAMES = { 'Is it for something?': 'For', 'What are they for?': 'For', 'Your name': 'Name', 'Anything else?': 'Notes', 'Do they need to match?': 'Matching', 'WhatsApp number': 'WhatsApp', 'How many pieces': 'Pieces' };
      var add = function (k, v) { if (v && String(v).trim()) lines.push((NAMES[k] || k) + ': ' + String(v).trim()); };
      $$('[data-k]', form).forEach(function (el) {
        var wrap = el.closest('[data-if]');
        if (wrap && wrap.style.display === 'none') return;
        var k = el.getAttribute('data-k');
        if (k === 'Color' || k === 'Shape') return;
        add(k, el.value);
        if (k === 'Size') { add('Color', rs.color); add('Shape', rs.shape); }
      });
      return lines.join('\n');
    };
    $$('[data-send]', form).forEach(function (b) {
      b.addEventListener('click', function () {
        var msg = message();
        if (b.getAttribute('data-send') === 'wa') {
          window.open('https://wa.me/66812424520?text=' + encodeURIComponent(msg), '_blank', 'noopener');
        } else {
          window.location.href = 'mailto:pinthai@ksc.th.com?subject=' + encodeURIComponent('Stone request') + '&body=' + encodeURIComponent(msg);
        }
      });
    });
    form.addEventListener('submit', function (e) { e.preventDefault(); });
  }
})();
