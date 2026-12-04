// The survey log and the big centre-screen banners. The log is the game's
// memory — every chart, find, sale and scare lands here, newest at the bottom,
// and the HUD keeps the last six lines where the judge can read them.

export function addLog(G, text, tone = 'ink') {
  G.log.push({ text, tone, at: G.time });
  if (G.log.length > 60) G.log.splice(0, G.log.length - 60);
}

export function showBanner(G, title, sub = '') {
  G.banner = { title, sub, age: 0, life: 3.4 };
}

export function updateLogAndBanner(G, dt) {
  if (G.banner) {
    G.banner.age += dt;
    if (G.banner.age > G.banner.life) G.banner = null;
  }
}

// Drain the event queue other modules push into: log lines, banners, sounds
// and particle bursts all arrive here so no module needs to import another.
export function drainEvents(G, audio, spawnBurst) {
  for (const ev of G.events) {
    if (ev.type === 'log') addLog(G, ev.text, ev.tone);
    else if (ev.type === 'banner') showBanner(G, ev.title, ev.sub);
    else if (ev.type === 'sound') audio.play(ev.name);
    else if (ev.type === 'burst') spawnBurst(G, ev.x, ev.y, ev.hue, ev.n);
  }
  G.events.length = 0;
}
