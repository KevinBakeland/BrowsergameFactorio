'use strict';

// Gemeenschappelijke geometrie. Een ingang is de richting waarin goederen aankomen.
const BeltPath = (() => {
  const directions = [[1, 0], [0, 1], [-1, 0], [0, -1]];
  const { beltKind } = typeof module !== 'undefined' ? require('./industry') : Industry;

  function inputs(belt, at) {
    const incoming = [];
    for (let direction = 0; direction < 4; direction++) {
      if (direction === (belt.rot + 2) % 4) continue;
      const [dx, dy] = directions[direction];
      const neighbor = at(belt.x - dx, belt.y - dy);
      if (!neighbor || neighbor.rot !== direction) continue;
      const kind = beltKind(neighbor.type);
      if (kind === 'belt' || kind === 'splitter' || (kind === 'underground' && neighbor.exit)) {
        incoming.push(direction);
      }
    }
    return incoming.length ? incoming : [belt.rot];
  }

  function point(out, incoming, u, result) {
    const [dx, dy] = directions[out];
    const [ix, iy] = directions[incoming ?? out];
    if (out === incoming || incoming == null) {
      result.x = dx * (u - .5);
      result.y = dy * (u - .5);
      result.angle = Math.atan2(dy, dx);
    } else {
      const remaining = 1 - u;
      result.x = (dx * u * u - ix * remaining * remaining) * .5;
      result.y = (dy * u * u - iy * remaining * remaining) * .5;
      result.angle = Math.atan2(dy * u + iy * remaining, dx * u + ix * remaining);
    }
    return result;
  }

  return { inputs, point };
})();

if (typeof module !== 'undefined') module.exports = BeltPath;
