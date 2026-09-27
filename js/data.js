/* WUNDERLAND TV seed catalog. All channels, people and numbers are fictional.
   Films are credited to their real authors in each description (licenses in js/sources.js). */
(function () {
  const C = [
    { id: 'wl-pictures', name: 'Wunderland Pictures', handle: '@wunderlandpictures', mono: 'WP', subs: 2410000, joined: '2019-03-14', location: 'Los Angeles, California', verified: true, banner: 0,
      desc: 'Feature-length cinema, restored and re-framed for the archive. We do not follow audiences. We build rooms they want to sit in.\n\nNew films every season. Subtitles on every release that has a script.',
      links: ['wunderland.pictures/archive', 'wunderland.pictures/press'] },
    { id: 'hexagon', name: 'Hexagon Animation Bureau', handle: '@hexagonbureau', mono: 'HX', subs: 884000, joined: '2019-11-02', location: 'Amsterdam, Netherlands', verified: true, banner: 1,
      desc: 'Six sides. One discipline. Short-form animation from an operating group that treats every frame as infrastructure.', links: ['hexagon.bureau/reel'] },
    { id: 'llama', name: 'Department of Llamas', handle: '@deptofllamas', mono: 'DL', subs: 312400, joined: '2020-06-21', location: 'Patagonia (remote office)', verified: false, banner: 2,
      desc: 'The only department in the group with no quarterly targets. We document llama affairs with precision execution and relentless nonsense.', links: ['llama.dept/memos'] },
    { id: 'pearl', name: 'Pearl Nature Division', handle: '@pearlnature', mono: 'PN', subs: 158000, joined: '2021-04-09', location: 'Oslo, Norway', verified: false, banner: 3,
      desc: 'Quiet footage. Slow systems. Nature, observed at the speed it actually moves.', links: [] },
    { id: 'monolith', name: 'Monolith Trailers', handle: '@monolithtrailers', mono: 'MT', subs: 1020000, joined: '2019-08-30', location: 'London, United Kingdom', verified: true, banner: 4,
      desc: 'Two minutes or less. Every trailer, catalogued. A standing record of what is coming next.', links: ['monolith.trailers/calendar'] },
    { id: 'ledger', name: 'The Quiet Ledger', handle: '@thequietledger', mono: 'QL', subs: 64300, joined: '2022-01-17', location: 'Washington, D.C.', verified: false, banner: 5,
      desc: 'Public-domain film, archival footage and engineering history. The record, kept carefully.', links: ['quietledger.archive'] },
    { id: 'signals', name: 'Systems & Signals', handle: '@systemsandsignals', mono: 'SS', subs: 497000, joined: '2020-02-11', location: 'Seoul, South Korea', verified: true, banner: 6,
      desc: 'Science fiction, production breakdowns and orbital footage. How the future gets built — in public.', links: ['signals.systems/briefings'] },
    { id: 'graphite', name: 'Graphite Motion Lab', handle: '@graphitemotion', mono: 'GM', subs: 229000, joined: '2023-05-05', location: 'Berlin, Germany', verified: false, banner: 7,
      desc: 'Vertical studies, loops and ten-second experiments. Motion in monochrome.', links: [] },
  ];

  const src = (id) => window.WT_SOURCES[id];
  const credit = (id) => {
    const s = src(id);
    return `\n\n— — —\nSource: ${s.credit}\nLicense: ${s.license}. Streamed from the original public host.`;
  };

  // ago = days since publish. views/likes are fictional.
  const V = [
    { id: 'sintel', src: 'sintel', ch: 'wl-pictures', cat: 'Cinema', tags: ['fantasy', 'dragon', 'open movie', 'subtitles'], views: 18420331, likes: 612000, ago: 12, captions: 'sintel',
      title: 'SINTEL — The full film. A blade with a dark past.',
      desc: 'A lone traveller. A lost companion. A search that costs more than it should.\n\nSintel is presented here in full, with official English subtitles (press C).\n\nChapters\n0:00 Opening — the mountain pass\n1:47 "This blade has a dark past"\n3:05 The shaman\'s hut\n5:12 Scales — remembering\n8:40 The city of dragons\n11:10 The cave\n13:30 Credits' },
    { id: 'tos', src: 'tos', ch: 'signals', cat: 'Sci-Fi', tags: ['sci-fi', 'robots', 'amsterdam', 'open movie', 'subtitles'], views: 9230114, likes: 301000, ago: 34, captions: 'tos',
      title: 'Tears of Steel — Amsterdam, the last stand.',
      desc: 'A group of warriors and scientists gather at the Oude Kerk to stage a crucial event from the past, in a desperate attempt to rescue the world from destructive robots.\n\nOfficial English subtitles available (press C).\n\n0:00 Cold open — the bridge\n1:22 "You\'re a jerk, Thom."\n3:40 The plan\n6:05 The machines arrive\n8:30 Memory reconstruction\n10:50 Resolution\n12:00 Credits' },
    { id: 'ed', src: 'ed', ch: 'wl-pictures', cat: 'Cinema', tags: ['surreal', 'machine', 'open movie', 'classic'], views: 5102338, likes: 144000, ago: 88,
      title: 'Elephants Dream — inside the machine.',
      desc: 'Two men. One infinite machine. The first open movie, kept in the permanent collection.\n\n0:00 The telephone switchboard\n2:10 Proog and Emo\n4:30 The machine room\n7:15 "It\'s all there"\n9:40 Collapse\n10:20 Credits' },
    { id: 'edarch', src: 'edarch', ch: 'ledger', cat: 'Archive', tags: ['archive', 'low bandwidth', 'classic'], views: 402118, likes: 11200, ago: 410,
      title: 'Elephants Dream (2006) — archival low-bandwidth master',
      desc: 'The same film, catalogued from an independent public mirror. Lower resolution, lower bandwidth, identical intent. Kept for the record.\n\n0:00 Start\n5:00 Midpoint\n10:00 Credits' },
    { id: 'cosmos', src: 'cosmos', ch: 'wl-pictures', cat: 'Cinema', tags: ['sheep', 'existential', 'open movie', 'laundromat'], views: 7788012, likes: 266000, ago: 5,
      title: 'Cosmos Laundromat — First Cycle. Where sheep become systems.',
      desc: 'On a desolate island, a suicidal sheep named Franck meets his fate in a quirky salesman who offers him the gift of a lifetime.\n\n0:00 The island\n1:55 Victor\n4:10 The first cycle\n7:30 Tiger\n10:20 Credits' },
    { id: 'bbb', src: 'bbb', ch: 'hexagon', cat: 'Animation', tags: ['comedy', 'rabbit', 'open movie', 'family'], views: 31044710, likes: 902000, ago: 190,
      title: 'Big Buck Bunny — the complete film, remastered.',
      desc: 'A giant rabbit with a heart bigger than himself. Three bullies. One meticulously engineered response.\n\n0:00 Morning in the meadow\n1:40 The butterfly\n3:15 The bullies\n5:20 Preparation\n7:30 Execution\n9:15 Credits' },
    { id: 'spring', src: 'spring', ch: 'hexagon', cat: 'Animation', tags: ['spirits', 'mountains', 'open movie'], views: 3302871, likes: 187000, ago: 21,
      title: 'Spring — a shepherd girl and the spirits of the peaks.',
      desc: 'A shepherd girl and her dog face ancient spirits in order to continue the cycle of life.\n\n0:00 The valley\n1:30 The storm\n3:20 The spirits\n5:40 Renewal\n7:05 Credits' },
    { id: 'glass', src: 'glass', ch: 'hexagon', cat: 'Animation', tags: ['art', 'critique', 'comedy', 'open movie'], views: 1210448, likes: 54300, ago: 64,
      title: 'Glass Half — two critics, one gallery.',
      desc: 'Two art critics. One gallery. Zero agreement. A study in perspective.\n\n0:00 The gallery\n1:10 The argument\n2:40 Credits' },
    { id: 'coffee', src: 'coffee', ch: 'graphite', cat: 'Animation', tags: ['coffee', 'grief', 'open movie', 'short film'], views: 2104773, likes: 99100, ago: 9,
      title: 'Coffee Run — fueled by caffeine.',
      desc: 'Fueled by caffeine, a young woman runs through the bittersweet memories of her past relationship.\n\n0:00 The first cup\n1:05 The run\n2:20 The last cup\n2:50 Credits' },
    { id: 'sprite', src: 'sprite', ch: 'hexagon', cat: 'Animation', tags: ['horror', 'comedy', 'forest', 'open movie'], views: 6630122, likes: 310500, ago: 42,
      title: 'Sprite Fright — do not disturb the forest.',
      desc: 'When a group of rowdy teenagers trek into an isolated forest, they discover peaceful mushroom creatures that turn out to be an unexpected force of nature.\n\n0:00 Road trip\n1:40 The forest\n3:30 The sprites\n6:10 The chase\n9:00 Credits' },
    { id: 'cam1', src: 'cam1', ch: 'llama', cat: 'Llamas', tags: ['llama', 'comedy', 'caminandes', 'open movie'], views: 4401987, likes: 150200, ago: 300,
      title: 'Memo 001: Llama Drama (Caminandes I)',
      desc: 'Koro meets a road. The road does not yield. Department of Llamas, filing its first incident report.\n\n0:00 The fence\n0:40 The road\n1:15 Credits' },
    { id: 'cam2', src: 'cam2', ch: 'llama', cat: 'Llamas', tags: ['llama', 'comedy', 'caminandes', 'open movie'], views: 3890221, likes: 131800, ago: 240,
      title: 'Memo 002: Gran Dillama (Caminandes II)',
      desc: 'An electric fence. A very determined llama. A strategic review of the other side.\n\n0:00 The fence\n1:00 The armadillo\n1:50 Credits' },
    { id: 'cam3', src: 'cam3', ch: 'llama', cat: 'Llamas', tags: ['llama', 'comedy', 'caminandes', 'penguin', 'open movie'], views: 5022140, likes: 201300, ago: 60,
      title: 'Memo 003: Llamigos (Caminandes III) — a penguin enters the org chart',
      desc: 'Winter. Berries. A penguin named Oti. The department\'s first cross-functional partnership.\n\n0:00 Winter\n0:45 The berries\n1:40 Llamigos\n2:15 Credits' },
    { id: 'agent', src: 'agent', ch: 'signals', cat: 'Behind the scenes', tags: ['making of', 'agent 327', 'production', 'animation'], views: 880410, likes: 40100, ago: 150,
      title: 'Agent 327 — a feature film in progress (full production briefing)',
      desc: 'A long-form production briefing: story, previs, animation and the operating model behind a feature in progress.\n\n0:00 Introduction\n4:30 Story and script\n12:00 Previsualisation\n20:00 Animation\n31:00 Lighting and rendering\n40:00 Q&A' },
    { id: 'tospring', src: 'tospring', ch: 'ledger', cat: 'Archive', tags: ['public domain', '1936', 'cartoon', 'archive'], views: 214007, likes: 9800, ago: 18,
      title: 'To Spring (1936) — public-domain cartoon, catalogued',
      desc: 'Gnomes mine the colours of spring from deep underground. Catalogued from the public domain.\n\n0:00 Winter\n2:15 The mine\n5:30 The colours rise\n8:40 End' },
    { id: 'wingit', src: 'wingit', ch: 'hexagon', cat: 'Animation', tags: ['cat', 'dog', 'rocket', 'comedy', 'open movie'], views: 2980334, likes: 170400, ago: 3,
      title: 'WING IT! — a cat, a dog and one questionable rocket.',
      desc: 'A cat and a dog build a rocket in a barn. Execution: relentless. Precision: debatable.\n\n0:00 The barn\n1:10 Assembly\n2:30 Launch\n3:40 Credits' },
    { id: 'charge', src: 'charge', ch: 'signals', cat: 'Sci-Fi', tags: ['sci-fi', 'action', 'dystopia', 'open movie'], views: 1403551, likes: 88200, ago: 27,
      title: 'Charge — the last energy source.',
      desc: 'In a dystopian future, an old man breaks into a battery factory to steal the last energy source. The system notices.\n\n0:00 The factory\n1:20 The heist\n2:50 Pursuit\n4:05 Credits' },
    { id: 'hero', src: 'hero', ch: 'hexagon', cat: 'Animation', tags: ['2d', 'grease pencil', 'action', 'open movie'], views: 1702233, likes: 76100, ago: 120,
      title: 'HERO — drawn in space.',
      desc: 'A hand-drawn short built with 2D strokes in 3D space. A duel on the ice.\n\n0:00 The ice\n1:30 The duel\n3:30 Credits' },
    { id: 'tacoma', src: 'tacoma', ch: 'ledger', cat: 'Archive', tags: ['engineering', 'bridge', '1940', 'public domain', 'resonance'], views: 3301009, likes: 102000, ago: 75,
      title: 'Tacoma Narrows, 1940 — when a structure meets resonance',
      desc: 'The bridge that taught a century of engineers about aeroelastic flutter. Public-domain footage, catalogued.\n\n0:00 The deck begins to twist\n1:05 Failure\n2:10 Aftermath' },
    { id: 'awe', src: 'awe', ch: 'signals', cat: 'Sci-Fi', tags: ['nasa', 'space station', 'timelapse', 'public domain'], views: 402551, likes: 20900, ago: 2,
      title: 'Orbital installation timelapse — instrument meets station',
      desc: 'A robotic arm installs an atmospheric instrument on the exterior of a space station. Infrastructure, at 17,500 mph. Public-domain footage.\n\n0:00 Extraction\n0:30 Installation' },
    { id: 'sinteltrailer', src: 'sinteltrailer', ch: 'monolith', cat: 'Trailers', tags: ['trailer', 'fantasy', 'dragon'], views: 12900341, likes: 208000, ago: 400,
      title: 'SINTEL — Official Trailer',
      desc: 'The trailer that started the search. Full film available on Wunderland Pictures.' },
    { id: 'sintel-b', src: 'sintel', start: 500, ch: 'monolith', cat: 'Trailers', tags: ['excerpt', 'fantasy', 'dragon', 'subtitles'], views: 2210336, likes: 61000, ago: 14, captions: 'sintel', thumb: 'sintel-b',
      title: 'SINTEL — "The city of dragons" extended excerpt',
      desc: 'Picks up at the city of dragons (starts at 8:20). The full film is on Wunderland Pictures.\n\n8:20 The city of dragons\n11:10 The cave' },
    { id: 'tos-b', src: 'tos', start: 360, ch: 'monolith', cat: 'Trailers', tags: ['excerpt', 'sci-fi', 'robots', 'subtitles'], views: 1850012, likes: 43000, ago: 36, captions: 'tos', thumb: 'tos-b',
      title: 'Tears of Steel — the machines arrive (excerpt)',
      desc: 'Starts at 6:00, where the machines arrive. Full film on Systems & Signals.\n\n6:00 The machines arrive\n8:30 Memory reconstruction' },
    { id: 'cosmos-b', src: 'cosmos', start: 400, ch: 'graphite', cat: 'Cinema', tags: ['excerpt', 'sheep', 'color study'], views: 330201, likes: 18000, ago: 7, thumb: 'cosmos-b',
      title: 'Frame study: Cosmos Laundromat in monochrome',
      desc: 'A frame-by-frame study of composition and value. Starts at 6:40. Watch it with the Graphite theme on.\n\n6:40 Study begins\n10:20 Credits' },
    { id: 'agent-b', src: 'agent', start: 1200, ch: 'signals', cat: 'Behind the scenes', tags: ['making of', 'animation', 'excerpt'], views: 190554, likes: 9200, ago: 149, thumb: 'agent-b',
      title: 'Animation dailies: how a shot gets approved',
      desc: 'A cut-down of the production briefing focused on animation review (starts at 20:00).\n\n20:00 Animation\n31:00 Lighting and rendering' },
    { id: 'ed-b', src: 'ed', start: 260, ch: 'wl-pictures', cat: 'Cinema', tags: ['excerpt', 'surreal', 'machine'], views: 640332, likes: 21000, ago: 90, thumb: 'ed-b',
      title: 'Elephants Dream — the machine room (excerpt)',
      desc: 'Starts at 4:20, inside the machine room.\n\n4:20 The machine room\n7:15 "It\'s all there"' },
    // Shorts
    { id: 'dweebs', src: 'dweebs', ch: 'hexagon', cat: 'Animation', short: true, tags: ['dog', 'shorts', 'comedy'], views: 8810021, likes: 540000, ago: 11,
      title: 'He will not go to sleep. #shorts', desc: 'The Daily Dweebs. One dog. Zero compliance.' },
    { id: 'flower', src: 'flower', ch: 'pearl', cat: 'Nature', short: true, tags: ['flower', 'nature', 'shorts', 'macro'], views: 1204488, likes: 77000, ago: 1,
      title: 'Five seconds of bloom. #shorts', desc: 'Nature, observed at the speed it actually moves.' },
    { id: 'friday', src: 'friday', ch: 'graphite', cat: 'Nature', short: true, tags: ['city', 'loop', 'shorts'], views: 402110, likes: 21000, ago: 4,
      title: 'Friday, in six seconds. #shorts', desc: 'A loop study.' },
    { id: 'jelly', src: 'jelly', ch: 'pearl', cat: 'Nature', short: true, tags: ['jellyfish', 'ocean', 'shorts', 'calm'], views: 3302900, likes: 190300, ago: 6,
      title: 'Drift protocol: jellyfish at rest. #shorts', desc: 'Ten seconds of the most efficient swimmer in the sea.' },
    { id: 'bbb10', src: 'bbb10', ch: 'hexagon', cat: 'Animation', short: true, tags: ['rabbit', 'shorts'], views: 990441, likes: 51000, ago: 8,
      title: 'The meadow at 7:02 AM. #shorts', desc: 'From Big Buck Bunny.' },
    { id: 'sintel10', src: 'sintel10', ch: 'monolith', cat: 'Trailers', short: true, tags: ['dragon', 'shorts', 'teaser'], views: 2044011, likes: 99000, ago: 2,
      title: 'Ten seconds of Sintel. #shorts', desc: 'Teaser cut. Full film on Wunderland Pictures.' },
    { id: 'w3sintel', src: 'w3sintel', ch: 'monolith', cat: 'Trailers', short: true, tags: ['trailer', 'shorts', 'dragon'], views: 710222, likes: 30200, ago: 19,
      title: 'The search begins. Trailer in vertical. #shorts', desc: 'Sintel trailer, reframed for vertical.' },
    { id: 'w3bunny', src: 'w3bunny', ch: 'graphite', cat: 'Animation', short: true, tags: ['trailer', 'shorts', 'rabbit'], views: 530119, likes: 24000, ago: 13,
      title: 'Big Buck Bunny, 33 seconds. #shorts', desc: 'Trailer cut, reframed.' },
    { id: 'movbbb', src: 'movbbb', ch: 'llama', cat: 'Llamas', short: true, tags: ['shorts', 'meeting', 'comedy'], views: 1100554, likes: 88000, ago: 0.3,
      title: 'POV: the meeting could have been an email. #shorts', desc: 'Department of Llamas, internal comms.' },
  ];

  V.forEach((v) => {
    const s = src(v.src);
    v.url = s.url; v.duration = s.dur; v.thumb = 'assets/thumbs/' + (v.thumb || v.src) + '.jpg';
    v.thumbV = 'assets/thumbs/' + (v.src) + '-v.jpg';
    v.desc += credit(v.src);
    v.dislikes = Math.round(v.likes * 0.018);
    v.visibility = 'public';
    v.seed = true;
  });

  const P = [
    { id: 'cp-caminandes', ch: 'llama', title: 'The Caminandes files (complete)', desc: 'All three memos, in order.', items: ['cam1', 'cam2', 'cam3'] },
    { id: 'cp-openmovies', ch: 'wl-pictures', title: 'The permanent collection', desc: 'Feature-length work, curated.', items: ['sintel', 'cosmos', 'ed', 'bbb', 'tos', 'sprite'] },
    { id: 'cp-shortform', ch: 'hexagon', title: 'Under five minutes', desc: 'Short films that respect your calendar.', items: ['glass', 'wingit', 'hero', 'coffee', 'cam3', 'charge'] },
    { id: 'cp-excerpts', ch: 'monolith', title: 'Excerpts & trailers', desc: 'Start in the middle. Decide later.', items: ['sinteltrailer', 'sintel-b', 'tos-b'] },
    { id: 'cp-archive', ch: 'ledger', title: 'The record', desc: 'Public-domain and archival material.', items: ['tacoma', 'tospring', 'edarch'] },
    { id: 'cp-signals', ch: 'signals', title: 'Briefings', desc: 'Science fiction and how it gets made.', items: ['tos', 'charge', 'awe', 'agent', 'agent-b'] },
    { id: 'cp-subtitled', ch: 'wl-pictures', title: 'Subtitled releases', desc: 'Press C for captions.', items: ['sintel', 'tos', 'sintel-b', 'tos-b'] },
  ];

  const NAMES = ['orbit.clerk', 'mara.v', 'ledgerkeeper', 'quietfox', 'hexfan_09', 'studio.nord', 'paper.moon', 'kaito.frames', 'lumen', 'the_archivist', 'graywave', 'field.notes', 'otto.r', 'pixelmonk', 'sable', 'wren.k', 'dustjacket', 'monochrome.max', 'eli.h', 'northlight', 'bento.box', 'saltwater', 'cinder', 'plain.type'];
  const LINES = [
    'The pacing in the first act is absurdly precise.', 'Watched this on the Graphite theme. It hits different in monochrome.',
    'Every frame feels like it was approved by a board of directors, in the best way.', 'The sound design at {t} is unreal.',
    'I come back to this every year.', 'Who else is here from the Studio dashboard?',
    '{t} is where it gets me every time.', 'This is what "precision execution" actually looks like.',
    'Imagine releasing something this good for free.', 'The colour grading — even in grayscale — is perfect.',
    'Can we talk about the lighting at {t}?', 'Quietly one of the best things on this platform.',
    'This channel never misses.', 'Saved to three playlists. Zero regrets.', 'I showed this to my entire team.',
    'That ending. No notes.', 'Subtitles on this are excellent, thank you.', 'The animation on the hands alone deserves an award.',
    'Criminally underrated.', 'Put this on the big screen immediately.', 'The composition is so architectural. Every line leads somewhere.',
    'I laughed out loud at {t}.', 'This is the kind of video that makes you want to make things.', 'Re-watching this before the new one drops.',
  ];
  const REPLIES = ['Completely agree.', 'Same here — every time.', 'Came here to say this.', 'This is the correct take.', 'Underrated comment.', 'Genuinely the best part.', 'Facts.', 'You are not alone.'];
  const PINNED = [
    'Thank you for watching. Captions and chapters are available — press C, or open the description.',
    'Pinned: timestamps are in the description. Tell us your favourite frame.',
    'This release is part of our permanent collection. The full catalogue is in Playlists.',
    'We read every comment. The next one is already in production.',
  ];

  window.WT_DATA = { channels: C, videos: V, channelPlaylists: P, commentNames: NAMES, commentLines: LINES, commentReplies: REPLIES, pinnedLines: PINNED };
})();
