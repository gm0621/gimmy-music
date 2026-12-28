// Only public song titles and artist credits go to MusicBrainz. Artwork is fetched
// from the Cover Art Archive by release ID. This file has no access to Drive URLs.
const albumFinder71 = (() => {
  const uuid = /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i;
  const fold = text => String(text || '').normalize('NFKD').toLowerCase()
    .replace(/[^\p{L}\p{N}]/gu, '');
  const live = /演唱會|演唱会|現場|现场|\blive\b|\bconcert\b/i;
  const alternate = /伴奏|翻唱|混音|串燒|串烧|純音樂|纯音乐|\b(?:cover|karaoke|instrumental|remix|medley|tribute|demo|acoustic)\b/i;
  const quote = text => '"' + text.replace(/["\\]/g, '\\$&') + '"';
  const pause = ms => new Promise(resolve => setTimeout(resolve, ms));
  let next = 0;

  function credited(artist, credits) {
    if (!credits?.length) return false;
    const names = credits.map(c => [c.name, c.artist?.name, ...(c.artist?.aliases || []).map(a => a.name)]
      .filter(Boolean).map(fold));
    if (names.length === 1 && names[0].includes(fold(artist))) return true;
    const expected = artist.split(/、|，|,|\s+&\s+|\s+(?:feat\.?|ft\.?|with)\s+/i).map(fold).filter(Boolean);
    if (expected.length !== names.length) return false;
    return expected.every(name => {
      const i = names.findIndex(list => list.includes(name));
      if (i < 0) return false;
      names.splice(i, 1);
      return true;
    });
  }

  function candidates(records, title, artist, seconds) {
    const options = [], identities = new Set();
    const wantsLive = live.test(title);
    for (const r of records) {
      if (r.video || fold(r.title) !== fold(title) || !credited(artist, r['artist-credit'])) continue;
      const delta = seconds && r.length ? Math.abs(r.length / 1000 - seconds) : 0;
      if (delta > Math.max(15, seconds * .10)) continue;
      for (const release of r.releases || []) {
        const group = release['release-group'] || {};
        const kind = group['primary-type'];
        if (release.status !== 'Official' || !['Album', 'Single', 'EP'].includes(kind)) continue;
        const tags = [r.disambiguation, release.title, group.title, ...(group['secondary-types'] || [])].join(' ');
        if (live.test(tags) !== wantsLive || alternate.test(tags) || /\bcompilation\b|精選輯|精选集/i.test(tags)) continue;
        if (!uuid.test(group.id) && !uuid.test(release.id)) continue;
        // Multiple unrelated artists with the same names are ambiguous.
        const ids = r['artist-credit'].map(c => c.artist?.id).filter(Boolean);
        if (ids.length) identities.add(ids.sort().join('/'));
        const year = Number((release.date || '').slice(0, 4)) || 9999;
        options.push({group:group.id, id:release.id, delta, year, album:kind === 'Album'});
      }
    }
    if (identities.size > 1) return [];
    options.sort((a,b) => a.delta-b.delta || a.year-b.year || Number(b.album)-Number(a.album));
    const paths = new Set();
    for (const opt of options) {
      if (uuid.test(opt.group)) paths.add('release-group/' + opt.group);
    }
    for (const opt of options) {
      if (uuid.test(opt.id)) paths.add('release/' + opt.id);
    }
    return [...paths].slice(0, 3);
  }

  async function request(url, picture) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 10000);
    try {
      const res = await fetch(url, {signal:controller.signal, credentials:'omit', referrerPolicy:'no-referrer'});
      if (picture && res.status === 404) return null;
      if (!res.ok) throw new Error('Artwork service ' + res.status);
      if (!picture) return await res.json();
      const type = res.headers.get('Content-Type') || '';
      const max = 2 * 1024 * 1024;
      if (!/^image\/(jpeg|png|webp)\b/i.test(type) || Number(res.headers.get('Content-Length')) > max) return null;
      const blob = await res.blob();
      return blob.size && blob.size <= max ? blob : null;
    } finally { clearTimeout(timer); }
  }

  async function lookup(title, artist, seconds = 0) {
    if (!fold(title) || !fold(artist) || title.length > 150 || artist.length > 150) return null;
    const first = artist.split(/、|，|,|\s+(?:feat\.?|ft\.?|with)\s+/i)[0].trim();
    const query = 'recording:' + quote(title) + ' AND artist:' + quote(first);
    if (next > Date.now()) await pause(next - Date.now());
    next = Date.now() + 1600;
    const result = await request('https://musicbrainz.org/ws/2/recording?fmt=json&limit=12&query=' + encodeURIComponent(query));
    if (!Array.isArray(result?.recordings)) throw new Error('No recording list');
    for (const path of candidates(result.recordings, title, artist, seconds)) {
      const picture = await request('https://coverartarchive.org/' + path + '/front-500', true);
      if (picture) return picture;
    }
    return null;
  }
  return {lookup};
})();
