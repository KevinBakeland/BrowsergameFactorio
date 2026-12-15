'use strict';

const WorldArt = (() => {
  const tiles = new Map();
  const largeBoulders = new Map();
  const shores = new WeakMap();
  const terrainCaches = new WeakMap();
  const chunkSize = 8;
  const chunkTile = 32;
  const detailedChunkLimit = 64;
  const overviewColors = ['#405834', '#245462', '#57605a', '#81867b', '#8d6549', '#999278', '#315839', '#3d3228', '#777a70', '#706552'];
  const boulderColors = [
    ['#b2ad96', '#838170', '#454c41', '#ded6ba'],
    ['#a1aeb0', '#6b7b79', '#3b4848', '#d2d7cb'],
    ['#b6a48d', '#876e58', '#594638', '#d4c2a2'],
  ];
  const neighbors = [[1, 0], [0, 1], [-1, 0], [0, -1], [1, 1], [-1, 1], [-1, -1], [1, -1]];
  const textureSize = 64;
  const oreColors = {
    2: ['#6b7576', '#465052', '#262f31', '#a6aeb0'],
    3: ['#a4aaa2', '#747d7d', '#474c4e', '#d2d5ca'],
    4: ['#ba8359', '#87604b', '#553b33', '#dca46c'],
    5: ['#c5bca4', '#928b75', '#665f52', '#eee2bf'],
  };
  const finishes = {
    steel: ['#839399', '#50636b', '#303f47'],
    iron: ['#788185', '#4b575c', '#262e33'],
    copper: ['#c89567', '#936446', '#4c362d'],
    teal: ['#87aca6', '#496e72', '#263e47'],
    brick: ['#a58770', '#725648', '#48342e'],
    wood: ['#b18d62', '#765a3c', '#4e382a'],
  };

  function noise(n) {
    let v = Math.imul(n ^ (n >>> 15), 2246822519);
    v = Math.imul(v ^ (v >>> 13), 3266489917);
    return ((v ^ (v >>> 16)) >>> 0) / 4294967296;
  }

  function path(ctx, points) {
    ctx.beginPath();
    for (const [i, [x, y]] of points.entries()) {
      if (i) ctx.lineTo(x, y);
      else ctx.moveTo(x, y);
    }
    ctx.closePath();
  }

  function grass(ctx, variant) {
    const base = 62 + Math.round(noise(variant * 87 + 4) * 4);
    ctx.fillStyle = 'rgb(' + base + ',' + (base + 24) + ',' + (base - 13) + ')';
    ctx.fillRect(0, 0, 64, 64);
    for (let i = 0; i < 145; i++) {
      const key = variant * 7907 + i * 19;
      const shade = noise(key + 3);
      ctx.fillStyle = shade > .55 ? '#a7b17d1c' : '#1f39252b';
      const n = shade > .91 ? 3 : 1 + shade * 1.7;
      ctx.fillRect(noise(key) * 64, noise(key + 1) * 64, n, 1 + noise(key + 2) * 2.8);
    }
    for (let i = 0; i < 8; i++) {
      const x = 4 + noise(variant * 17 + i * 39 + 5) * 56;
      const y = 5 + noise(variant * 65 + i * 23 + 9) * 55;
      path(ctx, [[x - 3, y], [x, y + 1], [x - 1, y - 4], [x + 1, y], [x + 3, y - 5], [x + 2, y + 2], [x - 2, y + 2]]);
      ctx.fillStyle = i % 2 ? '#82925850' : '#334b325e';
      ctx.fill();
    }
  }

  function tallGrass(ctx, variant) {
    const colors = ['#677845', '#829458', '#a4a76b'];
    for (let tuft = 0; tuft < 2; tuft++) {
      const key = variant * 271 + tuft * 83;
      const x = 14 + tuft * 24 + noise(key) * 11;
      const y = 33 + noise(key + 1) * 18;
      ctx.fillStyle = '#283b2a62';
      ctx.beginPath();
      ctx.ellipse(x + 2, y + 1, 9, 3.2, 0, 0, Math.PI * 2);
      ctx.fill();
      for (let blade = 0; blade < 5; blade++) {
        const sample = key + blade * 19;
        const base = x + (blade - 2) * 2.4;
        const reach = 10 + noise(sample + 9) * 12;
        const bend = (noise(sample + 11) - .5) * 13 + (blade - 2) * 2;
        ctx.beginPath();
        ctx.moveTo(base - 1.4, y);
        ctx.quadraticCurveTo(base + bend * .2, y - reach * .64, base + bend, y - reach);
        ctx.quadraticCurveTo(base + bend * .54, y - reach * .58, base + 1.4, y);
        ctx.closePath();
        ctx.fillStyle = colors[(variant + blade) % colors.length];
        ctx.fill();
      }
    }
  }

  function shrub(ctx, variant) {
    const key = variant * 601;
    const x = 21 + noise(key) * 20, y = 30 + noise(key + 1) * 15;
    const colors = ['#344b2e', '#506a37', '#657e42', '#8a9958'];
    ctx.fillStyle = '#26332670';
    ctx.beginPath();
    ctx.ellipse(x + 2, y + 6, 18, 8, .15, 0, Math.PI * 2);
    ctx.fill();
    for (let i = 0; i < 13; i++) {
      const seed = key + i * 19;
      const angle = noise(seed + 2) * Math.PI * 2;
      const spread = 4 + noise(seed + 3) * 9;
      const dx = Math.cos(angle) * spread, dy = Math.sin(angle) * spread * .68;
      const radius = 4 + noise(seed + 4) * 4;
      ctx.fillStyle = colors[(i + variant) % colors.length];
      ctx.beginPath();
      ctx.ellipse(x + dx, y + dy, radius, radius * .62, angle * .35, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function rock(ctx, x, y, radius, seed, colors) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate((noise(seed + 11) - .5) * .85);
    ctx.scale(radius, radius);
    const shape = [[-1.10, .22], [-.72, -.55], [0, -.92], [.78, -.55], [1.08, .11], [.60, .70], [-.37, .82]];
    ctx.fillStyle = '#20241d68';
    ctx.beginPath(); ctx.ellipse(.14, .43, 1.15, .55, 0, 0, 2 * Math.PI); ctx.fill();
    path(ctx, shape);
    ctx.fillStyle = colors[1];
    ctx.fill();
    ctx.lineWidth = .075;
    ctx.strokeStyle = '#232824';
    ctx.stroke();
    path(ctx, [shape[0], shape[1], shape[2], shape[3], [.24, -.24], [-.39, -.13]]);
    ctx.fillStyle = colors[0]; ctx.fill();
    path(ctx, [[.24, -.24], shape[3], shape[4], shape[5], shape[6], [-.39, -.13]]);
    ctx.fillStyle = colors[2]; ctx.fill();
    path(ctx, [[-.55, -.57], [-.19, -.66], [-.02, -.48], [-.28, -.34], [-.62, -.39]]);
    ctx.fillStyle = colors[3]; ctx.globalAlpha = .63; ctx.fill();
    ctx.restore();
  }

  function boulder(ctx, variant) {
    const colors = boulderColors[variant % boulderColors.length];
    if (variant % 4 === 3) {
      rock(ctx, 22, 38, 13, variant + 300, colors);
      rock(ctx, 41, 28, 17, variant + 410, colors);
    } else {
      rock(ctx, 32, 29, 19 + variant % 4, variant + 260, colors);
      rock(ctx, 17 + variant % 3 * 13, 51, 4, variant + 350, colors);
    }
  }

  function largeBoulder(variant) {
    if (largeBoulders.has(variant)) return largeBoulders.get(variant);
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = textureSize * 2;
    const ctx = canvas.getContext('2d');
    const colors = boulderColors[variant % boulderColors.length];
    // De vier tegels delen één silhouet met een hoge kern en afgebroken flanken.
    rock(ctx, 32, 71, 23 + variant % 4, variant + 650, colors);
    rock(ctx, 92, 80, 26, variant + 810, colors);
    rock(ctx, 65, 60, 42 + variant % 5, variant + 990, colors);
    rock(ctx, 31, 102, 9, variant + 1200, colors);
    rock(ctx, 106, 105, 7, variant + 1300, colors);
    largeBoulders.set(variant, canvas);
    return canvas;
  }

  function cliff(ctx, variant, mask) {
    // De hoge kant sluit aan op het gras. Alleen de randen tonen de afgrond.
    const edges = [
      { bit: 1, start: 8, end: 2, startCorner: 128, endCorner: 16, depth: 19, point: (t, d) => [64 - d, t] },
      { bit: 2, start: 1, end: 4, startCorner: 16, endCorner: 32, depth: 26, point: (t, d) => [64 - t, 64 - d] },
      { bit: 4, start: 2, end: 8, startCorner: 32, endCorner: 64, depth: 21, point: (t, d) => [d, 64 - t] },
      { bit: 8, start: 4, end: 1, startCorner: 64, endCorner: 128, depth: 15, point: (t, d) => [t, d] },
    ];
    const darkStone = ['#493e33', '#584a38', '#615244', '#3d382f'];
    const lightStone = ['#80715a', '#8d7a60', '#99876e', '#796c56'];
    const rim = ['#b2a288', '#c4b498', '#92846b', '#a69a80'];
    for (const edge of edges) {
      if (mask & edge.bit) continue;
      const key = variant * 1511 + edge.bit * 977;
      const samples = [];
      const start = mask & edge.start ? 0 : 4;
      const end = mask & edge.end ? 64 : 60;
      for (let i = 0; i <= 8; i++) {
        const sample = key + i * 31;
        const endpoint = i === 0 || i === 8;
        const t = start + (end - start) * i / 8 + (endpoint ? 0 : (noise(sample) - .5) * 5);
        // Waar de afgrond om een buur buigt, loopt dit vlak aan het uiteinde uit.
        const corner = i <= 1 ? edge.startCorner : i >= 7 ? edge.endCorner : 0;
        const taper = corner && mask & corner ? (endpoint ? .04 : .62) : 1;
        const foot = (endpoint ? 5 : 2 + noise(sample + 1) * 8) * taper;
        const crest = (edge.depth + (endpoint ? 0 : (noise(sample + 2) - .5) * 13)) * taper;
        samples.push({ t, foot, crest, taper });
      }

      const at = (sample, depth) => edge.point(sample.t, depth);
      const band = (outer, inner, fill) => {
        path(ctx, [...samples.map(s => at(s, outer(s))), ...samples.map(s => at(s, inner(s))).reverse()]);
        ctx.fillStyle = fill;
        ctx.fill();
      };
      band(s => Math.max(0, s.foot - 6 * s.taper), s => s.foot + 4 * s.taper, '#211d186c');
      band(s => s.crest - 1, s => s.crest + 9 * s.taper, '#6d563750');
      band(s => s.foot, s => s.crest, '#3f352b');

      for (let i = 0; i < samples.length - 1; i++) {
        const a = samples[i], b = samples[i + 1], sample = key + i * 47;
        const turn = noise(sample + 3);
        const t = a.t + (b.t - a.t) * (.28 + turn * .35);
        const fold = edge.point(t, (a.crest + b.crest) * .28);
        const aTop = at(a, a.crest), bTop = at(b, b.crest);
        const aFoot = at(a, a.foot), bFoot = at(b, b.foot);
        const face = Math.floor(noise(sample + 5) * darkStone.length);
        path(ctx, [aTop, bTop, bFoot, fold, aFoot]);
        ctx.fillStyle = darkStone[face];
        ctx.fill();
        path(ctx, [aTop, bTop, fold, at(a, a.foot + (a.crest - a.foot) * .25)]);
        ctx.fillStyle = lightStone[face];
        ctx.fill();
        ctx.beginPath();
        ctx.moveTo(...bTop);
        ctx.lineTo(...fold);
        ctx.lineTo(...bFoot);
        ctx.strokeStyle = '#2c261dc4';
        ctx.lineWidth = .8 + turn;
        ctx.stroke();

        path(ctx, [aTop, at(a, a.crest + 2 * a.taper),
          edge.point(t, (a.crest + b.crest) / 2 + 5 * turn), bTop,
          at(b, b.crest - 2 * b.taper), at(a, a.crest - 2 * a.taper)]);
        ctx.fillStyle = rim[face];
        ctx.fill();

        if (turn > .47 && i > 0) {
          const [rx, ry] = edge.point(t, a.foot * .45);
          rock(ctx, rx, ry, 1.5 + turn * 2.3, sample, boulderColors[2]);
        }
      }
    }
  }

  function ore(ctx, code, variant, density) {
    const colors = oreColors[code];
    ctx.save();
    ctx.globalAlpha = .14 + density * .08;
    ctx.fillStyle = colors[2];
    for (let i = 0; i < 11; i++) {
      const x = 6 + noise(variant * 1049 + i * 11) * 51;
      const y = 6 + noise(variant * 883 + i * 11 + 1) * 51;
      ctx.beginPath(); ctx.ellipse(x, y, 10, 7, .4, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
    // Dezelfde stenen blijven liggen na het wegnemen van een dichtheidslaag.
    const stones = [];
    for (let i = 0; i < 3 + density * 3; i++) {
      const key = variant * 1913 + i * 89 + code * 13;
      const radius = 4 + 8.5 * noise(key + 5);
      const x = radius + 1 + noise(key + 1) * (62 - radius * 2);
      const y = radius + 1 + noise(key + 3) * (62 - radius * 2);
      stones.push({ x, y, radius, key });
    }
    for (const stone of stones.sort((a, b) => a.y - b.y)) rock(ctx, stone.x, stone.y, stone.radius, stone.key, colors);
  }

  function oil(ctx, variant) {
    for (const [i, [x, y, rx, ry]] of [[32, 31, 20, 13], [22, 42, 12, 7], [45, 26, 12, 7], [38, 44, 10, 5]].entries()) {
      ctx.beginPath();
      ctx.ellipse(x, y, rx, ry, noise(variant + i * 19) * 1.2 - .6, 0, Math.PI * 2);
      ctx.fillStyle = i % 2 ? '#3d3027' : '#2c2925';
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.strokeStyle = '#725b49';
      ctx.stroke();
    }
    ctx.strokeStyle = '#9b826c99';
    ctx.lineWidth = 1.8;
    ctx.beginPath(); ctx.moveTo(20, 33); ctx.quadraticCurveTo(25, 25, 39, 26); ctx.stroke();
  }

  function water(ctx, mask) {
    const pixels = ctx.createImageData(64, 64);
    for (let y = 0; y < 64; y++) {
      for (let x = 0; x < 64; x++) {
        const i = (y * 64 + x) * 4;
        const wave = Math.sin((x + y) * Math.PI / 32) + .55 * Math.cos((x - 2 * y) * Math.PI / 32);
        const grain = 3 * (noise(i * 83 + 41) - .5);
        const distances = [63 - x, 63 - y, x, y];
        let shore = 64;
        for (let d = 0; d < 4; d++) {
          if (!(mask & (1 << d))) continue;
          const along = d % 2 ? x : y;
          shore = Math.min(shore, distances[d] + 1.25 * Math.sin(along * Math.PI / 16));
        }
        if (mask & 16) shore = Math.min(shore, Math.hypot(distances[0], distances[1]));
        if (mask & 32) shore = Math.min(shore, Math.hypot(distances[1], distances[2]));
        if (mask & 64) shore = Math.min(shore, Math.hypot(distances[2], distances[3]));
        if (mask & 128) shore = Math.min(shore, Math.hypot(distances[3], distances[0]));
        const shallows = Math.max(0, (25 - shore) / 25);
        let r = 30 + 24 * shallows + wave * 2;
        let g = 69 + 40 * shallows + wave * 3;
        let b = 82 + 24 * shallows + wave * 3;
        if (shore < 3.8) {
          r = 118 + grain * 4;
          g = 107 + grain * 4;
          b = 75 + grain * 4;
        } else if (shore < 5.2) {
          r += 25; g += 26; b += 12;
        } else if (shore < 6.7) {
          r += 12; g += 15; b += 10;
        }
        pixels.data[i] = r + grain;
        pixels.data[i + 1] = g + grain;
        pixels.data[i + 2] = b + grain;
        pixels.data[i + 3] = 255;
      }
    }
    ctx.putImageData(pixels, 0, 0);
  }

  function texture(code, variant, detail) {
    const key = code + ':' + variant + ':' + detail;
    if (tiles.has(key)) return tiles.get(key);
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = textureSize;
    const ctx = canvas.getContext('2d');
    if (code === 1) water(ctx, detail);
    else {
      grass(ctx, variant);
      if (code === 0 && detail === 1) tallGrass(ctx, variant);
      if (code === 0 && detail === 2) shrub(ctx, variant);
      if (oreColors[code]) ore(ctx, code, variant, detail);
      if (code === 7) oil(ctx, variant);
      if (code === 8) boulder(ctx, variant);
      if (code === 9) cliff(ctx, variant, detail);
    }
    tiles.set(key, canvas);
    return canvas;
  }

  function shoreMask(world, x, y) {
    if (!shores.has(world)) shores.set(world, new Int16Array(world.tiles.length).fill(-1));
    const masks = shores.get(world);
    const index = y * world.w + x;
    if (masks[index] >= 0) return masks[index];
    let mask = 0;
    for (const [i, [dx, dy]] of neighbors.entries()) {
      const nx = x + dx, ny = y + dy;
      if (nx >= 0 && ny >= 0 && nx < world.w && ny < world.h && world.tiles[ny * world.w + nx] !== 1) mask |= 1 << i;
    }
    masks[index] = mask;
    return mask;
  }

  function tileVariant(index) {
    return Math.floor(noise(index * 127 + 87615) * 12);
  }

  function drawTile(ctx, world, x, y, left, top, tile) {
    const index = y * world.w + x;
    const code = world.tiles[index];
    const variant = tileVariant(index);
    const density = Math.ceil(world.amount[index] * 4);
    const oreCode = oreColors[code] && density ? code : 0;
    let detail = code === 0 ? world.vegetation?.[index] || 0 : oreCode ? density : 0;
    if (code === 1) detail = shoreMask(world, x, y);
    if (code === 9) {
      for (let i = 0; i < neighbors.length; i++) {
        const [dx, dy] = neighbors[i];
        const nx = x + dx, ny = y + dy;
        if (nx >= 0 && ny >= 0 && nx < world.w && ny < world.h && world.tiles[ny * world.w + nx] === 9) detail |= 1 << i;
      }
    }
    const anchor = code === 8 ? world.largeRocks?.get(index) : undefined;
    const textureCode = anchor !== undefined ? 0 : code === 1 || code >= 7 ? code : oreCode;
    const image = texture(textureCode, code === 1 ? 0 : variant, detail);
    ctx.drawImage(image, left, top, tile, tile);
    if (anchor !== undefined) {
      // Splits één tekening aan tegelranden zodat ook chunkgrenzen kloppen.
      const sourceX = (x - anchor % world.w) * textureSize;
      const sourceY = (y - Math.floor(anchor / world.w)) * textureSize;
      ctx.drawImage(largeBoulder(tileVariant(anchor)), sourceX, sourceY, textureSize, textureSize,
        left, top, tile, tile);
    }
  }

  function ripple(ctx, x, y, left, top, tile, time, variant) {
    const phase = time * 1.65 + x * 1.37 + y * .92;
    const alpha = .09 + .12 * (.5 + .5 * Math.sin(phase));
    const xx = left + tile * (.26 + .15 * Math.sin(phase * .37));
    const yy = top + tile * (.33 + variant % 4 * .11);
    ctx.strokeStyle = 'rgba(180,226,223,' + alpha + ')';
    ctx.lineWidth = Math.max(.65, tile * .018);
    ctx.beginPath();
    ctx.moveTo(xx, yy);
    ctx.quadraticCurveTo(xx + tile * .16, yy - tile * .085, xx + tile * .34, yy - tile * .05);
    ctx.moveTo(xx + tile * .11, yy + tile * .11);
    ctx.quadraticCurveTo(xx + tile * .19, yy + tile * .075, xx + tile * .31, yy + tile * .085);
    ctx.stroke();
  }

  function overviewTile(ctx, world, index) {
    const code = world.tiles[index];
    const plant = code === 0 ? world.vegetation?.[index] : 0;
    ctx.fillStyle = plant === 1 ? '#576e42' : plant === 2 ? '#334e35' : overviewColors[code] || overviewColors[0];
    ctx.fillRect(index % world.w, Math.floor(index / world.w), 1, 1);
  }

  function getTerrainCache(world) {
    let cache = terrainCaches.get(world);
    if (cache) return cache;
    const overview = document.createElement('canvas');
    overview.width = world.w;
    overview.height = world.h;
    const overviewCtx = overview.getContext('2d', { alpha: false });
    const columns = Math.ceil(world.w / chunkSize);
    cache = { overview, overviewCtx, columns, chunks: new Map(), detailedChunks: new Map(), water: [] };
    for (let index = 0; index < world.tiles.length; index++) {
      overviewTile(overviewCtx, world, index);
      if (world.tiles[index] !== 1) continue;
      const variant = tileVariant(index);
      if (variant % 3 !== 0) cache.water.push({ x: index % world.w, y: Math.floor(index / world.w), variant });
    }
    terrainCaches.set(world, cache);
    return cache;
  }

  function bakeChunk(world, chunk, left, top, width, height, pixelsPerTile, paintTree) {
    const canvas = chunk?.canvas || document.createElement('canvas');
    canvas.width = width * pixelsPerTile;
    canvas.height = height * pixelsPerTile;
    const ctx = canvas.getContext('2d', { alpha: false });
    for (let y = top; y < top + height; y++) {
      for (let x = left; x < left + width; x++) {
        drawTile(ctx, world, x, y, (x - left) * pixelsPerTile, (y - top) * pixelsPerTile, pixelsPerTile);
      }
    }
    // Ook bomen naast dit kaartdeel kunnen met hun kruin over de rand vallen.
    for (let y = Math.max(0, top - 1); y < Math.min(world.h, top + height + 1); y++) {
      for (let x = Math.max(0, left - 1); x < Math.min(world.w, left + width + 1); x++) {
        const index = y * world.w + x;
        if (world.tiles[index] === 6) {
          paintTree(ctx, (x - left + .5) * pixelsPerTile, (y - top + .5) * pixelsPerTile, pixelsPerTile, index, world.amount[index]);
        }
      }
    }
    return { canvas, dirty: false };
  }

  function cachedTerrain(ctx, world, x0, y0, x1, y1, ox, oy, tile, time, paintTree) {
    const cache = getTerrainCache(world);
    const detailed = tile > chunkTile * 1.25;
    const chunks = detailed ? cache.detailedChunks : cache.chunks;
    const pixelsPerTile = detailed ? textureSize : chunkTile;
    const ratio = devicePixelRatio;
    const deadline = performance.now() + 4;
    let baked = 0, visibleChunks = 0;
    for (let top = Math.floor(y0 / chunkSize) * chunkSize; top < y1; top += chunkSize) {
      for (let left = Math.floor(x0 / chunkSize) * chunkSize; left < x1; left += chunkSize) {
        const index = top / chunkSize * cache.columns + left / chunkSize;
        const width = Math.min(chunkSize, world.w - left);
        const height = Math.min(chunkSize, world.h - top);
        visibleChunks++;
        let chunk = chunks.get(index);
        // Verdeel het vullen van de cache over frames bij een koude start of een zoomsprong.
        if ((!chunk || chunk.dirty) && (baked === 0 || (baked < 6 && performance.now() < deadline))) {
          chunk = bakeChunk(world, chunk, left, top, width, height, pixelsPerTile, paintTree);
          chunks.set(index, chunk);
          baked++;
        }
        if (detailed && chunk) {
          // Bewaar de laatst gebruikte kaartdelen als de speler over de kaart loopt.
          chunks.delete(index);
          chunks.set(index, chunk);
        }
        const fallback = detailed ? cache.chunks.get(index) : cache.detailedChunks.get(index);
        const image = chunk?.canvas || fallback?.canvas;
        const sx = Math.round((ox + left * tile) * ratio) / ratio;
        const sy = Math.round((oy + top * tile) * ratio) / ratio;
        const w = Math.round((ox + (left + width) * tile) * ratio) / ratio - sx;
        const h = Math.round((oy + (top + height) * tile) * ratio) / ratio - sy;
        if (image) ctx.drawImage(image, sx, sy, w, h);
        else ctx.drawImage(cache.overview, left, top, width, height, sx, sy, w, h);
      }
    }
    if (detailed) {
      const limit = Math.max(detailedChunkLimit, visibleChunks);
      while (chunks.size > limit) chunks.delete(chunks.keys().next().value);
    }
    if (tile >= 19) {
      for (const { x, y, variant } of cache.water) {
        if (x >= x0 && x < x1 && y >= y0 && y < y1) ripple(ctx, x, y, ox + x * tile, oy + y * tile, tile, time, variant);
      }
    }
  }

  function invalidate(world, indices) {
    const cache = terrainCaches.get(world);
    if (!cache) return;
    for (const index of indices) {
      overviewTile(cache.overviewCtx, world, index);
      const x = index % world.w, y = Math.floor(index / world.w);
      const firstCol = Math.floor(Math.max(0, x - 1) / chunkSize);
      const lastCol = Math.floor(Math.min(world.w - 1, x + 1) / chunkSize);
      const firstRow = Math.floor(Math.max(0, y - 1) / chunkSize);
      const lastRow = Math.floor(Math.min(world.h - 1, y + 1) / chunkSize);
      for (let row = firstRow; row <= lastRow; row++) {
        for (let col = firstCol; col <= lastCol; col++) {
          const chunkIndex = row * cache.columns + col;
          const chunk = cache.chunks.get(chunkIndex);
          const detailed = cache.detailedChunks.get(chunkIndex);
          if (chunk) chunk.dirty = true;
          if (detailed) detailed.dirty = true;
        }
      }
    }
  }

  function chassis(ctx, x, y, w, h, finish, valid = true) {
    const [light, mid, dark] = valid ? finishes[finish] : ['#a36759', '#704840', '#412b2b'];
    const radius = Math.max(2, Math.min(w, h) * .09);
    ctx.save();
    ctx.fillStyle = '#1b231f72';
    ctx.beginPath(); ctx.roundRect(x + radius * .36, y + radius * .6, w, h, radius); ctx.fill();
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, radius);
    const gradient = ctx.createLinearGradient(x, y, x + w * .23, y + h);
    gradient.addColorStop(0, light);
    gradient.addColorStop(.21, mid);
    gradient.addColorStop(.78, mid);
    gradient.addColorStop(1, dark);
    ctx.fillStyle = gradient;
    ctx.fill();
    ctx.strokeStyle = '#202a29';
    ctx.lineWidth = Math.max(1.2, radius * .34);
    ctx.stroke();
    ctx.beginPath(); ctx.roundRect(x + radius * .55, y + radius * .55, w - radius * 1.1, h - radius * 1.1, radius * .66);
    ctx.strokeStyle = '#edf1d94c';
    ctx.lineWidth = Math.max(.7, radius * .17);
    ctx.stroke();
    for (const bx of [x + radius * 1.05, x + w - radius * 1.05]) {
      for (const by of [y + radius * 1.05, y + h - radius * 1.05]) {
        ctx.fillStyle = dark;
        ctx.beginPath(); ctx.arc(bx, by, Math.max(.8, radius * .34), 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = light;
        ctx.beginPath(); ctx.arc(bx - .35, by - .35, Math.max(.5, radius * .14), 0, Math.PI * 2); ctx.fill();
      }
    }
    ctx.restore();
  }

  function staticMachine(ctx, type, x, y, w, h, valid, finish, extent = .91) {
    chassis(ctx, x - w * .46, y - h * .46, w * .92, h * .92, finish, valid);
    ItemIcons.draw(ctx, type, x, y - h * .05, Math.min(w, h) * extent);
  }

  return { cachedTerrain, invalidate, chassis, staticMachine };
})();
