/* Çentik UGC Studio — test ortamı: eklenti modüllerini Node içinde
 * sahte chrome/DOM API'leriyle yükler. verify.mjs ve simulate.mjs kullanır.
 */
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

export const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');

export const LOAD_ORDER = [
  'src/common/constants.js',
  'src/common/util.js',
  'src/common/store.js',
  'src/common/prompts.js',
  'src/common/shotplan.js',
  'src/background/tabs.js',
  'src/background/docs.js',
  'src/background/chatgpt.js',
  'src/background/flow.js',
  'src/background/orchestrator.js',
  'src/content/shared/cs-core.js',
  'src/content/shared/cs-dom.js',
  'src/content/shared/cs-picker.js',
  'src/content/flow/flow-selectors.js',
  'src/content/flow/flow-actions.js',
  'src/content/flow/flow-hud.js'
];

export function readFile(rel) {
  return fs.readFileSync(path.join(ROOT, rel), 'utf8');
}

function makeChrome(storage) {
  return {
    runtime: {
      id: 'test',
      lastError: null,
      getURL: (p) => 'chrome-extension://test/' + p,
      sendMessage: async () => ({ ok: true }),
      onMessage: { addListener() {} },
      onInstalled: { addListener() {} },
      onStartup: { addListener() {} }
    },
    storage: {
      local: {
        async get(key) {
          if (key == null) return Object.fromEntries(storage);
          const keys = Array.isArray(key) ? key : [key];
          const out = {};
          for (const k of keys) if (storage.has(k)) out[k] = storage.get(k);
          return out;
        },
        async set(obj) {
          for (const [k, v] of Object.entries(obj)) storage.set(k, v);
        },
        async remove(key) {
          const keys = Array.isArray(key) ? key : [key];
          for (const k of keys) storage.delete(k);
        }
      },
      onChanged: { addListener() {} }
    },
    tabs: {
      query: async () => [],
      sendMessage: async () => ({ ok: true }),
      create: async () => ({ id: 1, windowId: 1 }),
      update: async () => ({ id: 1 }),
      get: async () => ({ id: 1, status: 'complete' })
    },
    windows: { update: async () => ({}) },
    scripting: { executeScript: async () => [], insertCSS: async () => [] },
    alarms: { create: async () => {}, onAlarm: { addListener() {} } },
    action: { onClicked: { addListener() {} } },
    sidePanel: { setPanelBehavior: async () => {}, open: async () => {} },
    downloads: { download: async () => 1 }
  };
}

function fakeElement() {
  const el = {
    style: {},
    classList: { add() {}, remove() {}, toggle() {}, contains: () => false },
    appendChild() {},
    remove() {},
    addEventListener() {},
    querySelector: () => null,
    querySelectorAll: () => [],
    setAttribute() {},
    getAttribute: () => null,
    innerHTML: '',
    textContent: ''
  };
  return el;
}

/* Modülleri yükler ve {CENTIK, sandbox, storage} döner. */
export function createEnv() {
  const storage = new Map();
  const sandbox = {
    console,
    setTimeout,
    clearTimeout,
    setInterval,
    clearInterval,
    URL,
    TextEncoder,
    TextDecoder,
    atob: (s) => Buffer.from(s, 'base64').toString('binary'),
    btoa: (s) => Buffer.from(s, 'binary').toString('base64'),
    fetch: async () => ({ ok: false, status: 0, text: async () => '' }),
    chrome: makeChrome(storage),
    location: { href: 'https://labs.google/fx/tools/flow', origin: 'https://labs.google', pathname: '/fx/tools/flow' },
    navigator: { clipboard: { writeText: async () => {} } },
    document: {
      title: 'test',
      documentElement: fakeElement(),
      body: Object.assign(fakeElement(), { innerText: '' }),
      createElement: () => fakeElement(),
      querySelector: () => null,
      querySelectorAll: () => [],
      addEventListener() {},
      removeEventListener() {},
      getElementById: () => null,
      execCommand: () => true,
      createRange: () => ({ selectNodeContents() {} })
    },
    getComputedStyle: () => ({ display: 'block', visibility: 'visible', opacity: '1' }),
    MutationObserver: class { observe() {} disconnect() {} },
    DataTransfer: class { constructor() { this.items = { add() {} }; this.files = []; } setData() {} },
    File: class {},
    FileReader: class {},
    Event: class { constructor(t) { this.type = t; } },
    InputEvent: class { constructor(t) { this.type = t; } },
    KeyboardEvent: class { constructor(t) { this.type = t; } },
    MouseEvent: class { constructor(t) { this.type = t; } },
    PointerEvent: class { constructor(t) { this.type = t; } },
    ClipboardEvent: class { constructor(t) { this.type = t; } },
    DragEvent: class { constructor(t) { this.type = t; } },
    CustomEvent: class { constructor(t) { this.type = t; } },
    HTMLInputElement: class {},
    HTMLTextAreaElement: class {},
    NodeFilter: { SHOW_ELEMENT: 1 }
  };
  sandbox.window = sandbox;
  sandbox.globalThis = sandbox;
  sandbox.self = sandbox;

  const context = vm.createContext(sandbox);
  const errors = [];
  for (const rel of LOAD_ORDER) {
    try {
      new vm.Script(readFile(rel), { filename: rel }).runInContext(context);
    } catch (err) {
      errors.push(`${rel}: ${err.message}`);
    }
  }
  return { CENTIK: sandbox.CENTIK, sandbox, storage, errors };
}
