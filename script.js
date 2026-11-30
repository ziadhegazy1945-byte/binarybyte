(function () {
  'use strict';
  var d = document;
  var reduce = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  var DEFAULT_EMAIL = 'binarybyte.co@gmail.com';
  function siteEmail() { return window.BB_EMAIL || DEFAULT_EMAIL; }

  /* ---------- Toast ---------- */
  function toast(msg) {
    var box = d.getElementById('toasts'); if (!box) return;
    var t = d.createElement('div'); t.className = 'toast'; t.textContent = msg; box.appendChild(t);
    setTimeout(function () { t.classList.add('out'); setTimeout(function () { if (t.parentNode) t.parentNode.removeChild(t); }, 320); }, 2800);
  }

  /* ---------- Nav: sticky style, mobile menu, active link ---------- */
  var nav = d.getElementById('nav');
  var burger = d.getElementById('burger');
  var menu = d.getElementById('menu');
  function setMenu(open) {
    menu.classList.toggle('open', open);
    burger.setAttribute('aria-expanded', String(open));
    burger.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
  }
  burger.addEventListener('click', function () { setMenu(!menu.classList.contains('open')); });
  menu.addEventListener('click', function (e) { if (e.target.closest('a')) setMenu(false); });
  d.addEventListener('keydown', function (e) { if (e.key === 'Escape') setMenu(false); });
  d.addEventListener('click', function (e) { if (!nav.contains(e.target)) setMenu(false); });
  window.addEventListener('resize', function () { if (window.innerWidth > 760) setMenu(false); });
  function onScroll() { nav.classList.toggle('stuck', window.scrollY > 8); }
  onScroll();
  window.addEventListener('scroll', onScroll, { passive: true });

  var links = [].slice.call(d.querySelectorAll('.menu a[href^="#"]:not(.btn)'));
  var secs = links.map(function (a) { return d.querySelector(a.getAttribute('href')); });
  if ('IntersectionObserver' in window) {
    var spy = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (!en.isIntersecting) return;
        links.forEach(function (a) { a.classList.toggle('on', a.getAttribute('href') === '#' + en.target.id); });
      });
    }, { rootMargin: '-45% 0px -50% 0px' });
    secs.forEach(function (s) { if (s) spy.observe(s); });
  }

  /* ---------- Scroll reveal (blur fade). Visible by default if JS fails ---------- */
  d.documentElement.classList.add('js');
  var items = [].slice.call(d.querySelectorAll('.reveal'));
  items.forEach(function (el, i) { el.style.setProperty('--d', (i % 4) * 0.08 + 's'); });
  function show(el) { el.classList.add('in'); }
  if (reduce || !('IntersectionObserver' in window)) {
    items.forEach(show);
  } else {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) { if (en.isIntersecting) { show(en.target); io.unobserve(en.target); } });
    }, { threshold: 0.12, rootMargin: '0px 0px -40px 0px' });
    items.forEach(function (el) { io.observe(el); });
    setTimeout(function () { items.forEach(show); }, 6000);
  }

  /* ---------- Card glow follows the pointer ---------- */
  d.querySelectorAll('.card').forEach(function (c) {
    c.addEventListener('pointermove', function (e) {
      var r = c.getBoundingClientRect();
      c.style.setProperty('--mx', (e.clientX - r.left) + 'px');
      c.style.setProperty('--my', (e.clientY - r.top) + 'px');
    });
  });

  /* ---------- Page-wide background: interactive particle network that reacts to scrolling ---------- */
  (function () {
    var cv = d.getElementById('bg-canvas');
    if (!cv || !cv.getContext) return;
    var ctx = cv.getContext('2d');
    var W = 0, H = 0, dpr = 1, n = 0, LINK = 165;
    var X, Y, VX, VY, BX, BY, Z, R, K, head, nxt, cols, rows, bucketPairs, bucketLen, BXY = new Float32Array(0);
    var blobs = [], sprites = {};
    var mouse = { x: -999, y: -999, on: false }, par = { x: 0, y: 0, tx: 0, ty: 0 };
    var raf = 0, last = 0, sc = window.scrollY || 0, scPrev = sc;
    var ALPHA = [0.14, 0.27, 0.46];

    function glow(size, rgb, core) {
      var c = d.createElement('canvas'); c.width = c.height = size;
      var g = c.getContext('2d'), h = size / 2, gr = g.createRadialGradient(h, h, 0, h, h, h);
      gr.addColorStop(0, 'rgba(' + rgb + ',' + core + ')');
      gr.addColorStop(0.18, 'rgba(' + rgb + ',' + core * 0.55 + ')');
      gr.addColorStop(0.5, 'rgba(' + rgb + ',0.10)');
      gr.addColorStop(1, 'rgba(' + rgb + ',0)');
      g.fillStyle = gr; g.fillRect(0, 0, size, size); return c;
    }
    sprites.cyan = glow(64, '94,231,255', 1);
    sprites.blue = glow(64, '70,140,255', 0.95);
    sprites.blob = glow(128, '60,170,220', 0.5);

    function wrap(v, m) { return ((v % m) + m) % m; }

    function build() {
      W = Math.max(1, window.innerWidth); H = Math.max(1, window.innerHeight);
      dpr = Math.min(window.devicePixelRatio || 1, W < 760 ? 1.5 : 1.75);
      cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      n = Math.max(28, Math.min(W < 760 ? 46 : 100, Math.round(W * H / 10500)));
      X = new Float32Array(n); Y = new Float32Array(n); VX = new Float32Array(n); VY = new Float32Array(n);
      BX = new Float32Array(n); BY = new Float32Array(n); Z = new Float32Array(n); R = new Float32Array(n); K = new Uint8Array(n);
      for (var i = 0; i < n; i++) {
        Z[i] = 0.35 + Math.random() * 0.65;
        X[i] = Math.random() * W; Y[i] = Math.random() * H;
        var ang = Math.random() * 6.2832, sp = (0.1 + Math.random() * 0.18) * Z[i];
        BX[i] = VX[i] = Math.cos(ang) * sp; BY[i] = VY[i] = Math.sin(ang) * sp;
        R[i] = (Math.random() < 0.09 ? 2.6 : 1.1) * (0.7 + Z[i] * 0.6);
        K[i] = Math.random() < 0.7 ? 0 : 1;
      }
      cols = Math.ceil(W / LINK) + 1; rows = Math.ceil(H / LINK) + 1;
      head = new Int32Array(cols * rows); nxt = new Int32Array(n);
      bucketPairs = [new Uint16Array(n * 14), new Uint16Array(n * 14), new Uint16Array(n * 14)]; bucketLen = [0, 0, 0];
      BXY = new Float32Array(n * 2);
      blobs = [];
      for (var b = 0; b < (W < 760 ? 5 : 9); b++) blobs.push({ x: Math.random() * W, y: Math.random() * H, r: 22 + Math.random() * 55, a: 0.05 + Math.random() * 0.09, vx: (Math.random() - 0.5) * 0.08, vy: (Math.random() - 0.5) * 0.08 });
    }

    function frame(t) {
      var dt = Math.min(48, t - last) / 16.67; last = t; if (dt <= 0) dt = 1;
      par.x += (par.tx - par.x) * 0.05 * dt; par.y += (par.ty - par.y) * 0.05 * dt;
      sc += ((window.scrollY || 0) - sc) * 0.1 * dt;
      var boost = Math.min(0.6, Math.abs(sc - scPrev) / 30); scPrev = sc;
      ctx.clearRect(0, 0, W, H);
      var i, j, k, dx, dy, dd, f, px, py, bh = H + 160;

      for (i = 0; i < blobs.length; i++) {
        var bo = blobs[i]; bo.x += bo.vx * dt; bo.y += bo.vy * dt;
        if (bo.x < -80) bo.x = W + 80; else if (bo.x > W + 80) bo.x = -80;
        var by = wrap(bo.y - sc * 0.06 + 80, bh) - 80;
        ctx.globalAlpha = bo.a; ctx.drawImage(sprites.blob, bo.x - bo.r + par.x * 10, by - bo.r + par.y * 10, bo.r * 2, bo.r * 2);
      }
      ctx.globalAlpha = 1;

      head.fill(-1);
      for (i = 0; i < n; i++) {
        if (mouse.on) {
          dx = BXY[i * 2] - mouse.x; dy = BXY[i * 2 + 1] - mouse.y; dd = dx * dx + dy * dy;
          if (dd < 16900 && dd > 1) { f = (1 - Math.sqrt(dd) / 130) * 0.05; VX[i] += dx * f * 0.2 * dt; VY[i] += dy * f * 0.2 * dt; }
        }
        VX[i] += (BX[i] - VX[i]) * 0.02 * dt; VY[i] += (BY[i] - VY[i]) * 0.02 * dt;
        X[i] += VX[i] * dt; Y[i] += VY[i] * dt;
        if (X[i] < -30) X[i] = W + 30; else if (X[i] > W + 30) X[i] = -30;
        if (Y[i] < -30) Y[i] = H + 30; else if (Y[i] > H + 30) Y[i] = -30;
        px = X[i] + par.x * Z[i] * 22;
        py = wrap(Y[i] + par.y * Z[i] * 22 - sc * 0.16 * Z[i] + 30, H + 60) - 30;
        var cx = Math.min(cols - 1, Math.max(0, (px / LINK) | 0)), cy = Math.min(rows - 1, Math.max(0, (py / LINK) | 0));
        k = cy * cols + cx; nxt[i] = head[k]; head[k] = i;
        BXY[i * 2] = px; BXY[i * 2 + 1] = py;
      }

      bucketLen[0] = bucketLen[1] = bucketLen[2] = 0;
      for (var cy2 = 0; cy2 < rows; cy2++) for (var cx2 = 0; cx2 < cols; cx2++) {
        for (i = head[cy2 * cols + cx2]; i !== -1; i = nxt[i]) {
          for (var oy = 0; oy <= 1; oy++) for (var ox = -1; ox <= 1; ox++) {
            if (oy === 0 && ox < 0) continue;
            var nx = cx2 + ox, ny = cy2 + oy; if (nx < 0 || nx >= cols || ny >= rows) continue;
            for (j = head[ny * cols + nx]; j !== -1; j = nxt[j]) {
              if (oy === 0 && ox === 0 && j <= i) continue;
              dx = BXY[i * 2] - BXY[j * 2]; dy = BXY[i * 2 + 1] - BXY[j * 2 + 1]; dd = dx * dx + dy * dy;
              if (dd < LINK * LINK) {
                f = 1 - Math.sqrt(dd) / LINK; var bk = f > 0.66 ? 2 : f > 0.33 ? 1 : 0, len = bucketLen[bk];
                if (len < bucketPairs[bk].length - 1) { bucketPairs[bk][len] = i; bucketPairs[bk][len + 1] = j; bucketLen[bk] = len + 2; }
              }
            }
          }
        }
      }
      ctx.lineWidth = 0.8;
      for (k = 0; k < 3; k++) {
        if (!bucketLen[k]) continue;
        ctx.strokeStyle = 'rgba(70,200,250,' + (ALPHA[k] * (1 + boost)).toFixed(3) + ')'; ctx.beginPath();
        for (i = 0; i < bucketLen[k]; i += 2) { var a = bucketPairs[k][i], b = bucketPairs[k][i + 1]; ctx.moveTo(BXY[a * 2], BXY[a * 2 + 1]); ctx.lineTo(BXY[b * 2], BXY[b * 2 + 1]); }
        ctx.stroke();
      }

      if (mouse.on) {
        for (i = 0; i < n; i++) {
          dx = BXY[i * 2] - mouse.x; dy = BXY[i * 2 + 1] - mouse.y; dd = dx * dx + dy * dy;
          if (dd < 28900) { f = 1 - Math.sqrt(dd) / 170; ctx.strokeStyle = 'rgba(120,235,255,' + (f * 0.45).toFixed(3) + ')'; ctx.beginPath(); ctx.moveTo(mouse.x, mouse.y); ctx.lineTo(BXY[i * 2], BXY[i * 2 + 1]); ctx.stroke(); }
        }
      }

      ctx.globalCompositeOperation = 'lighter';
      for (i = 0; i < n; i++) {
        var s = R[i] * 9; ctx.globalAlpha = Math.min(1, (0.45 + Z[i] * 0.55) * (1 + boost * 0.4));
        ctx.drawImage(K[i] ? sprites.blue : sprites.cyan, BXY[i * 2] - s / 2, BXY[i * 2 + 1] - s / 2, s, s);
      }
      ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
      raf = (!reduce && !d.hidden) ? requestAnimationFrame(frame) : 0;
    }
    function start() { if (!reduce && !raf) { last = performance.now(); raf = requestAnimationFrame(frame); } }
    function init() { build(); last = performance.now(); frame(last + 16); }
    init();

    var rt = 0;
    window.addEventListener('resize', function () {
      if (Math.abs(window.innerWidth - W) <= 1 && Math.abs(window.innerHeight - H) <= 150) return;
      clearTimeout(rt); rt = setTimeout(function () { if (raf) { cancelAnimationFrame(raf); raf = 0; } init(); start(); }, 150);
    });
    if (!reduce) {
      window.addEventListener('pointermove', function (e) {
        if (e.pointerType === 'touch') return;
        mouse.x = e.clientX; mouse.y = e.clientY; mouse.on = true;
        par.tx = mouse.x / W - 0.5; par.ty = mouse.y / H - 0.5;
      }, { passive: true });
      d.documentElement.addEventListener('pointerleave', function () { mouse.on = false; par.tx = par.ty = 0; });
      d.addEventListener('visibilitychange', function () { if (!d.hidden) start(); });
      start();
    }
  })();

  /* ---------- Copy helpers ---------- */
  function copyText(text, btn, done) {
    var label = btn.textContent;
    function ok() { toast('Copied to clipboard'); btn.textContent = done; setTimeout(function () { btn.textContent = label; }, 1600); }
    function fallback() {
      var t = d.createElement('textarea'); t.value = text; t.setAttribute('readonly', '');
      t.style.position = 'fixed'; t.style.opacity = '0'; d.body.appendChild(t); t.select();
      try { d.execCommand('copy'); ok(); } catch (e) { btn.textContent = 'Press Ctrl/Cmd+C'; }
      d.body.removeChild(t);
    }
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(ok, fallback);
    } else { fallback(); }
  }
  d.querySelectorAll('[data-copy]').forEach(function (b) {
    b.addEventListener('click', function () { copyText(b.getAttribute('data-copy'), b, 'Copied'); });
  });

  /* ---------- Contact form ---------- */
  var form = d.getElementById('form');
  var done = d.getElementById('done');
  var out = d.getElementById('out');
  var rules = {
    name: function (v) { return v.length < 2 ? 'Please enter your name.' : ''; },
    email: function (v) {
      if (!v) return 'Please enter your email address.';
      return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v) ? '' : 'That email address does not look right.';
    },
    company: function (v) { return v.length > 80 ? 'Please keep this under 80 characters.' : ''; },
    message: function (v) { return v.length < 10 ? 'Please add a few details (at least 10 characters).' : ''; }
  };
  function check(name) {
    var el = form.elements[name];
    var msg = rules[name](el.value.trim());
    el.closest('.field').classList.toggle('bad', !!msg);
    d.getElementById('e-' + name).textContent = msg;
    el.setAttribute('aria-invalid', msg ? 'true' : 'false');
    return !msg;
  }
  Object.keys(rules).forEach(function (n) {
    var el = form.elements[n];
    el.addEventListener('blur', function () { check(n); });
    el.addEventListener('input', function () { if (el.closest('.field').classList.contains('bad')) check(n); });
  });
  var sendBtn = d.getElementById('sendBtn');
  function showDone(ok) {
    d.getElementById('doneTitle').textContent = ok ? 'Thank you, your message has been sent' : 'We could not send your message automatically';
    var p = d.getElementById('doneText'); p.textContent = '';
    if (ok) { p.textContent = 'We have received your enquiry and will reply within one business day.'; }
    else { p.appendChild(d.createTextNode('Please copy the message below and email it to ')); var b = d.createElement('b'); b.textContent = siteEmail(); p.appendChild(b); p.appendChild(d.createTextNode('.')); }
    out.hidden = ok;
    d.getElementById('copyMsg').hidden = ok;
    d.getElementById('again').textContent = ok ? 'Send another message' : 'Edit message';
    d.getElementById('again').setAttribute('data-ok', ok ? '1' : '');
    if (ok) toast('Message sent. We will reply within one business day.');
    form.hidden = true; done.hidden = false;
    done.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'nearest' });
  }
  form.addEventListener('submit', function (e) {
    e.preventDefault();
    var firstBad = null;
    Object.keys(rules).forEach(function (n) { if (!check(n) && !firstBad) firstBad = form.elements[n]; });
    if (firstBad) { firstBad.focus(); return; }
    var f = form.elements;
    if (f._honey && f._honey.value) return;
    var data = { name: f.name.value.trim(), email: f.email.value.trim(), company: f.company.value.trim() || '-', message: f.message.value.trim(),
      _subject: 'New enquiry from ' + f.name.value.trim() + ' via BinaryByte website', _template: 'table', _replyto: f.email.value.trim() };
    out.textContent = 'Subject: New project enquiry from ' + data.name + '\n\nName: ' + data.name + '\nEmail: ' + data.email + '\nCompany: ' + data.company + '\n\n' + data.message;
    var lbl = sendBtn.textContent;
    sendBtn.disabled = true; sendBtn.textContent = 'Sending...';
    function post(url, ms) {
      var ctl = window.AbortController ? new AbortController() : null;
      var t = setTimeout(function () { if (ctl) ctl.abort(); }, ms);
      return fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' }, body: JSON.stringify(data), signal: ctl ? ctl.signal : undefined })
        .then(function (r) { clearTimeout(t); return r.json().then(function (j) { return r.ok && String(j.success) === 'true'; }, function () { return false; }); })
        .catch(function () { clearTimeout(t); return false; });
    }
    /* Saved to the private dashboard (/api/contact) and also emailed (FormSubmit). Either one counts as sent. */
    Promise.all([post('/api/contact', 12000), post('https://formsubmit.co/ajax/' + siteEmail(), 8000)]).then(function (r) {
      sendBtn.disabled = false; sendBtn.textContent = lbl;
      showDone(r[0] || r[1]);
    });
  });
  d.getElementById('copyMsg').addEventListener('click', function (e) { copyText(out.textContent, e.currentTarget, 'Copied'); });
  d.getElementById('again').addEventListener('click', function () {
    var ok = this.getAttribute('data-ok') === '1';
    if (ok) form.reset();
    done.hidden = true; form.hidden = false; form.elements[ok ? 'name' : 'message'].focus();
  });

  /* ---------- Saved edits and portfolio (from the private dashboard) ---------- */
  (function () {
    var list = d.getElementById('projects');
    var empty = d.getElementById('empty');
    function safeUrl(u, imageOk) {
      u = String(u || '').trim();
      if (/^https?:\/\//i.test(u)) return u;
      if (imageOk && /^data:image\/(jpeg|png|webp);base64,/i.test(u)) return u;
      return '';
    }
    function el(tag, cls, text) { var n = d.createElement(tag); if (cls) n.className = cls; if (text) n.textContent = text; return n; }
    function renderProjects(items) {
      if (!list || !items.length) return;
      list.textContent = '';
      items.forEach(function (p) {
        var link = safeUrl(p.link);
        var card = el(link ? 'a' : 'article', 'proj in');
        if (link) { card.href = link; card.target = '_blank'; card.rel = 'noopener'; }
        var img = el('div', 'proj-img');
        var src = safeUrl(p.image, true);
        if (src) { var im = d.createElement('img'); im.src = src; im.alt = p.title || ''; im.loading = 'lazy'; img.appendChild(im); }
        else { img.textContent = (p.title || 'BB').charAt(0).toUpperCase(); img.setAttribute('aria-hidden', 'true'); }
        var info = el('div', 'proj-info');
        var meta = [p.category, p.year].filter(Boolean).join(' · ');
        if (meta) info.appendChild(el('span', 'badge', meta));
        info.appendChild(el('h3', '', p.title || 'Untitled project'));
        if (p.description) info.appendChild(el('p', '', p.description));
        if (link) info.appendChild(el('span', 'visit', 'View project →'));
        card.appendChild(img); card.appendChild(info);
        list.appendChild(card);
      });
      if (empty) empty.hidden = true;
    }
    if (!window.fetch) return;
    fetch('/api/content', { cache: 'no-cache' }).then(function (r) { return r.ok ? r.json() : null; }).then(function (data) {
      if (!data) return;
      if (window.BBContent && data.content) window.BBContent.apply(data.content);
      if (Array.isArray(data.projects)) renderProjects(data.projects);
    }).catch(function () {});
  })();

  /* ---------- Scroll progress ---------- */
  var sp = d.getElementById('sp');
  function prog() { var m = d.documentElement.scrollHeight - window.innerHeight; sp.style.setProperty('--p', m > 0 ? Math.min(1, window.scrollY / m) : 0); }
  if (sp) { prog(); window.addEventListener('scroll', prog, { passive: true }); window.addEventListener('resize', prog); }

  /* ---------- Number ticker ---------- */
  (function () {
    var els = [].slice.call(d.querySelectorAll('[data-ticker]'));
    function run(el) {
      var to = Number(el.getAttribute('data-ticker')), t0 = null, dur = 1600;
      function step(t) { if (t0 === null) t0 = t; var p = Math.min(1, (t - t0) / dur), e = 1 - Math.pow(1 - p, 3); el.textContent = Math.round(to * e); if (p < 1) requestAnimationFrame(step); }
      el.textContent = '0'; requestAnimationFrame(step);
    }
    if (reduce || !('IntersectionObserver' in window)) return;
    var o = new IntersectionObserver(function (en) { en.forEach(function (x) { if (x.isIntersecting) { run(x.target); o.unobserve(x.target); } }); }, { threshold: .6 });
    els.forEach(function (el) { o.observe(el); });
  })();

  /* ---------- Marquee: duplicate the track for a seamless loop ---------- */
  (function () {
    var t = d.querySelector('.marquee-track'); if (!t) return;
    [].slice.call(t.children).forEach(function (li) { var c = li.cloneNode(true); c.setAttribute('aria-hidden', 'true'); t.appendChild(c); });
  })();

  /* ---------- FAQ accordion: one open at a time (works after the list is edited) ---------- */
  (function () {
    var acc = d.getElementById('acc'); if (!acc) return;
    acc.addEventListener('toggle', function (e) {
      var x = e.target; if (!x.open) return;
      [].slice.call(acc.querySelectorAll('details')).forEach(function (y) { if (y !== x) y.open = false; });
    }, true);
  })();

  /* ---------- Footer year ---------- */
  var yr = d.getElementById('yr'); if (yr) yr.textContent = new Date().getFullYear();
})();
