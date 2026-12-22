/* Merch page (Dec 22): the list of items and the page itself. Used by app.js (/merch), by the beta copy of the page
   (tools/site/build_beta_merch.py) and checked against the admin card by tools/merch/merch_test.js.
   Nothing here holds a price or a shop link: those come from the 'merch' row in game_flags, which Shaun edits in
   Admin > Switches & news > Merch. val = { items: { <id>: { u: 'https://…etsy…/listing/123', p: '$00.00', h: 1 } } }
   No good Etsy listing link = "Coming soon" and the card is not a link. No picture = "Picture coming". */
(function () {
  const it = (id, name, sub, img, front) => ({ id, name, sub, img, front });
  const SECTIONS = [
    { id: 'shirts', t: 'Shirts', one: 'shirt', note: 'Pick your size on Etsy', cls: 'g5', items: [
      it('shirt_science', 'Science of Sideways', 'The mad scientist at work', 'sh-science', 1), it('shirt_reaper', 'The Grip Reaper', 'He comes for your tires', 'sh-reaper', 1),
      it('shirt_egg', 'Sunny Sideways Up', 'Breakfast on the drift pad', 'sh-egg', 1), it('shirt_rex', 'Short Arms, Big Angle', 'T-rex versus the trigger', 'sh-rex', 1),
      it('shirt_foot', 'Seen Sideways', 'Blurry photo, perfect line', 'sh-foot', 1), it('shirt_arcade', 'Insert Battery', 'To continue', 'sh-arcade', 1),
      it('shirt_pack', 'Just One More Pack', 'You said that an hour ago', 'sh-pack', 1), it('shirt_dragon', 'Flask Dragon', 'Smoke straight from the lab', 'sh-dragon', 1),
      it('shirt_jar', 'Mountain Pass', 'A whole touge under glass', 'sh-jar', 1), it('shirt_exploded', 'Exploded Chassis', 'Every part, mid-air', 'sh-exploded', 1)] },
    { id: 'hoodies', t: 'Hoodies', one: 'hoodie', note: 'The shirt art, on something warmer', cls: 'g4', items: [
      it('hoodie_science', 'Science of Sideways', 'The mad scientist, warmer', 'ho-science', 1), it('hoodie_reaper', 'The Grip Reaper', 'He comes for your tires', 'ho-reaper', 1),
      it('hoodie_foot', 'Seen Sideways', 'Blurry photo, perfect line', 'ho-foot', 1), it('hoodie_arcade', 'Insert Battery', 'To continue', 'ho-arcade', 1)] },
    { id: 'hats', t: 'Hats', one: 'hat', note: 'For the pits and the driver stand', cls: 'g3', items: [
      it('hat_plate', 'Main Logo Trucker', 'Black, embroidered plate logo', 'hat-plate'), it('hat_pit', '70s Pit Jacket Trucker', 'Brown and khaki', 'hat-pit'), it('hat_touge', 'Touge Brush Trucker', 'Black, brush lettering', 'hat-touge')] },
    { id: 'mats', t: 'Desk mats', one: 'desk mat', note: 'Big enough for the keyboard, the mouse and your radio', cls: 'g3', items: [
      it('mat_pass', 'Mountain Pass', 'Full moon, long downhill', 'mat-pass'), it('mat_pit', 'The Pit Mat', 'A desk mat that thinks it is a pit table', 'mat-pit'),
      it('mat_bomb', 'Sticker Bomb', 'Stickers from edge to edge', 'mat-bomb')] },
    { id: 'stickers', t: 'Sticker sheets', one: 'sticker sheet', note: 'Eight stickers on every sheet', cls: 'g4', items: [
      it('st_critters', 'Lab Critters', 'Lab Rat, Pit Crew, My Turn and five more', 'st-critters'), it('st_broke', 'It Broke Again', 'Spicy Pillow, Sorry Cone and six more', 'st-broke'),
      it('st_smoke', 'Smoke Show', 'Donuts All Day, Stay Loose and six more', 'st-smoke'), it('st_signs', 'Warning Labels', 'No Straight Lines, Caution and six more', 'st-signs')] }
  ];
  // only a real Etsy listing opens. Same rule in admin/index.html (merchUrl)
  const LISTING = /^https:\/\/(?:(?:www\.)?etsy\.com\/(?:[a-z]{2}(?:-[a-z]{2})?\/)?listing\/\d{6,14}|[a-z0-9-]{2,40}\.etsy\.com\/listing\/\d{6,14}|etsy\.me\/[a-z0-9]{3,20})(?:[\/?#][^\s"'<>\\]*)?$/i;
  const url = u => { u = String(u == null ? '' : u).trim(); return u.length < 400 && LISTING.test(u) ? u : ''; };
  const price = p => { p = String(p == null ? '' : p).trim(); return /^\$\d{1,3}(\.\d\d)?$/.test(p) ? p : ''; };
  const esc = v => String(v).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const UP = '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M8 5h11v11M19 5 5 19"/></svg>';
  const DESC = 'RC Drift Lab shirts, hoodies, hats, desk mats and stickers, made to order through our Etsy shop.';

  function card(x, s, set, img) {
    const u = url(set.u), p = u ? price(set.p) : '', alt = x.name + ' ' + s.one;
    const pic = x.img ? `<img src="${img}${x.img}.webp" alt="${esc(alt + (x.front ? ', back' : ''))}" loading="lazy">` : '<div class="ph"><b>Picture coming</b></div>';
    const body = `<div class="mp">${pic}${x.front ? `<span class="ins"><img src="${img}${x.img}-front.webp" alt="${esc(alt)}, front logo" loading="lazy"></span>` : ''}</div>
<div class="mt"><h3>${esc(x.name)}</h3><p>${esc(x.sub)}</p>${p ? `<div class="px">${p}</div>` : ''}${u ? `<span class="btn">See it on Etsy ${UP}</span>` : '<span class="soon">Coming soon</span>'}</div>`;
    return u ? `<a class="card mi" data-item="${x.id}" href="${esc(u)}" target="_blank" rel="noopener">${body}</a>` : `<div class="card mi off" data-item="${x.id}">${body}</div>`;
  }
  // val = the flag row's val (or null), img = folder of the pictures
  function html(val, img) {
    const all = (val && typeof val === 'object' && val.items && typeof val.items === 'object') ? val.items : {}, of = id => (all[id] && typeof all[id] === 'object') ? all[id] : {};
    const secs = SECTIONS.map(s => Object.assign({}, s, { items: s.items.filter(x => !of(x.id).h) })).filter(s => s.items.length);
    const has = id => secs.some(s => s.id === id);
    const btns = [has('shirts') && '<a class="go" href="#shirts" data-scroll>See the shirts</a>', has('stickers') && '<a class="btn" href="#stickers" data-scroll>Browse stickers</a>'].filter(Boolean).join('');
    return `<div class="merch"><section class="mhero"><div class="wrap"><div><p class="kick">The science of sideways</p><h1>Lab <em>merch</em></h1><p class="l">Shirts, hoodies, hats, desk mats and stickers from the lab. Every shirt has big art on the back and a matching logo on the front.</p>${btns ? `<div class="btnrow">${btns}</div>` : ''}</div><div class="art"><img src="${img}hero.webp" alt="Mad scientist holding a glowing flask with an RC drift car sliding out of the smoke" width="900" height="961"></div></div></section>
<nav class="cat" aria-label="Merch sections"><div class="wrap chips">${secs.map(s => `<a class="chip" href="#${s.id}" data-scroll>${s.t}<small>${s.items.length}</small></a>`).join('')}</div></nav>
${secs.map((s, i) => `<section class="band ms ms-${s.id}${i % 2 ? ' alt' : ''}" id="${s.id}"><div class="wrap"><div class="sechead"><h2>${s.t}</h2><span class="sn">${s.note}</span></div><div class="mg ${s.cls}">${s.items.map(x => card(x, s, of(x.id), img)).join('')}</div></div></section>`).join('\n')}
<section class="band"><div class="wrap how"><div><h3>1. Pick something</h3><p>Every item opens its own page in our Etsy shop, Stranger Kreations.</p></div><div><h3>2. Choose a size and pay on Etsy</h3><p>Checkout, order updates and messages all happen there.</p></div><div><h3>3. It gets made for you</h3><p>Each piece is made when you order it, then shipped to your door.</p></div></div></section></div>`;
  }
  window.MERCH = { SECTIONS, html, url, price, DESC };
})();
