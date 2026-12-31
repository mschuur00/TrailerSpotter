// Pure calculations over the sightings from the feed; no DOM, so node can test them.
(function (root) {
  // The sheet hands out display values, so the date format follows its locale
  function dayNumber(date) {
    let m = String(date).match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/);
    let y, mo, d;
    if (m) [, y, mo, d] = m;
    else if ((m = String(date).match(/^(\d{1,2})[-/](\d{1,2})[-/](\d{4})$/))) [, d, mo, y] = m;
    else return null;
    return Date.UTC(y, mo - 1, d) / 864e5;
  }
  const hour = time => {
    const m = String(time).match(/^(\d{1,2}):/);
    return m ? Number(m[1]) : null;
  };
  const minute = s => {
    const m = String(s.time).match(/^(\d{1,2}):(\d{2})/);
    return (dayNumber(s.date) || 0) * 1440 + (m ? m[1] * 60 + Number(m[2]) : 0);
  };
  const chronological = sightings => [...sightings].sort((a, b) => minute(a) - minute(b));

  function km(a, b) {
    const rad = Math.PI / 180;
    const h = Math.sin((b.lat - a.lat) * rad / 2) ** 2 +
      Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin((b.lon - a.lon) * rad / 2) ** 2;
    return 12742 * Math.asin(Math.sqrt(h));
  }
  const located = list => list.filter(s => s.lat !== null && s.lon !== null);
  const travelled = list => located(list).reduce((sum, s, i, all) => i ? sum + km(all[i - 1], s) : 0, 0);
  const spread = list => located(list).reduce((max, a, i, all) =>
    all.slice(i + 1).reduce((m, b) => Math.max(m, km(a, b)), max), 0);

  // Most seen first, ties share a rank and show the latest seen on top
  function ranking(sightings, today) {
    const trailers = new Map();
    chronological(sightings).forEach((s, order) => {
      const t = trailers.get(s.n) || { n: s.n, sightings: [] };
      t.sightings.push(s);
      t.order = order;
      trailers.set(s.n, t);
    });
    const list = [...trailers.values()]
      .sort((a, b) => b.sightings.length - a.sightings.length || b.order - a.order);
    const now = dayNumber(today);
    list.forEach((t, i) => {
      t.count = t.sightings.length;
      t.rank = i && list[i - 1].count === t.count ? list[i - 1].rank : i + 1;
      t.first = t.sightings[0];
      t.last = t.sightings[t.count - 1];
      const first = dayNumber(t.first.date);
      t.isNew = first !== null && now - first < 7;
    });
    return list;
  }

  const tally = keys => keys.reduce((m, k) => m.set(k, (m.get(k) || 0) + 1), new Map());
  const days = sightings => sightings.map(s => dayNumber(s.date)).filter(d => d !== null);

  // Weeks start on Monday; day 0 was a Thursday, hence the shift of 3
  const weekStart = d => d - (d + 3) % 7;
  function perWeek(sightings, today, weeks) {
    const current = weekStart(dayNumber(today));
    const counted = tally(days(sightings).map(weekStart));
    return Array.from({ length: weeks }, (_, i) => {
      const start = current - 7 * (weeks - 1 - i);
      return { start, count: counted.get(start) || 0 };
    });
  }
  const WEEKDAYS = ['Maandag', 'Dinsdag', 'Woensdag', 'Donderdag', 'Vrijdag', 'Zaterdag', 'Zondag'];
  const dayPart = h => h < 6 ? 'nacht' : h < 12 ? 'ochtend' : h < 18 ? 'middag' : 'avond';
  // The most common value, only when it occurs more than once
  function favourite(values) {
    const [value, count] = [...tally(values)].sort((a, b) => b[1] - a[1])[0] || [];
    return count > 1 ? { value, count } : null;
  }

  function highlights(sightings) {
    const names = sightings.map(s => (s.where || '').trim()).filter(Boolean);
    const spot = favourite(names.map(n => n.toLowerCase()));
    if (spot) spot.value = names.find(n => n.toLowerCase() === spot.value);
    const moment = favourite(sightings
      .filter(s => dayNumber(s.date) !== null && hour(s.time) !== null)
      .map(s => WEEKDAYS[(dayNumber(s.date) + 3) % 7] + dayPart(hour(s.time))));
    const far = ranking(sightings, '').map(t => ({ n: t.n, km: spread(t.sightings) }))
      .sort((a, b) => b.km - a.km)[0];
    return { spot, moment, far: far && far.km >= 1 ? far : null };
  }

  // Today and the days before it, `length` days in total
  function within(sightings, today, length) {
    const now = dayNumber(today);
    return sightings.filter(s => {
      const d = dayNumber(s.date);
      return d !== null && now - d < length;
    });
  }

  // What was added since the previous visit. A reload within half an hour is the same visit.
  function sinceVisit(sightings, stored, now) {
    const key = s => `${s.n} ${s.date} ${s.time}`;
    const same = stored && now - stored.at < 18e5;
    const base = stored ? (same ? stored.base : { keys: stored.keys, at: stored.at }) : null;
    const known = base && new Set(base.keys);
    return {
      store: { at: now, keys: sightings.map(key), base },
      at: base && base.at,
      added: base ? chronological(sightings).filter(s => !known.has(key(s))).reverse() : []
    };
  }

  const api = { dayNumber, chronological, km, travelled, ranking, perWeek, highlights, within, sinceVisit };
  if (typeof module !== 'undefined') module.exports = api;
  else root.Stats = api;
})(this);
