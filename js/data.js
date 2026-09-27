/* WUNDERLAND TV seed catalog: channels only. All channels and numbers are fictional.
   There are no seed videos; every video on the site is uploaded by a user and stored in that browser. */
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

  window.WT_DATA = { channels: C, videos: [], channelPlaylists: [] };
})();
