/* Çentik UGC Studio — DOM araç kutusu.
 * Google Flow / ChatGPT gibi React tabanlı, shadow DOM kullanabilen arayüzlerde
 * dayanıklı öğe bulma ve etkileşim.
 */
(function () {
  const g = globalThis;
  const CENTIK = g.CENTIK || (g.CENTIK = {});
  if (CENTIK.dom) return;
  const util = CENTIK.util;
  const norm = util.norm;

  const CLICKABLE_SELECTOR = [
    'button',
    '[role="button"]',
    'a[href]',
    '[role="menuitem"]',
    '[role="menuitemradio"]',
    '[role="option"]',
    '[role="radio"]',
    '[role="tab"]',
    '[role="switch"]',
    '[role="checkbox"]',
    'input[type="radio"]',
    'input[type="checkbox"]',
    'label',
    'summary',
    '[tabindex]:not([tabindex="-1"])',
    '[data-testid]',
    '[jsaction]'
  ].join(',');

  /* Açık shadow root'lar dahil tüm elemanlar. */
  function deepAll(root) {
    const out = [];
    const stack = [root || document];
    let guard = 0;
    while (stack.length && guard < 200000) {
      const node = stack.pop();
      let list;
      try {
        list = node.querySelectorAll('*');
      } catch (_) {
        continue;
      }
      for (let i = 0; i < list.length; i++) {
        const el = list[i];
        guard++;
        out.push(el);
        if (el.shadowRoot) stack.push(el.shadowRoot);
      }
    }
    return out;
  }

  function deepQueryAll(selector, root) {
    const out = [];
    const stack = [root || document];
    while (stack.length) {
      const node = stack.pop();
      let list = [];
      try {
        list = node.querySelectorAll(selector);
      } catch (_) {
        list = [];
      }
      for (let i = 0; i < list.length; i++) out.push(list[i]);
      let all = [];
      try {
        all = node.querySelectorAll('*');
      } catch (_) {}
      for (let i = 0; i < all.length; i++) if (all[i].shadowRoot) stack.push(all[i].shadowRoot);
    }
    return out;
  }

  function visible(el) {
    if (!el || !el.isConnected) return false;
    if (el.nodeType !== 1) return false;
    const style = getComputedStyle(el);
    if (!style) return false;
    if (style.display === 'none' || style.visibility === 'hidden' || style.visibility === 'collapse') return false;
    if (Number(style.opacity) === 0) return false;
    if (el.hasAttribute('hidden') || el.getAttribute('aria-hidden') === 'true') return false;
    const rect = el.getBoundingClientRect();
    if (rect.width < 1 && rect.height < 1) return false;
    return true;
  }

  function enabled(el) {
    if (!el) return false;
    if (el.disabled) return false;
    if (el.getAttribute && el.getAttribute('aria-disabled') === 'true') return false;
    return true;
  }

  function textOf(el) {
    if (!el) return '';
    let t = '';
    try {
      t = el.innerText || el.textContent || '';
    } catch (_) {
      t = '';
    }
    return t.replace(/\s+/g, ' ').trim();
  }

  /* Bir öğenin etiketi: aria-label, title, data-testid, alt, placeholder, metin. */
  function labelOf(el) {
    if (!el) return '';
    const parts = [];
    const attrs = ['aria-label', 'title', 'alt', 'placeholder', 'data-testid', 'name', 'value'];
    for (const a of attrs) {
      const v = el.getAttribute && el.getAttribute(a);
      if (v) parts.push(v);
    }
    const txt = textOf(el);
    if (txt && txt.length <= 120) parts.push(txt);
    return parts.join(' | ').trim();
  }

  function matches(el, needles, { exact = false } = {}) {
    if (!el || !needles || !needles.length) return false;
    const hay = norm(labelOf(el));
    if (!hay) return false;
    for (const n of needles) {
      const needle = norm(n);
      if (!needle) continue;
      if (exact) {
        const own = norm(textOf(el));
        const aria = norm(el.getAttribute && el.getAttribute('aria-label'));
        if (own === needle || aria === needle) return true;
      } else if (hay.indexOf(needle) !== -1) {
        return true;
      }
    }
    return false;
  }

  /* En küçük (en spesifik) eşleşmeyi seç: iç içe kapsayıcıları elemek için. */
  function pickBest(list) {
    const vis = list.filter(visible);
    const pool = vis.length ? vis : list;
    if (!pool.length) return null;
    let best = pool[0];
    let bestScore = Infinity;
    for (const el of pool) {
      const len = textOf(el).length || 1;
      const kids = el.querySelectorAll ? el.querySelectorAll('*').length : 0;
      const score = len + kids * 2;
      if (score < bestScore) {
        bestScore = score;
        best = el;
      }
    }
    return best;
  }

  /* Ana bulucu.
   * opts: {texts, exact, testid, css, ligature, clickable, scope, filter, all}
   */
  function find(opts) {
    const o = opts || {};
    const scope = o.scope || document;
    let pool = [];

    if (o.css) {
      pool = deepQueryAll(o.css, scope);
    } else if (o.testid) {
      const ids = Array.isArray(o.testid) ? o.testid : [o.testid];
      for (const id of ids) {
        pool = pool.concat(deepQueryAll(`[data-testid="${id}"]`, scope));
        pool = pool.concat(deepQueryAll(`[data-test-id="${id}"]`, scope));
      }
    } else if (o.clickable === false) {
      pool = deepAll(scope);
    } else {
      pool = deepQueryAll(CLICKABLE_SELECTOR, scope);
    }

    let list = pool;
    if (o.texts && o.texts.length) {
      list = list.filter((el) => matches(el, o.texts, { exact: !!o.exact }));
    }
    if (o.ligature) {
      const ligs = Array.isArray(o.ligature) ? o.ligature : [o.ligature];
      list = list.filter((el) => {
        const t = norm(textOf(el));
        const own = norm(el.textContent || '');
        return ligs.some((l) => t.indexOf(norm(l)) !== -1 || own.indexOf(norm(l)) !== -1);
      });
    }
    if (typeof o.filter === 'function') list = list.filter(o.filter);
    if (o.visibleOnly !== false) {
      const v = list.filter(visible);
      if (v.length) list = v;
    }
    if (o.all) return list;
    return pickBest(list);
  }

  function findAll(opts) {
    return find(Object.assign({}, opts, { all: true })) || [];
  }

  /* Metin içeren herhangi bir öğe (başlık bulmak için). */
  function findText(texts, opts) {
    return find(Object.assign({ texts, clickable: false }, opts || {}));
  }

  async function waitFor(fn, { timeout = 20000, interval = 250, label = 'öğe' } = {}) {
    return util.waitUntil(fn, { timeout, interval, label });
  }

  /* ------------- Etkileşim ------------- */

  function fireMouse(el, type, extra) {
    const rect = el.getBoundingClientRect();
    const init = Object.assign(
      {
        bubbles: true,
        cancelable: true,
        composed: true,
        view: window,
        clientX: rect.left + rect.width / 2,
        clientY: rect.top + rect.height / 2,
        button: 0,
        buttons: type === 'mouseup' || type === 'pointerup' ? 0 : 1
      },
      extra || {}
    );
    const Ctor = type.startsWith('pointer') ? (window.PointerEvent || MouseEvent) : MouseEvent;
    try {
      el.dispatchEvent(new Ctor(type, init));
    } catch (_) {
      el.dispatchEvent(new MouseEvent(type.replace('pointer', 'mouse'), init));
    }
  }

  async function click(el) {
    if (!el) throw new Error('Tıklanacak öğe bulunamadı');
    try {
      el.scrollIntoView({ block: 'center', inline: 'center', behavior: 'instant' });
    } catch (_) {
      try { el.scrollIntoView(); } catch (__) {}
    }
    await util.sleep(60);
    try {
      if (el.focus) el.focus({ preventScroll: true });
    } catch (_) {}
    fireMouse(el, 'pointerover');
    fireMouse(el, 'mouseover');
    fireMouse(el, 'pointerdown');
    fireMouse(el, 'mousedown');
    fireMouse(el, 'pointerup');
    fireMouse(el, 'mouseup');
    try {
      el.click();
    } catch (_) {
      fireMouse(el, 'click');
    }
    if (el.tagName === 'INPUT' && (el.type === 'radio' || el.type === 'checkbox') && !el.checked) {
      el.checked = true;
      el.dispatchEvent(new Event('change', { bubbles: true }));
    }
    await util.sleep(120);
    return true;
  }

  function nativeSet(el, value) {
    const proto = el instanceof HTMLTextAreaElement ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
    const desc = Object.getOwnPropertyDescriptor(proto, 'value');
    if (desc && desc.set) desc.set.call(el, value);
    else el.value = value;
  }

  /* input / textarea / contenteditable içine metin yazar. */
  async function typeInto(el, text, { clear = true } = {}) {
    if (!el) throw new Error('Metin alanı bulunamadı');
    const value = String(text == null ? '' : text);
    try {
      el.scrollIntoView({ block: 'center' });
    } catch (_) {}
    el.focus({ preventScroll: true });
    await util.sleep(50);

    const isField = el.tagName === 'TEXTAREA' || el.tagName === 'INPUT';
    if (isField) {
      if (clear) {
        nativeSet(el, '');
        el.dispatchEvent(new Event('input', { bubbles: true }));
      }
      nativeSet(el, value);
      el.dispatchEvent(new InputEvent('input', { bubbles: true, composed: true, data: value, inputType: 'insertText' }));
      el.dispatchEvent(new Event('change', { bubbles: true }));
      await util.sleep(80);
      return true;
    }

    // contenteditable (ProseMirror / Lexical / Quill)
    if (clear) {
      try {
        const range = document.createRange();
        range.selectNodeContents(el);
        const sel = window.getSelection();
        sel.removeAllRanges();
        sel.addRange(range);
        document.execCommand('delete');
      } catch (_) {
        el.textContent = '';
      }
    }
    let inserted = false;
    try {
      inserted = document.execCommand('insertText', false, value);
    } catch (_) {
      inserted = false;
    }
    if (!inserted) {
      try {
        const dt = new DataTransfer();
        dt.setData('text/plain', value);
        el.dispatchEvent(new ClipboardEvent('paste', { bubbles: true, cancelable: true, composed: true, clipboardData: dt }));
        inserted = true;
      } catch (_) {
        inserted = false;
      }
    }
    if (!inserted) {
      el.textContent = value;
      el.dispatchEvent(new InputEvent('input', { bubbles: true, composed: true, inputType: 'insertText', data: value }));
    }
    await util.sleep(120);
    return true;
  }

  function pressKey(el, key, opts) {
    const init = Object.assign(
      { key, code: key === 'Enter' ? 'Enter' : key, keyCode: key === 'Enter' ? 13 : 0, which: key === 'Enter' ? 13 : 0, bubbles: true, cancelable: true, composed: true },
      opts || {}
    );
    const target = el || document.activeElement || document.body;
    target.dispatchEvent(new KeyboardEvent('keydown', init));
    target.dispatchEvent(new KeyboardEvent('keypress', init));
    target.dispatchEvent(new KeyboardEvent('keyup', init));
  }

  /* ------------- Dosya yükleme ------------- */

  function dataUrlToFile(dataUrl, name, type) {
    const { mime, bytes } = util.dataUrlToBytes(dataUrl);
    return new File([bytes], name || 'dosya', { type: type || mime || 'application/octet-stream' });
  }

  function makeDataTransfer(files) {
    const dt = new DataTransfer();
    for (const f of files) dt.items.add(f);
    return dt;
  }

  async function setInputFiles(input, files) {
    if (!input) throw new Error('file input bulunamadı');
    const dt = makeDataTransfer(files);
    input.files = dt.files;
    input.dispatchEvent(new Event('input', { bubbles: true }));
    input.dispatchEvent(new Event('change', { bubbles: true }));
    await util.sleep(300);
    return true;
  }

  async function dropFiles(target, files) {
    if (!target) throw new Error('bırakma alanı bulunamadı');
    const dt = makeDataTransfer(files);
    const rect = target.getBoundingClientRect();
    const base = {
      bubbles: true,
      cancelable: true,
      composed: true,
      clientX: rect.left + rect.width / 2,
      clientY: rect.top + rect.height / 2,
      dataTransfer: dt
    };
    for (const type of ['dragenter', 'dragover', 'drop']) {
      let ev;
      try {
        ev = new DragEvent(type, base);
      } catch (_) {
        ev = new CustomEvent(type, { bubbles: true, cancelable: true });
        ev.dataTransfer = dt;
      }
      target.dispatchEvent(ev);
      await util.sleep(120);
    }
    await util.sleep(400);
    return true;
  }

  /* ------------- Teşhis ------------- */

  function describe(el) {
    if (!el) return '(yok)';
    const tag = el.tagName ? el.tagName.toLowerCase() : '?';
    const id = el.id ? '#' + el.id : '';
    const testid = el.getAttribute && el.getAttribute('data-testid') ? `[data-testid=${el.getAttribute('data-testid')}]` : '';
    const label = labelOf(el).slice(0, 60);
    return `${tag}${id}${testid} "${label}"`;
  }

  /* Sayfadaki tıklanabilir öğelerin etiket listesi (ChatGPT teşhisi için). */
  function candidates(limit = 120) {
    const list = deepQueryAll(CLICKABLE_SELECTOR).filter(visible);
    const out = [];
    const seen = new Set();
    for (const el of list) {
      const l = labelOf(el).replace(/\s*\|\s*/g, ' / ').slice(0, 70);
      if (!l || seen.has(l)) continue;
      seen.add(l);
      out.push(l);
      if (out.length >= limit) break;
    }
    return out;
  }

  /* Teach mode için dayanıklı seçici üretir. */
  function selectorFor(el) {
    if (!el) return null;
    const desc = { kind: 'css', value: '', label: labelOf(el).slice(0, 80) };
    const testid = el.getAttribute && (el.getAttribute('data-testid') || el.getAttribute('data-test-id'));
    if (testid) {
      desc.kind = 'testid';
      desc.value = testid;
      return desc;
    }
    if (el.id && /^[A-Za-z][\w-]*$/.test(el.id)) {
      desc.kind = 'css';
      desc.value = '#' + el.id;
      return desc;
    }
    const aria = el.getAttribute && el.getAttribute('aria-label');
    if (aria) {
      desc.kind = 'aria';
      desc.value = aria;
      return desc;
    }
    desc.kind = 'css';
    desc.value = cssPath(el);
    return desc;
  }

  function cssPath(el) {
    const parts = [];
    let node = el;
    let depth = 0;
    while (node && node.nodeType === 1 && depth < 8) {
      let part = node.tagName.toLowerCase();
      const cls = (node.getAttribute('class') || '')
        .split(/\s+/)
        .filter((c) => c && c.length < 30 && !/^\d/.test(c) && !/[:[\]()]/.test(c))
        .slice(0, 2);
      if (cls.length) part += '.' + cls.join('.');
      const parent = node.parentElement;
      if (parent) {
        const sameTag = Array.from(parent.children).filter((c) => c.tagName === node.tagName);
        if (sameTag.length > 1) part += `:nth-of-type(${sameTag.indexOf(node) + 1})`;
      }
      parts.unshift(part);
      node = node.parentElement;
      depth++;
    }
    return parts.join(' > ');
  }

  /* Kaydedilmiş seçiciyi çözer. */
  function resolveTaught(desc) {
    if (!desc || !desc.value) return null;
    try {
      if (desc.kind === 'testid') {
        return find({ testid: desc.value });
      }
      if (desc.kind === 'aria') {
        return find({ css: `[aria-label="${desc.value.replace(/"/g, '\\"')}"]` });
      }
      return find({ css: desc.value });
    } catch (_) {
      return null;
    }
  }

  CENTIK.dom = {
    CLICKABLE_SELECTOR,
    deepAll,
    deepQueryAll,
    visible,
    enabled,
    textOf,
    labelOf,
    matches,
    find,
    findAll,
    findText,
    pickBest,
    waitFor,
    click,
    typeInto,
    pressKey,
    dataUrlToFile,
    setInputFiles,
    dropFiles,
    describe,
    candidates,
    selectorFor,
    cssPath,
    resolveTaught
  };
})();
