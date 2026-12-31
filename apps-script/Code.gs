// Trailer Spotter. Script Properties (Project Settings): KEY = write key for the Shortcut,
// READ_KEY = code in the share link. Never put either in this file.
const prop = name => PropertiesService.getScriptProperties().getProperty(name);

function parse(said) {
  let road = '';
  // Take the road out first, or "A 15 123" glues into trailer 15123
  const s = String(said || '')
    .replace(/\b([AN])[\s-]?(\d{1,3})\b/i, (m, letter, n) => { road = letter.toUpperCase() + n; return ' '; })
    .replace(/(\d)\s+(?=\d)/g, '$1');
  const num = s.match(/\b\d{1,6}\b/);
  if (!num) return null;
  const rest = s.replace(num[0], ' ')
    .replace(/\b(trailer|number|spotted|seen|saw|i|on|the|at)\b/gi, ' ')
    .replace(/[.,!?]/g, ' ').replace(/\s+/g, ' ').trim();
  return { n: Number(num[0]), where: [road, rest].filter(Boolean).join(' ') };
}
// Road or town at the coordinates, used when you don't say a place.
function roadAt(lat, lon) {
  try {
    const found = Maps.newGeocoder().reverseGeocode(lat, lon).results;
    for (const type of ['route', 'locality']) {
      for (const r of found) {
        const c = r.address_components.find(x => x.types.indexOf(type) >= 0);
        if (c && c.short_name !== 'Unnamed Road') return c.short_name;
      }
    }
  } catch (err) {}
  return '';
}

function doPost(e) {
  const reply = t => ContentService.createTextOutput(t);
  const key = prop('KEY');
  if (!key || e.parameter.key !== key) return reply('Wrong key.');
  const said = e.parameter.text || '';
  const p = parse(said);
  if (!p) return reply('I heard no trailer number, so nothing was saved.');
  const lat = parseFloat(String(e.parameter.lat || '').replace(',', '.'));
  const lon = parseFloat(String(e.parameter.lon || '').replace(',', '.'));
  let coords = '', map = '', where = p.where;
  if (isFinite(lat) && isFinite(lon)) {
    coords = lat.toFixed(5) + ', ' + lon.toFixed(5);
    map = '=HYPERLINK("https://maps.google.com/?q=' + lat + ',' + lon + '","Open map")';
    if (!where) where = roadAt(lat, lon);
  }
  const lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    const sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName('Sightings');
    const col = sheet.getRange('A:A').getValues();
    let last = col.length;
    while (last > 1 && col[last - 1][0] === '') last--;
    const now = new Date(), tz = 'Europe/Amsterdam';
    sheet.getRange(last + 1, 1, 1, 7).setValues([[p.n,
      Utilities.formatDate(now, tz, 'yyyy-MM-dd'),
      Utilities.formatDate(now, tz, 'HH:mm'),
      "'" + where, "'" + said, "'" + coords, map]]);
    const times = col.filter(r => r[0] !== '' && Number(r[0]) === p.n).length + 1;
    return reply('Saved trailer ' + p.n + '. Seen ' + times + (times === 1 ? ' time.' : ' times.'));
  } finally {
    lock.releaseLock();
  }
}

// Read side for the web page. The spoken text (column E) is deliberately not sent.
function doGet(e) {
  const reply = o => ContentService.createTextOutput(JSON.stringify(o))
    .setMimeType(ContentService.MimeType.JSON);
  const key = prop('READ_KEY');
  if (!key || e.parameter.read !== key) return reply({ error: 'auth' });
  const rows = SpreadsheetApp.getActiveSpreadsheet().getSheetByName('Sightings')
    .getDataRange().getDisplayValues().slice(1);
  return reply({ sightings: rows.filter(r => r[0] !== '').map(r => {
    const c = String(r[5] || '').split(',').map(parseFloat);
    const gps = c.length === 2 && c.every(isFinite);
    return { n: Number(r[0]), date: r[1], time: r[2], where: r[3],
      lat: gps ? c[0] : null, lon: gps ? c[1] : null };
  }) });
}
