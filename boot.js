/* Shade relay boot loader.
 * Adapted from Opium's upstream relay loader (lightspeedsystems-inc/storage):
 * same service worker, Jet runtime, libcurl transport, WISP probing and codec.
 * Differences: Shade is a light-DOM app, so main.html is fetched from this origin
 * and mounted into document.body instead of a closed shadow root.
 */
(async () => {
  const STORAGE_BASE = "https://cdn.jsdelivr.net/gh/lightspeedsystems-inc/storage@main/";
  const sleep = (e) => new Promise((t) => setTimeout(t, e));
  const store = (e, t) => {
    try {
      if (void 0 === t) return localStorage[e];
      localStorage[e] = t;
    } catch {}
  };
  const hasScheme = (e) => e.includes("://");
  const toWss = (e) => (hasScheme(e) ? e : `wss://${e}/`);
  const wispHosts = [
    ,
    "cdn.vipersfutbol.com",
    "cdn.pcesc.org",
    "cdn.kcchallengevbc.com",
    "cdn.goaplytexas.org",
    "cdn.clearfieldswimming.com",
    "cdn.richardacademy.cfd",
    "cdn.gatotravel.com",
    "wss://saintongemarais.com/connection/",
    "wss://kidsprepglade.org/vv/",
    "wss://restorecounselingcenter.com/wi/",
    "wss://mathematics.aplusmartialarts-templehills.com/wind/",
    "wss://mathematics.southpadreislandkiteboarding.com/wind/",
  ];

  const bootEl = document.getElementById("sh-boot");
  const bootText = document.getElementById("sh-boot-text");
  const setStatus = (text) => {
    if (bootText) bootText.textContent = text;
  };
  const fail = (text) => {
    if (!bootEl || !bootEl.isConnected) {
      document.body.replaceChildren();
      document.body.appendChild(bootEl || Object.assign(document.createElement("div"), { id: "sh-boot" }));
    }
    if (bootText) bootText.textContent = text;
  };

  function testWlspDomain(e) {
    return new Promise((t) => {
      let o;
      try {
        o = new WebSocket(toWss(e));
      } catch {
        return t(null);
      }
      o.binaryType = "arraybuffer";
      const r = (Math.floor(4294967294 * Math.random()) + 1) >>> 0;
      let n = false,
        a = 0;
      const c = (v) => {
        clearTimeout(l);
        o.onmessage = o.onerror = o.onclose = null;
        try {
          o.close();
        } catch {}
        t(v);
      };
      const l = setTimeout(() => c(null), 3e3);
      o.onerror = o.onclose = () => c(null);
      o.onmessage = ({ data: e }) => {
        if (!(e instanceof ArrayBuffer) || e.byteLength < 5) return c(null);
        const t = new DataView(e),
          i = t.getUint8(0),
          l = t.getUint32(1, !0);
        if (n) return l === r && c(Math.round(performance.now() - a));
        if (0 === l)
          if (5 === i) o.send(new Uint8Array([5, 0, 0, 0, 0, 2, 1]));
          else if (3 === i) {
            const e = new Uint8Array([1, 0, 0, 0, 0, 1, 69, 0, ...new TextEncoder().encode("127.0.0.1")]);
            new DataView(e.buffer).setUint32(1, r, !0);
            n = true;
            a = performance.now();
            o.send(e);
          }
      };
    });
  }

  async function getWlsp() {
    const saved = store("WID") ? +store("WID") : NaN;
    const list = new Set(Number.isInteger(saved) && wispHosts[saved] && !hasScheme(wispHosts[saved]) ? [saved] : []);
    wispHosts.forEach((v, i) => list.add(i));
    let r = 0;
    for (const i of list) {
      setStatus(`finding unblocked server (${++r}/${list.size})`);
      const ms = await testWlspDomain(wispHosts[i]);
      if (ms !== null) {
        if (!hasScheme(wispHosts[i])) store("WID", i);
        window.WlspPing = ms;
        window.WlspIsBackup = hasScheme(wispHosts[i]);
        return toWss(wispHosts[i]);
      }
    }
    window.WlspIsBackup = hasScheme(wispHosts.at(-1));
    return toWss(wispHosts.at(-1));
  }

  window.devMode = false;
  window.controller = null;
  window.transport = null;
  window.getAsset = (e) => STORAGE_BASE + e + (e.includes("?") ? "&" : "?") + "raw";
  window.loadScript = (e, t, o, r, n) =>
    new Promise((a, i) => {
      const c = document.createElement("script");
      c.src = e;
      if (r) c.id = r;
      c.onload = () => {
        if (t) t();
        else c.remove();
        a();
      };
      c.onerror = () => {
        if (o) o();
        else c.remove();
        i(new Error("failed to load " + e + ", try CTRL + SHIFT + R"));
      };
      (n || document.head || document.documentElement).appendChild(c);
    });

  const swc = (() => {
    try {
      return navigator.serviceWorker;
    } catch {}
  })();
  const swReg = (e = (() => {
    const p = window.swPath || "sw.js";
    return p + (p.includes("?") ? "&" : "?") + "raw";
  })()) => swc.register(e, { updateViaCache: "none" });

  async function saveAssetsBase() {
    try {
      const req = indexedDB.open("O");
      req.onupgradeneeded = () => {
        const spec = { cache: "", chats: "id", bookmarks: "id", mvies: "id", routes: "", auth: "", blox: "", relay: "" };
        for (const name in spec) req.result.createObjectStore(name, spec[name] ? { keyPath: spec[name] } : void 0);
      };
      const db = await new Promise((res, rej) => {
        req.onsuccess = () => res(req.result);
        req.onerror = rej;
      });
      const tx = db.transaction("cache", "readwrite");
      tx.objectStore("cache").put(STORAGE_BASE, "assetsBase");
      await new Promise((res) => {
        tx.oncomplete = tx.onerror = tx.onabort = res;
      });
      db.close();
    } catch {}
  }

  async function swAlive(reg) {
    for (let t = 0; t < 20; t++) {
      const ctl = new AbortController();
      const timer = setTimeout(() => ctl.abort(), 2e3);
      try {
        const res = await fetch(new URL("__sw_alive", reg.scope), { cache: "no-store", signal: ctl.signal });
        if ("true" === (await res.text())) return true;
      } catch {
      } finally {
        clearTimeout(timer);
      }
      await sleep(100);
    }
    return false;
  }

  function swSoftReload() {
    try {
      if (sessionStorage.swSoft) return false;
      sessionStorage.swSoft = 1;
    } catch {
      return false;
    }
    location.reload();
    return true;
  }

  async function swReset() {
    try {
      if (sessionStorage.swReloaded) return false;
      sessionStorage.swReloaded = 1;
    } catch {
      return false;
    }
    await Promise.race([
      swc
        .getRegistrations()
        .then((regs) => Promise.all(regs.map((reg) => reg.unregister())))
        .catch(() => {}),
      sleep(2e3),
    ]);
    location.reload();
    return true;
  }

  async function swStart() {
    const reg = await Promise.race([swReg(), sleep(1e4)]);
    if (!reg) throw new Error("service worker registration timed out");
    if (!swc.controller) {
      const changed = new Promise((res) => swc.addEventListener("controllerchange", res, { once: true }));
      const pending = reg.installing || reg.waiting;
      const gone = new Promise((res) => {
        if ("redundant" === pending?.state) res();
        pending?.addEventListener("statechange", () => "redundant" === pending.state && res());
      });
      reg.active?.postMessage({ type: "OPM:claim" });
      await Promise.race([changed, gone, sleep(pending ? 1e4 : 5e3)]);
    }
    if (!swc.controller) {
      const slow = !(!reg.installing && !reg.waiting);
      if (!slow && swSoftReload()) return false;
      throw Object.assign(new Error(slow ? "service worker is still installing (slow network)" : "page never came under service worker control"), { noReset: slow });
    }
    if (!(await swAlive(reg))) throw new Error("service worker is not responding");
    try {
      delete sessionStorage.swSoft;
    } catch {}
    return true;
  }

  try {
    setStatus("starting");
    window.isSingleFile = new URLSearchParams(location.search).has("sf") || /[?&]sf(?:[=&]|$)/.test(location.href);
    if (window.top !== window.self && window.isSingleFile) {
      setStatus("singlefile, waiting for top frame");
      const token = Math.random().toString(36).slice(2);
      await new Promise((res) => {
        addEventListener("message", function onMsg(ev) {
          if (ev.data === token) {
            removeEventListener("message", onMsg);
            res();
          }
        });
        window.top.postMessage(token, "*");
      });
    }

    const savedBase = Promise.race([saveAssetsBase(), sleep(4e3)]);
    setStatus("loading jet");
    const jetScripts = ["jet.core.js", "jet.api.js", "jet.utils.js"].map((e) => getAsset("sj/" + e));
    for (const e of jetScripts.slice(1)) document.head.appendChild(Object.assign(document.createElement("link"), { rel: "preload", as: "script", href: e }));
    for (const e of jetScripts) await loadScript(e);
    if (!swc) return setStatus("service workers are disabled or unsupported in this browser");

    setStatus("registering service worker (if you are stuck here for over 30 seconds, reload)");
    const slowTimer = setTimeout(() => setStatus("registering service worker (slow network or device, still working...)"), 5e3);
    try {
      await savedBase;
      if (!(await swStart())) return;
    } catch (e) {
      if (!e.noReset && (await swReset())) return;
      return setStatus("service worker failed: " + (e?.message || e) + " (reload to try again)");
    } finally {
      clearTimeout(slowTimer);
    }

    // Keep the service worker alive and revive it if the browser recycles it.
    let revivePending = null;
    const ensureSw = () =>
      revivePending ||
      (revivePending = (async () => {
        try {
          const reg = await swc.getRegistration();
          if (reg) {
            if (!(await swAlive(reg)) && (await swReset())) return;
          } else await swReg();
        } catch {}
        if (!controller || !swc.controller || (swc.controller === controller.serviceWorkerController && pendingTokens().size)) return;
        controller.serviceWorkerController = swc.controller;
        controller.setupMessagePort();
      })().finally(() => (revivePending = null)));
    let markReady;
    const ready = new Promise((res) => (markReady = res));
    const pendingMap = new WeakMap();
    const pendingTokens = () => pendingMap.get(controller.port) || pendingMap.set(controller.port, new Set()).get(controller.port);
    let swRevivedAt = 0;

    setStatus("finding unblocked server");
    if (!window.wlspServer) window.wlspServer = await getWlsp();

    setStatus("initializing transport");
    transport = new (await import(getAsset("curl/index.mjs"))).default({
      wisp: window.wlspServer,
      legitHeaders: !/Firefox\//.test(navigator.userAgent),
    });
    await transport.init();

    setStatus("initializing runtime");
    controller = new $jetController.Controller({
      serviceworker: swc.controller,
      transport: transport,
      jetConfig: { maskedfiles: ["jet.inject.js", "jet.wasm.js"] },
      config: {
        jetPath: getAsset("sj/jet.core.js"),
        wasmPath: getAsset("sj/jet.wasm"),
        injectPath: getAsset("sj/jet.inject.js"),
        virtualWasmPath: "jet.wasm.js",
        codec:{encode:e=>{if(!e)return e;let t=globalThis.__jck??Object.defineProperty(globalThis,"__jck",{value:[location.origin.replace(/^\w+:\/\/|:\d+$/g,""),navigator.hardwareConcurrency,navigator.deviceMemory,navigator.platform,navigator.userAgent.replace(/[\d.]+/g,"")].join().split("").reduce(((e,t)=>Math.imul(e^t.charCodeAt(),16777619)),2166136261)}).__jck;const o=e.startsWith("https://")&&e.length>8,r=(new TextEncoder).encode(o?e.slice(8):e);for(let e,o=0;o<r.length;o++,e>>>=8)3&o||(t^=t<<13,t^=t>>>17,t^=t<<5,e=t),r[o]^=e;let n="";for(let e=0;e<r.length;e+=8192)n+=String.fromCharCode.apply(null,r.subarray(e,e+8192));return(o?"":"Z0")+btoa(n).slice(0,(4*r.length+2)/3|0).replace(/Z/g,"Zz").replace(/\+/g,"Zp").replace(/\//g,"Zs")},decode:e=>{if(!e)return e;let t=globalThis.__jck??Object.defineProperty(globalThis,"__jck",{value:[location.origin.replace(/^\w+:\/\/|:\d+$/g,""),navigator.hardwareConcurrency,navigator.deviceMemory,navigator.platform,navigator.userAgent.replace(/[\d.]+/g,"")].join().split("").reduce(((e,t)=>Math.imul(e^t.charCodeAt(),16777619)),2166136261)}).__jck;const o=e.indexOf("/"),r=o>0?e.slice(o):"",n=e.startsWith("Z0"),a=(r?e.slice(0,o):e).slice(2*n),i=a.replace(/Zp/g,"+").replace(/Zs/g,"/").replace(/Zz/g,"Z"),c=/^(?:[^\WZ_]|Z[zps])*$/.test(a)&&i.length%4!=1?atob(i):"",l=new Uint8Array(c.length);for(let e,o=0;o<l.length;o++,e>>>=8)3&o||(t^=t<<13,t^=t>>>17,t^=t<<5,e=t),l[o]=c.charCodeAt(o)^e;try{const e=new TextDecoder("utf-8",{ignoreBOM:!0,fatal:!0}).decode(l);if(c&&btoa(c).slice(0,i.length)==i&&!/[\0-\x1f\x7f]/.test(e)&&(!r||(n?/^[a-z][\w+.-]*:/i:/^[\w-]+(\.[\w-]+)+(:\d+)?(\/|$)/).test(e)))return(n?"":"https://")+e+r}catch{}return e}},
        prefix: new URL("./~/", location.href).pathname,
      },
    });

    const origReadyResolve = controller.readyResolve;
    controller.readyResolve = (...e) => (markReady(true), origReadyResolve.apply(controller, e));
    const { recieve, sendRaw } = controller.rpc;
    controller.rpc.recieve = function (e) {
      return "request" === e?.[this.id]?.$type && pendingTokens().add(e[this.id].$token), recieve.call(this, e);
    };
    controller.rpc.sendRaw = function (e, t) {
      return "response" === e?.[this.id]?.$type && pendingTokens().delete(e[this.id].$token), sendRaw.call(this, e, t);
    };
    addEventListener("pagehide", () => {
      for (const token of pendingTokens()) controller.rpc.sendRaw({ [controller.rpc.id]: { $type: "response", $token: token, $error: "page closed" } }, []);
    });
    swc.addEventListener("controllerchange", () => {
      if (!swc.controller) return;
      controller.serviceWorkerController = swc.controller;
      controller.setupMessagePort();
    });
    swc.addEventListener("message", (e) => {
      const t = e.data?.$controller$swrevive;
      if (!t || void 0 === t.id || t.id === controller.id || Date.now() - swRevivedAt < 2e3) return;
      swRevivedAt = Date.now();
      controller.serviceWorkerController = swc.controller || controller.serviceWorkerController;
      controller.setupMessagePort();
    });
    setInterval(ensureSw, 1e4);
    addEventListener("focus", ensureSw);

    for (let attempt = 0; !(await Promise.race([ready, sleep(4e3)])); attempt++) {
      if (5 === attempt) {
        if (await swReset()) return;
        throw new Error("the service worker never answered the jet handshake");
      }
      setStatus("initializing runtime (retrying)");
      controller.serviceWorkerController = swc.controller || controller.serviceWorkerController;
      controller.setupMessagePort();
    }
    await controller.wait();
    controller.guardServiceWorkerRevive = false;

    setStatus("loading interface");
    const ac = new AbortController();
    const loadTimer = setTimeout(() => ac.abort(new Error("main.html timed out")), 3e4);
    const res = await fetch(new URL("main.html", location.href), { cache: "no-store", signal: ac.signal });
    if (!res.ok) throw new Error("main.html " + res.status);
    const app = new DOMParser().parseFromString(await res.text(), "text/html");
    clearTimeout(loadTimer);
    await savedBase;

    // Light-DOM mount: copy the app shell's head (styles/links/meta) and body into the live document.
    document.title = app.title || document.title;
    for (const node of [...app.head.children]) {
      const tag = node.tagName;
      if (tag === "SCRIPT" || tag === "TITLE") continue;
      if (tag === "META" && (node.getAttribute("charset") || node.getAttribute("name") === "viewport")) continue;
      document.head.appendChild(node.cloneNode(true));
    }
    for (const attr of app.body.attributes) document.body.setAttribute(attr.name, attr.value);
    document.body.replaceChildren();
    for (const node of [...app.body.children]) {
      if (node.tagName === "SCRIPT") continue;
      document.body.appendChild(node.cloneNode(true));
    }
    window.shadowRoot = document.body;

    for (const s of [...app.head.querySelectorAll("script"), ...app.body.querySelectorAll("script")]) {
      const el = document.createElement("script");
      if (s.src) {
        el.src = s.src;
        await new Promise((done) => {
          el.onload = el.onerror = done;
          document.head.appendChild(el);
        });
        el.remove();
      } else {
        el.textContent = s.textContent;
        document.head.appendChild(el);
        el.remove();
      }
    }
  } catch (e) {
    console.error(e);
    fail("failed to start: " + (e?.message || e) + " (reload to try again)");
  }
})();
