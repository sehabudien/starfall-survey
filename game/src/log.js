// log.js — the survey log and the discovery banner.
// The log is the mission's memory: every chart, every find, every warning,
// newest first. The banner is the moment a discovery lands — big text, a
// colour, and a few seconds on screen before it slides away.

export const MAX_LOG_ENTRIES = 6;

/** A fresh log: the mission briefing, already on the page. */
export function createLog() {
  return [
    { title: 'MISSION START — Chart the Vireo Reach', body: 'Six systems. One ship. 360 seconds on the clock.' },
    { title: 'Helios Gate', body: 'Dock here to refuel. Thrust burns fuel — spend it wisely.' },
  ];
}

/** Add an entry to the front of the log, keeping it short. */
export function addLogEntry(log, title, body) {
  log.unshift({ title, body });
  if (log.length > MAX_LOG_ENTRIES) log.length = MAX_LOG_ENTRIES;
}

/** A fresh banner (nothing showing). */
export function createBanner() {
  return null;
}

/** Show a banner for a few seconds. */
export function showBanner(title, body, color) {
  return { title, body, color: color || '#ffd27a', t: 0, dur: 3.2 };
}

/** Advance a banner; it clears itself when its time is up. */
export function stepBanner(banner, dt) {
  if (!banner) return null;
  banner.t += dt;
  return banner.t >= banner.dur ? null : banner;
}
