/* The Great War — the silent loop behind the home page title (no subtitles). */
GW.film("ambient", {
  title: ["The Great War", "Büyük Savaş"], date: ["1914–1918", "1914–1918"], mood: "night",
  topics: [{ title: ["Loop", "Döngü"], shots: [
    { set: "trench", mood: "night", cam: "push", o: { flares: 2, flashes: true },
      cast: [{ id: "s1", k: "soldier", side: "uk", yr: 1916, x: 520, act: "look", binoc: true }, { id: "s2", k: "soldier", side: "uk", yr: 1916, x: 800, act: "crouch" }, { id: "s3", k: "soldier", side: "uk", yr: 1916, x: 1050, face: -1 }],
      beats: [{ pause: 12000 }] },
    { set: "sea", mood: "dawn", cam: "panR", o: { coast: "straits", forts: true, guns: true },
      cast: [{ id: "d1", k: "ship", ship: "dread", x: 640, y: 770, s: 1, move: [520, 760, 0, 1] }, { id: "d2", k: "ship", ship: "pre", x: 1250, y: 700, s: 0.5 }],
      cue: "+2 d1:fire +3.4 boom:1180:700:0.8:0.6:w +8 boom:900:720:0.7:0.6:w",
      beats: [{ pause: 12000 }] },
    { set: "skyline", mood: "night", cam: "rise", o: { city: "london", lights: 4, zeppelin: true, harbor: true },
      cast: [], beats: [{ pause: 12000 }] },
    { set: "desert", mood: "dusk", cam: "panL", o: { palms: true, column: true },
      cast: [{ id: "c1", k: "camel", x: 900, move: [1100, 700, 0, 1] }, { id: "a1", k: "arab", x: 1200, move: [1400, 1000, 0, 1] }],
      beats: [{ pause: 12000 }] },
    { set: "field", mood: "dusk", cam: { m: "panR", hand: 0.5 }, o: { bursts: 3, every: 3000 },
      cast: [{ id: "f1", k: "soldier", side: "fr", yr: 1916, x: 300, act: "charge", move: [200, 900, 0.1, 1], s: 0.9, y: 760, depth: 0.95 }, { id: "f2", k: "soldier", side: "fr", yr: 1916, x: 100, act: "charge", move: [60, 780, 0.15, 1], s: 0.9, y: 770, depth: 0.95 }],
      beats: [{ pause: 12000 }] },
    { set: "map", mood: "amber", cam: { m: "push", at: "istanbul" }, o: { view: "europe", title: ["1914–1918", "1914–1918"], sub: ["The Great War", "Büyük Savaş"], fronts: [{ key: "wf1914", side: "c", at: [0.1, 0.5] }, { key: "ef1915", side: "c", at: [0.2, 0.6] }], places: ["istanbul", "sarajevo"] },
      beats: [{ pause: 12000 }] }
  ] }]
});
