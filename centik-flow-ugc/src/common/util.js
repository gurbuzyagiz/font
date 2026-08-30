/* Çentik UGC Studio — ortak yardımcılar. */
(function () {
  const g = globalThis;
  const CENTIK = g.CENTIK || (g.CENTIK = {});

  const util = {
    sleep(ms) {
      return new Promise((r) => setTimeout(r, ms));
    },

    uid(prefix = 'id') {
      return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
    },

    nowIso() {
      return new Date().toISOString();
    },

    clock() {
      return new Date().toLocaleTimeString('tr-TR', { hour12: false });
    },

    /* Türkçe duyarlı normalizasyon: karşılaştırmalar için küçük harf + aksan sadeleştirme. */
    norm(s) {
      if (s === null || s === undefined) return '';
      let out = String(s);
      try {
        out = out.toLocaleLowerCase('tr');
      } catch (_) {
        out = out.toLowerCase();
      }
      out = out
        .replace(/ı/g, 'i')
        .replace(/İ/g, 'i')
        .replace(/ş/g, 's')
        .replace(/ğ/g, 'g')
        .replace(/ü/g, 'u')
        .replace(/ö/g, 'o')
        .replace(/ç/g, 'c')
        .replace(/â/g, 'a')
        .replace(/î/g, 'i')
        .replace(/û/g, 'u');
      return out.replace(/\s+/g, ' ').trim();
    },

    /* "9:16" gibi metinleri, Material ligature adlarına da çevirir. */
    ratioLigature(ratio) {
      return 'crop_' + String(ratio).replace(':', '_');
    },

    /* Google Docs bağlantısından doküman kimliğini çıkarır. */
    docIdFrom(input) {
      if (!input) return '';
      const s = String(input).trim();
      const m = s.match(/\/document\/d\/([a-zA-Z0-9_-]{10,})/);
      if (m) return m[1];
      if (/^[a-zA-Z0-9_-]{20,}$/.test(s)) return s;
      return '';
    },

    /* Metinden ```json ... ``` bloklarını veya ilk dengeli JSON nesnesini çıkarır. */
    extractJson(text) {
      if (!text) return null;
      const str = String(text);
      const fence = str.match(/```(?:json)?\s*([\s\S]*?)```/i);
      const candidates = [];
      if (fence && fence[1]) candidates.push(fence[1].trim());
      const start = str.indexOf('{');
      if (start >= 0) {
        let depth = 0;
        let inStr = false;
        let esc = false;
        for (let i = start; i < str.length; i++) {
          const ch = str[i];
          if (inStr) {
            if (esc) esc = false;
            else if (ch === '\\') esc = true;
            else if (ch === '"') inStr = false;
            continue;
          }
          if (ch === '"') inStr = true;
          else if (ch === '{') depth++;
          else if (ch === '}') {
            depth--;
            if (depth === 0) {
              candidates.push(str.slice(start, i + 1));
              break;
            }
          }
        }
      }
      candidates.push(str.trim());
      for (const c of candidates) {
        try {
          const parsed = JSON.parse(c);
          if (parsed && typeof parsed === 'object') return parsed;
        } catch (_) {
          /* sıradaki adaya geç */
        }
      }
      return null;
    },

    /* Blob/File -> data URL */
    fileToDataUrl(file) {
      return new Promise((resolve, reject) => {
        const fr = new FileReader();
        fr.onerror = () => reject(new Error('Dosya okunamadı: ' + (file && file.name)));
        fr.onload = () => resolve(String(fr.result));
        fr.readAsDataURL(file);
      });
    },

    /* data URL -> {mime, bytes:Uint8Array} */
    dataUrlToBytes(dataUrl) {
      const s = String(dataUrl || '');
      const comma = s.indexOf(',');
      if (comma < 0) throw new Error('Geçersiz data URL');
      const header = s.slice(0, comma);
      const mime = (header.match(/^data:([^;]+)/) || [])[1] || 'application/octet-stream';
      const isB64 = /;base64/i.test(header);
      const body = s.slice(comma + 1);
      if (!isB64) {
        const txt = decodeURIComponent(body);
        const bytes = new Uint8Array(txt.length);
        for (let i = 0; i < txt.length; i++) bytes[i] = txt.charCodeAt(i) & 0xff;
        return { mime, bytes };
      }
      const bin = atob(body);
      const bytes = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
      return { mime, bytes };
    },

    humanSize(bytes) {
      const n = Number(bytes) || 0;
      if (n < 1024) return n + ' B';
      if (n < 1024 * 1024) return (n / 1024).toFixed(1) + ' KB';
      return (n / (1024 * 1024)).toFixed(1) + ' MB';
    },

    /* Belirli bir koşul sağlanana kadar bekler. fn true/obj dönerse çözülür. */
    async waitUntil(fn, { timeout = 30000, interval = 300, label = 'koşul' } = {}) {
      const started = Date.now();
      let lastErr = null;
      while (Date.now() - started < timeout) {
        try {
          const v = await fn();
          if (v) return v;
        } catch (e) {
          lastErr = e;
        }
        await util.sleep(interval);
      }
      const suffix = lastErr ? ` (son hata: ${lastErr.message})` : '';
      throw new Error(`Zaman aşımı: ${label} ${Math.round(timeout / 1000)} sn içinde gerçekleşmedi${suffix}`);
    },

    /* Hata mesajını okunur hale getirir. */
    errText(e) {
      if (!e) return 'Bilinmeyen hata';
      if (typeof e === 'string') return e;
      return e.message || String(e);
    },

    /* Uzun metni kırpar (ChatGPT'ye bağlam gönderirken). */
    clip(text, max = 12000) {
      const s = String(text || '');
      if (s.length <= max) return s;
      return s.slice(0, max) + `\n\n[... ${s.length - max} karakter kırpıldı ...]`;
    },

    /* Basit derin kopya (JSON güvenli veriler için). */
    clone(obj) {
      return obj === undefined ? obj : JSON.parse(JSON.stringify(obj));
    },

    /* Dosya adı için güvenli slug. */
    slug(s, fallback = 'centik') {
      const base = util
        .norm(s)
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-+|-+$/g, '');
      return base || fallback;
    }
  };

  CENTIK.util = util;
})();
