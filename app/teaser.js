// Wintermere 1.0 – düstere Teaser vor der Zeitung und Countdown darüber.
// Schaltet sich ab START von selbst ab. Vorschau: ?teaser=augen | gast | jagd | telegramm
(() => {
  'use strict';

  const START = Date.parse('2027-01-01T00:00:00+01:00'); // 1. Januar, 0:00 Uhr deutscher Zeit
  const SCHLAG = 8600;  // ms bis zum Schlussbild
  const ENDE = 12800;   // ms bis zur Zeitung

  const params = new URLSearchParams(location.search);
  if (params.has('admin-preview')) return; // Vorschau in der Redaktion bleibt frei
  const wunsch = params.get('teaser');
  const ordner = new URL('.', document.currentScript.src).href;
  const ruhig = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const wurzel = document.documentElement;

  const zufall = (a, b) => a + Math.random() * (b - a);
  function el(klasse, eltern, html = '') {
    const e = document.createElement('div');
    e.className = klasse;
    e.innerHTML = html;
    if (eltern) eltern.append(e);
    return e;
  }

  // ---------- Ablauf ----------
  let zeiten = [];
  const nach = (ms, fn) => zeiten.push(setTimeout(fn, ms));
  const alle = (ms, fn) => zeiten.push(setInterval(fn, ms));

  function zeige(e, von, bis, ein = 700, aus = 500) {
    nach(von, () => e.animate([{ opacity: 0 }, { opacity: 1 }], { duration: ein, fill: 'forwards', easing: 'ease-out' }));
    if (bis) nach(bis, () => e.animate([{ opacity: 1 }, { opacity: 0 }], { duration: aus, fill: 'forwards' }));
  }
  function satz(b, text, top, von, bis, klasse = '') {
    const e = el('wt-satz ' + klasse, b, text);
    e.style.top = top + '%';
    zeige(e, von, bis);
    return e;
  }
  function beben(e, staerke = 14, dauer = 520) {
    if (ruhig) return;
    const bilder = Array.from({ length: 9 }, (_, i) => {
      const s = staerke * (1 - i / 8);
      return { transform: `translate(${zufall(-s, s)}px, ${zufall(-s, s)}px)` };
    });
    e.animate(bilder, { duration: dauer });
  }

  // ---------- Ton (komplett erzeugt, keine Audiodateien) ----------
  const ton = (() => {
    let ctx, aus, hall, rauschen;
    function start() {
      try {
        ctx = new (window.AudioContext || window.webkitAudioContext)();
        let laut = 30; // gleicher Regler wie die Musik des Ladebildschirms
        try {
          const v = JSON.parse(localStorage.getItem('wintermere-music') || 'null')?.volume;
          if (Number.isFinite(v)) laut = Math.max(0, Math.min(100, v));
        } catch { /* Speicher gesperrt */ }
        const presse = ctx.createDynamicsCompressor();
        aus = ctx.createGain();
        aus.gain.value = Math.min(.8, laut / 100 * 1.5);
        aus.connect(presse).connect(ctx.destination);
        const n = ctx.sampleRate;
        rauschen = ctx.createBuffer(1, n * 3, n);
        const r = rauschen.getChannelData(0);
        for (let i = 0; i < r.length; i++) r[i] = Math.random() * 2 - 1;
        const raum = ctx.createBuffer(2, n * 3, n);
        for (let k = 0; k < 2; k++) {
          const d = raum.getChannelData(k);
          for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / d.length, 3);
        }
        hall = ctx.createConvolver();
        hall.buffer = raum;
        const nass = ctx.createGain();
        nass.gain.value = .5;
        hall.connect(nass).connect(aus);
        ctx.resume().catch(() => {});
      } catch { ctx = null; }
    }
    // Lautstärkeverlauf: Punkte [Sekunde, Wert]
    function huelle(punkte, mitHall) {
      const g = ctx.createGain(), t = ctx.currentTime;
      g.gain.setValueAtTime(0.0001, t);
      for (const [s, w] of punkte) g.gain.linearRampToValueAtTime(Math.max(w, .0001), t + s);
      g.connect(aus);
      if (mitHall) g.connect(hall);
      return g;
    }
    function welle(typ, f1, f2, dauer, ziel) {
      const o = ctx.createOscillator(), t = ctx.currentTime;
      o.type = typ;
      o.frequency.setValueAtTime(f1, t);
      o.frequency.exponentialRampToValueAtTime(f2, t + dauer);
      o.connect(ziel);
      o.start(t);
      o.stop(t + dauer + .1);
      return o;
    }
    function wind(filter, f1, f2, dauer, ziel, q = 1) {
      const s = ctx.createBufferSource(), b = ctx.createBiquadFilter(), t = ctx.currentTime;
      s.buffer = rauschen;
      s.loop = true;
      b.type = filter;
      b.Q.value = q;
      b.frequency.setValueAtTime(f1, t);
      b.frequency.exponentialRampToValueAtTime(f2, t + dauer);
      s.connect(b).connect(ziel);
      s.start(t, Math.random() * 2);
      s.stop(t + dauer + .1);
    }
    const klaenge = {
      grollen(d) {
        const tief = ctx.createBiquadFilter();
        tief.type = 'lowpass';
        tief.frequency.value = 170;
        tief.connect(huelle([[2, .3], [d - .6, .42], [d, 0]], true));
        welle('sawtooth', 41, 43, d, tief);
        welle('sawtooth', 43.7, 41.5, d, tief);
        welle('sawtooth', 61.5, 58, d, tief);
        wind('bandpass', 260, 420, d, huelle([[2, .05], [d - .5, .1], [d, 0]], true), 2);
      },
      herz() {
        welle('sine', 74, 36, .16, huelle([[.01, .9], [.2, 0]]));
        setTimeout(() => ctx && welle('sine', 62, 32, .2, huelle([[.01, .6], [.24, 0]])), 210);
      },
      schlag() {
        welle('sine', 105, 26, 2.2, huelle([[.008, 1], [.5, .6], [2.3, 0]], true));
        welle('triangle', 58, 29, 1.6, huelle([[.008, .6], [1.6, 0]], true));
        wind('lowpass', 2600, 70, 1.4, huelle([[.005, .7], [.25, .25], [1.4, 0]], true));
      },
      donner() {
        wind('lowpass', 1500, 70, 1.9, huelle([[.01, .8], [.14, .3], [.3, .65], [.7, .28], [1.9, 0]], true));
      },
      anstieg(d) {
        wind('bandpass', 180, 4200, d, huelle([[d * .8, .16], [d - .03, .4], [d, 0]], true), 3);
        welle('sawtooth', 55, 230, d, huelle([[d - .03, .1], [d, 0]], true));
      },
      riss() {
        wind('bandpass', 5200, 900, .34, huelle([[.01, .8], [.34, 0]], true), 1.5);
        welle('sawtooth', 1250, 190, .3, huelle([[.01, .13], [.3, 0]], true));
      },
      knurren(d) {
        const tief = ctx.createBiquadFilter(), rau = ctx.createGain(), lfo = ctx.createOscillator(), hub = ctx.createGain();
        tief.type = 'lowpass';
        tief.frequency.value = 520;
        rau.gain.value = .55;
        hub.gain.value = .45;
        lfo.frequency.value = 27;
        lfo.connect(hub).connect(rau.gain);
        lfo.start();
        lfo.stop(ctx.currentTime + d + .1);
        rau.connect(tief).connect(huelle([[.25, .5], [d * .7, .4], [d, 0]], true));
        welle('sawtooth', 68, 47, d, rau);
        welle('sawtooth', 101, 71, d, rau);
      },
      tritt() { wind('lowpass', 420, 60, .11, huelle([[.005, .55], [.12, 0]])); },
      taste() { wind('bandpass', 2300, 1500, .025, huelle([[.002, .32], [.028, 0]]), 4); },
      piep(d) { welle('square', 610, 600, d, huelle([[.01, .06], [d - .01, .06], [d, 0]], true)); },
    };
    const spiel = (name, ...a) => { if (ctx) try { klaenge[name](...a); } catch { /* Teaser läuft stumm weiter */ } };
    function ende() {
      if (!ctx) return;
      const alt = ctx;
      aus.gain.setTargetAtTime(0, alt.currentTime, .22);
      ctx = null;
      setTimeout(() => alt.close().catch(() => {}), 1500);
    }
    return { start, spiel, ende };
  })();
  const klang = (ms, name, ...a) => nach(ms, () => ton.spiel(name, ...a));

  // ---------- Augenpaar ----------
  let nr = 0;
  function augen(b, x, y, breite) {
    const id = 'wt-iris' + nr++;
    const auge = `<path d="M0 16 Q34 0 100 38 Q46 56 0 16Z" fill="url(#${id})"/><ellipse cx="48" cy="28" rx="3.6" ry="14" fill="#050000"/>`;
    const e = el('wt-augen', b, `<svg viewBox="0 0 300 60"><defs><radialGradient id="${id}" cx=".48" cy=".5" r=".55">
      <stop offset="0" stop-color="#ffb04a"/><stop offset=".28" stop-color="#f02a14"/><stop offset="1" stop-color="#4d0303"/></radialGradient></defs>
      <g>${auge}</g><g transform="translate(300 0) scale(-1 1)">${auge}</g></svg>`);
    e.style.cssText = `left:${x}%;top:${y}%;width:${breite}vw`;
    const svg = e.firstElementChild;
    svg.style.transform = 'scaleY(0)';
    return {
      auf: (ms, d = 420) => nach(ms, () => svg.animate([{ transform: 'scaleY(0)' }, { transform: 'scaleY(1)' }], { duration: d, fill: 'forwards', easing: 'ease-out' })),
      blinzeln: ms => nach(ms, () => svg.animate([{ transform: 'scaleY(1)' }, { transform: 'scaleY(0)', offset: .45 }, { transform: 'scaleY(1)' }], { duration: 230 })),
      zu: ms => nach(ms, () => svg.animate([{ transform: 'scaleY(1)' }, { transform: 'scaleY(0)' }], { duration: 130, fill: 'forwards' })),
      e,
    };
  }

  // ---------- Die vier Teaser ----------
  const TEASER = {
    augen: {
      spiele(b) {
        el('wt-nebel', b);
        const haupt = augen(b, 50, 40, 19);
        haupt.auf(1100, 900);
        haupt.blinzeln(3100);
        haupt.e.animate([{ transform: 'translate(-50%,-50%) scale(.72)' }, { transform: 'translate(-50%,-50%) scale(1.12)' }], { duration: 8200, fill: 'forwards' });
        satz(b, 'Ihr habt geglaubt,', 66, 1900, 7900);
        satz(b, 'ihr wärt allein hier draußen.', 74, 3300, 7900);
        // Dann öffnen sich überall weitere Augen
        const plaetze = [[14, 24], [84, 30], [27, 58], [73, 13], [91, 62], [8, 54], [38, 12], [68, 56], [20, 88], [80, 87], [55, 91], [94, 10], [5, 78], [33, 34]];
        plaetze.forEach(([x, y], i) => {
          const paar = augen(b, x + zufall(-2, 2), y + zufall(-2, 2), zufall(3.5, 8));
          paar.auf(5000 + i * 170, 220);
          klang(5000 + i * 170, 'tritt');
          paar.zu(8150);
        });
        haupt.zu(8250);
        for (let t = 900; t < 5000; t += 1050) klang(t, 'herz');
        for (let t = 5000; t < 8000; t += 620) klang(t, 'herz');
        klang(5600, 'anstieg', 2.5);
      },
    },

    gast: {
      bild: 'gast.webp',
      spiele(b, bild) {
        const himmel = el('wt-himmel', b);
        el('wt-nebel', b);
        // [Zeit, Höhe der Figur in vh, Gesicht bei vh]
        const blicke = [[1300, 46, 36], [3700, 92, 24], [6500, 400, 40]];
        blicke.forEach(([ms, h, gesicht], i) => {
          const breite = h * 539 / 1516;
          const g = el('wt-gast', b, `<img alt="" src="${bild.src}">`);
          g.style.cssText = `height:${h}vh;width:${breite}vh;top:${gesicht - h * .094}vh;left:calc(50vw - ${breite * .43}vh)`;
          nach(ms, () => {
            const blitz = ruhig
              ? [{ opacity: 0 }, { opacity: .8, offset: .3 }, { opacity: 0 }]
              : [{ opacity: 1 }, { opacity: .15, offset: .16 }, { opacity: .95, offset: .3 }, { opacity: 0 }];
            const zeit = { duration: i === 2 ? 1700 : 1000, easing: 'ease-out' };
            himmel.animate(blitz, zeit);
            g.animate(blitz, zeit);
            if (i === 2) beben(b, 18, 700);
          });
          klang(ms + 60, 'donner');
          if (i === 2) klang(ms, 'schlag');
          // Nach dem Blitz glühen nur noch seine Augen
          const bis = [3600, 6400, 8350][i];
          for (const [ax, ay] of [[.372, .0838], [.466, .0805]]) {
            const glut = el('wt-glut', b);
            glut.style.left = `calc(50vw + ${breite * (ax - .43)}vh)`;
            glut.style.top = `${gesicht + h * (ay - .094)}vh`;
            const s = [.55, .9, 2.4][i];
            glut.style.transform = `scale(${s})`;
            zeige(glut, ms + 500, bis, 500, 90);
          }
        });
        satz(b, 'Er wurde nicht eingeladen.', 82, 2100, 5000);
        satz(b, 'Er kommt trotzdem.', 82, 5400, 8300, 'rot');
        for (let t = 500; t < 8300; t += 980) klang(t, 'herz');
        klang(7100, 'anstieg', 1.45);
      },
    },

    jagd: {
      bild: 'jaeger.webp',
      spiele(b, bild) {
        const welt = el('wt-lage', b);
        el('wt-mond', welt);
        el('wt-nebel', welt);
        const wald = (n, farbe, dick) => {
          let p = '';
          for (let i = 0; i < n; i++) {
            const x = (i + zufall(.1, .9)) / n * 1200, d = zufall(.5, 1) * dick, k = zufall(-14, 14);
            p += `<path d="M${x - d} 700 L${x + k - d * .5} 0 L${x + k + d * .5} 0 L${x + d} 700Z"/>`;
            for (let a = 0; a < 5; a++) {
              const y = zufall(20, 400), r = Math.random() < .5 ? -1 : 1, l = zufall(40, 120);
              p += `<path d="M${x + k * .6} ${y} Q${x + r * l * .5} ${y - 8} ${x + r * l} ${y - zufall(30, 80)} Q${x + r * l * .5} ${y + 4} ${x + k * .6} ${y + d * .7}Z"/>`;
            }
          }
          return el('wt-wald', welt, `<svg width="100%" height="100%" viewBox="0 0 1200 700" preserveAspectRatio="none" fill="${farbe}">${p}<rect y="640" width="1200" height="60"/></svg>`);
        };
        const fahrt = (e, weg) => e.animate([{ transform: `translateX(${weg}%)` }, { transform: `translateX(${-weg}%)` }], { duration: 7200, fill: 'both' });
        fahrt(wald(17, '#1b0605', 9), 1.5);

        const lauf = (ms, dauer, groesse, unten, rueck) => {
          const w = el('wt-wolf', welt);
          w.style.cssText = `width:${groesse}vh;height:${groesse}vh;bottom:${unten}vh;background-image:url("${bild.src}");transform:translateX(-120vw)`;
          const s = rueck ? ' scaleX(-1)' : '';
          const [a, z] = rueck ? ['105vw', `-${groesse + 5}vh`] : [`-${groesse + 5}vh`, '105vw'];
          let i = 0;
          nach(ms, () => {
            w.animate([{ transform: `translateX(${a})${s}` }, { transform: `translateX(${z})${s}` }], { duration: dauer, fill: 'forwards' });
            const takt = setInterval(() => {
              i = (i + 1) % 6;
              w.style.backgroundPosition = `${i % 3 * 50}% ${Math.floor(i / 3) * 100}%`;
            }, 85);
            zeiten.push(takt);
            nach(dauer, () => clearInterval(takt));
          });
          for (let t = 0; t < dauer; t += 190) klang(ms + t, 'tritt');
        };
        lauf(1500, 1900, 27, 9, false);
        fahrt(wald(8, '#070202', 21), 5);
        lauf(4000, 1150, 66, -3, true);

        zeige(welt, 0, 6500, 1300, 260);
        satz(b, 'Lauft.', 70, 1000, 3700, 'gross');
        satz(b, 'Es mag das.', 70, 5000, 6600, 'gross rot');
        klang(3700, 'knurren', 1.7);
        for (let t = 500; t < 6400; t += 640) klang(t, 'herz');

        // Kurze Stille im Schwarzen, dann reißt das Bild auf
        const spuren = [[250, 60, -150], [430, 10, -170], [620, 25, -165], [800, 90, -140]].map(([x, y, dx], i) => {
          const u = 640 - i % 2 * 50;
          return `<path d="M${x + 130} ${y} Q${x + 60 + dx * .2} ${(y + u) / 2} ${x + dx * .6} ${u} Q${x + 112 + dx * .2} ${(y + u) / 2 + 20} ${x + 130} ${y}Z" fill="#a80c0e"/>`;
        }).join('');
        const k = el('wt-lage', b, `<svg class="wt-krallen" viewBox="0 0 1000 700" preserveAspectRatio="none">${spuren}</svg>`);
        k.querySelectorAll('path').forEach((p, i) => {
          p.style.clipPath = 'inset(0 0 100% 0)';
          nach(7300 + i * 60, () => p.animate([{ clipPath: 'inset(0 0 100% 0)' }, { clipPath: 'inset(0 0 0% 0)' }], { duration: 170, fill: 'forwards', easing: 'ease-in' }));
        });
        nach(7330, () => beben(b, 24, 620));
        klang(7300, 'riss');
        klang(7390, 'riss');
        klang(7360, 'schlag');
      },
    },

    telegramm: {
      spiele(b) {
        const t = el('wt-telegramm', b, '<header><span>TELEGRAPHENAMT WINTERMERE</span><span>31. DEZ. · 23:58 UHR</span></header><p></p>');
        const p = t.querySelector('p');
        zeige(t, 100, 0, 900);
        alle(150, () => { if (!ruhig) t.style.filter = `brightness(${zufall(.8, 1.02)})`; });
        const text = 'SIND NUR NOCH ZU DRITT +++ DIE LAMPEN BRENNEN NICHT MEHR +++ ETWAS STEHT VOR DER TÜR +++ ';
        const rot = 'SCHICKT NIEMANDEN MEHR +++ ES TRÄGT UNSERE GESICHT—';
        const normal = document.createTextNode(''), warnung = document.createElement('b');
        p.append(normal, warnung);
        const voll = text + rot, tempo = 5900 / voll.length;
        [...voll].forEach((z, i) => nach(900 + i * tempo, () => {
          if (i < text.length) normal.data += z; else warnung.textContent += z;
          if (z !== ' ' && i % 2 === 0) ton.spiel('taste');
        }));
        klang(6800, 'piep', .75);
        // Die Lampe erlischt – und etwas schaut zurück
        nach(7550, () => t.animate([{ opacity: 1 }, { opacity: .25, offset: .3 }, { opacity: .7, offset: .5 }, { opacity: 0 }], { duration: ruhig ? 600 : 420, fill: 'forwards' }));
        const a = augen(b, 50, 44, 34);
        a.auf(8030, 130);
        klang(8030, 'knurren', .7);
        for (let s = 1000; s < 7000; s += 1000) klang(s, 'herz');
      },
    },
  };

  // ---------- Schlussbild ----------
  function schluss(b, w) {
    const s = el('wt-schluss', w, '<div class="name">WINTERMERE</div><div class="version">1.0</div><div class="datum">01.01.</div><div class="motto">Die Nacht gehört nicht mehr euch.</div>');
    const [name, version, datum, motto] = s.children;
    for (const e of [datum, motto]) e.style.opacity = 0;
    nach(SCHLAG, () => {
      b.remove();
      s.style.opacity = 1;
      if (!ruhig) version.animate([{ transform: 'scale(1.5)', filter: 'blur(9px)' }, { transform: 'scale(1)', filter: 'blur(0)' }], { duration: 210, easing: 'ease-in' });
      name.animate([{ letterSpacing: '.2em' }, { letterSpacing: '.25em' }], { duration: 4200, fill: 'forwards' });
      beben(s, 20, 650);
    });
    klang(SCHLAG, 'schlag');
    zeige(datum, SCHLAG + 750, 0, 500);
    klang(SCHLAG + 750, 'schlag');
    zeige(motto, SCHLAG + 1600, 0, 900);
    klang(SCHLAG + 2300, 'herz');
    klang(SCHLAG + 3300, 'herz');
  }

  function waehle() {
    const namen = Object.keys(TEASER);
    if (namen.includes(wunsch)) return wunsch;
    let letzter = null;
    try { letzter = localStorage.getItem('wintermere-teaser'); } catch { /* egal */ }
    const rest = namen.filter(n => n !== letzter);
    const wahl = rest[Math.floor(Math.random() * rest.length)];
    try { localStorage.setItem('wintermere-teaser', wahl); } catch { /* egal */ }
    return wahl;
  }

  function lade(datei) {
    if (!datei) return Promise.resolve(null);
    const bild = new Image();
    const da = new Promise((ok, nein) => { bild.onload = () => ok(bild); bild.onerror = () => nein(new Error('Bild fehlt')); });
    bild.src = ordner + datei;
    return Promise.race([
      da,
      new Promise((_, nein) => setTimeout(() => nein(new Error('Bild lädt zu langsam')), 4000)),
    ]);
  }

  function korn(w) {
    const c = document.createElement('canvas');
    c.width = c.height = 128;
    const x = c.getContext('2d'), d = x.createImageData(128, 128);
    for (let i = 0; i < d.data.length; i += 4) {
      d.data[i] = d.data[i + 1] = d.data[i + 2] = Math.random() * 255;
      d.data[i + 3] = 255;
    }
    x.putImageData(d, 0, 0);
    el('wt-korn', w).style.backgroundImage = `url(${c.toDataURL()})`;
  }

  // Musik des Ladebildschirms schweigt, solange der Teaser läuft
  const stumm = new Set();
  function musikAus() {
    document.querySelectorAll('audio').forEach(a => { if (!a.muted) { a.muted = true; stumm.add(a); } });
  }

  async function teaser() {
    let name = waehle(), w = null, fertig = false;
    const bild = lade(TEASER[name].bild).catch(() => null);
    if (document.readyState === 'loading') await new Promise(ok => document.addEventListener('DOMContentLoaded', ok, { once: true }));

    await new Promise(ok => {
      const taste = e => { if (!/^(F\d+|Control|Shift|Alt|Meta|Tab)$/.test(e.key)) stopp(e); };
      function stopp(e) {
        if (e) { e.preventDefault(); e.stopImmediatePropagation(); }
        if (fertig) return;
        fertig = true;
        window.removeEventListener('keydown', taste, true);
        window.removeEventListener('pointerdown', stopp, true);
        zeiten.forEach(clearTimeout); // gilt auch für Intervalle
        zeiten = [];
        ton.ende();
        stumm.forEach(a => { a.muted = false; });
        wurzel.classList.remove('wt-an');
        w.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 900, fill: 'forwards' });
        setTimeout(() => w.remove(), 900);
        ok();
      }
      w = el('wt', document.body);
      w.setAttribute('aria-hidden', 'true');
      window.addEventListener('keydown', taste, true);
      window.addEventListener('pointerdown', stopp, true);

      bild.then(geladen => {
        if (fertig) return;
        if (TEASER[name].bild && !geladen) name = 'augen'; // ohne Bild: der Teaser, der keines braucht
        try {
          musikAus();
          alle(200, musikAus);
          ton.start();
          ton.spiel('grollen', SCHLAG / 1000);
          const b = el('wt-buehne', w);
          TEASER[name].spiele(b, geladen);
          schluss(b, w);
          el('wt-vignette', w);
          korn(w);
          zeige(el('wt-weiter', w, 'Überspringen: Klick oder Taste'), 1500);
          nach(ENDE, () => stopp());
        } catch (fehler) {
          console.error('[teaser]', fehler);
          stopp();
        }
      });
    });
  }

  // ---------- Countdown ----------
  function countdown() {
    if (Date.now() >= START) return;
    const uhr = el('wt-uhr', document.body, '<small>Wintermere 1.0. Die Nacht kommt in</small><strong></strong>');
    const zahl = uhr.lastElementChild, zwei = n => String(n).padStart(2, '0');
    function tick() {
      const s = Math.ceil((START - Date.now()) / 1000);
      if (s <= 0) { clearInterval(takt); uhr.remove(); return; }
      const tage = Math.floor(s / 86400);
      zahl.textContent = (tage ? `${tage} ${tage === 1 ? 'Tag' : 'Tage'} ` : '') + [s % 86400 / 3600, s % 3600 / 60, s % 60].map(n => zwei(Math.floor(n))).join(':');
      uhr.classList.toggle('bald', !tage);
    }
    const takt = setInterval(tick, 250);
    tick();
  }

  if (Date.now() >= START && !(wunsch in TEASER)) return;
  wurzel.classList.add('wt-an');
  teaser()
    .catch(fehler => console.error('[teaser]', fehler))
    .then(() => { wurzel.classList.remove('wt-an'); countdown(); });
})();
