/* BinaryByte content layer.
   Finds every editable piece of text on the page, and applies the saved edits
   from the private dashboard. Shared by index.html and dashboard.html. */
(function () {
  'use strict';
  var SECTION_NAMES = { nav: 'Navigation', home: 'Hero', about: 'About us', services: 'Services', why: 'Why choose us', work: 'Our work', process: 'Our process', faq: 'FAQ', contact: 'Contact', footer: 'Footer', page: 'Page' };
  var SKIP = '[data-noedit],script,style,#acc,.marquee,#done,#projects,.copy,.n,textarea,input,code,pre,svg,.toast';
  var SCOPE = 'header.nav *, main *, footer.foot *';

  function norm(s) { return String(s).replace(/\s+/g, ' ').trim(); }
  function hash(s) { var h = 5381; for (var i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) | 0; return (h >>> 0).toString(36).slice(0, 6); }
  function sectionOf(el) {
    var s = el.closest('section[id]'); if (s) return s.id;
    if (el.closest('header')) return 'nav';
    if (el.closest('footer')) return 'footer';
    return 'page';
  }
  function kindOf(el) {
    var t = el.tagName.toLowerCase(), p = el.parentNode;
    if (t === 'h1') return 'Main headline';
    if (t === 'h2') return 'Section title';
    if (t === 'h3') return 'Item title';
    if (el.classList.contains('kicker')) return 'Small label';
    if (t === 'a' && el.closest('.menu')) return 'Menu link';
    if (t === 'button' || el.classList.contains('btn') || (p && p.classList && p.classList.contains('btn'))) return 'Button';
    if (t === 'label') return 'Form label';
    if (t === 'em') return 'Hint';
    if (t === 'p') return 'Paragraph';
    return 'Text';
  }

  /* Every editable text unit, in page order. Keys include a short hash of the original text,
     so an edit is never applied to the wrong place if the page is restructured later. */
  function units(root) {
    var out = [], counts = {}, list = root.querySelectorAll(SCOPE);
    for (var i = 0; i < list.length; i++) {
      var el = list[i];
      if (el.closest(SKIP)) continue;
      var nodes = [];
      for (var c = el.firstChild; c; c = c.nextSibling) if (c.nodeType === 3 && c.nodeValue.trim()) nodes.push(c);
      if (!nodes.length) continue;
      var text = norm(nodes.map(function (n) { return n.nodeValue; }).join(' '));
      var sec = sectionOf(el); counts[sec] = (counts[sec] || 0) + 1;
      out.push({ key: sec + '.' + counts[sec] + '.' + hash(text), el: el, nodes: nodes, text: text, section: sec, kind: kindOf(el), index: counts[sec] });
    }
    return out;
  }

  function setText(u, v) {
    var first = u.nodes[0], m = first.nodeValue.match(/^(\s*)[\s\S]*?(\s*)$/);
    first.nodeValue = (m ? m[1] : '') + v + (m ? m[2] : '');
    for (var i = 1; i < u.nodes.length; i++) u.nodes[i].nodeValue = '';
  }

  var HEX = /^#[0-9a-f]{6}$/i, EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

  function applySpecial(root, sp) {
    if (!sp) return;
    if (sp.title) root.title = sp.title;
    if (sp.description) { var md = root.querySelector('meta[name="description"]'); if (md) md.setAttribute('content', sp.description); }
    if (sp.email && EMAIL.test(sp.email)) {
      window.BB_EMAIL = sp.email;
      var ma = root.getElementById ? root.getElementById('mailAddr') : null; if (ma) ma.textContent = sp.email;
      [].forEach.call(root.querySelectorAll('[data-copy]'), function (b) { b.setAttribute('data-copy', sp.email); });
    }
    var ig = root.querySelector('a.ig');
    if (ig) {
      if (sp.instagram && /^https:\/\//i.test(sp.instagram)) ig.setAttribute('href', sp.instagram);
      if (sp.handle) { var sp2 = ig.querySelector('span'); if (sp2) sp2.textContent = sp.handle; }
    }
    var st = root.documentElement && root.documentElement.style;
    if (st) {
      if (sp.electric && HEX.test(sp.electric)) st.setProperty('--electric', sp.electric);
      if (sp.baby && HEX.test(sp.baby)) st.setProperty('--baby', sp.baby);
    }
  }

  function buildMarquee(items) {
    var t = document.querySelector('.marquee-track'); if (!t || !items || !items.length) return;
    t.textContent = '';
    var i, li;
    for (i = 0; i < items.length; i++) { li = document.createElement('li'); li.textContent = items[i]; t.appendChild(li); }
    for (i = 0; i < items.length; i++) { li = document.createElement('li'); li.textContent = items[i]; li.setAttribute('aria-hidden', 'true'); t.appendChild(li); }
  }

  function buildFaq(items) {
    var acc = document.getElementById('acc'); if (!acc || !items || !items.length) return;
    acc.textContent = '';
    items.forEach(function (it) {
      var dt = document.createElement('details'), s = document.createElement('summary'), b = document.createElement('div'), p = document.createElement('p');
      s.textContent = it.q; p.textContent = it.a; b.className = 'acc-body'; b.appendChild(p); dt.appendChild(s); dt.appendChild(b); acc.appendChild(dt);
    });
  }

  /* Apply saved edits to a live page. */
  function apply(content) {
    if (!content || typeof content !== 'object') return;
    var text = content.text || {};
    units(document).forEach(function (u) { var v = text[u.key]; if (typeof v === 'string') setText(u, v); });
    applySpecial(document, content.special);
    if (Array.isArray(content.tech)) buildMarquee(content.tech);
    if (Array.isArray(content.faq)) buildFaq(content.faq);
  }

  window.BBContent = { units: units, apply: apply, applySpecial: applySpecial, names: SECTION_NAMES, norm: norm, buildMarquee: buildMarquee, buildFaq: buildFaq };
})();
