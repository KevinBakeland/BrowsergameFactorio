'use strict';

const EngineerArt = (() => {
  const edge = '#202421';
  const rubber = '#343a35';
  const canvasShade = '#6f492d';
  const canvasMid = '#a06a3c';
  const canvasLight = '#c78b4b';

  function shape(ctx, fill, points) {
    ctx.beginPath();
    ctx.moveTo(points[0], points[1]);
    for (let i = 2; i < points.length; i += 2) ctx.lineTo(points[i], points[i + 1]);
    ctx.closePath();
    ctx.fillStyle = fill;
    ctx.fill();
  }

  function rounded(ctx, fill, x, y, w, h, radius) {
    ctx.fillStyle = fill;
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, radius);
    ctx.fill();
  }

  function face(dx, dy, previous) {
    if (!dx && !dy) return previous;
    if (Math.abs(dx) > Math.abs(dy)) return dx > 0 ? 'east' : 'west';
    return dy > 0 ? 'south' : 'north';
  }

  function boot(ctx, x, y, step, side) {
    rounded(ctx, edge, x - 4.5, y + step, 9, 15, 2.7);
    rounded(ctx, canvasShade, x - 3.2, y + step + 1, 6.4, 8.5, 1.9);
    rounded(ctx, rubber, x - 3.6 + (side ? 1 : 0), y + step + 8.5, 7.3, 5, 1.6);
    ctx.fillStyle = '#69716a';
    ctx.fillRect(x - 2.1 + (side ? 1 : 0), y + step + 9.5, 4.4, 1.4);
  }

  function pack(ctx, x, y, color) {
    rounded(ctx, edge, x, y, 22, 24, 5);
    rounded(ctx, '#52584e', x + 1.5, y + 1.5, 19, 20.5, 3.7);
    rounded(ctx, '#333d36', x + 4, y + 6, 14, 14, 2);
    ctx.fillStyle = '#737d71';
    ctx.fillRect(x + 5, y + 7, 12, 1.5);
    ctx.fillStyle = color;
    ctx.fillRect(x + 5, y + 11, 12, 4);
    rounded(ctx, '#a38458', x + 1, y + 14, 4.5, 8, 1.3);
    rounded(ctx, '#8a6e4a', x + 16, y + 16, 5, 6, 1.3);
  }

  function arm(ctx, x, y, swing, color) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(swing);
    rounded(ctx, edge, -4.5, -2, 9, 17, 3);
    rounded(ctx, canvasLight, -3.2, -1, 6.4, 11, 2);
    rounded(ctx, color, -3.1, 1, 6.2, 3.5, 1.2);
    rounded(ctx, rubber, -3.3, 9.5, 6.6, 5, 2);
    ctx.restore();
  }

  function tool(ctx, id, handX, handY, swing, north) {
    ctx.save();
    ctx.translate(handX, handY);
    ctx.rotate((north ? -.60 : -.18) + swing * 1.35);
    ItemIcons.draw(ctx, id, 6, -8, 26);
    ctx.restore();
  }

  function draw(ctx, x, y, tile, color, direction, stride, miningTool, time) {
    const side = direction === 'east' || direction === 'west';
    const north = direction === 'north';
    const swing = miningTool ? Math.sin(time * 10) : 0;
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(tile / 48, tile / 48);
    ctx.fillStyle = '#1420186b';
    ctx.beginPath();
    ctx.ellipse(1.5, 17, 17.5, 6.5, 0, 0, Math.PI * 2);
    ctx.fill();

    if (direction === 'west') ctx.scale(-1, 1);
    ctx.translate(0, -Math.abs(stride) * 1.5);
    boot(ctx, side ? -7 : -6, 6, stride * 3.5, side);
    boot(ctx, side ? 3 : 6, 7, -stride * 3.5, side);
    const armX = side ? -3 : 12;
    const armAngle = miningTool ? swing * .43 - .45 : -stride * .27;
    const handX = armX - Math.sin(armAngle) * 12;
    const handY = -3 + Math.cos(armAngle) * 12;
    if (north && miningTool) tool(ctx, miningTool, handX, handY, swing, true);
    arm(ctx, side ? 8 : -12, -5, stride * .27, color);
    if (side) pack(ctx, -17, -13, color);

    shape(ctx, edge, [-12, -10, -7, -14, 8, -14, 12, -8, 11, 7, 7, 11, -9, 11, -12, 6]);
    shape(ctx, canvasMid, [-10, -8, -6, -12, 7, -12, 10, -7, 9, 5, -10, 5]);
    shape(ctx, canvasLight, [-10, -8, -6, -12, 7, -12, 9, -8, 7, -3, -9, -2]);
    rounded(ctx, rubber, -10, 4, 20, 5, 1.7);
    if (north) {
      pack(ctx, -11, -11, color);
    } else {
      rounded(ctx, color, side ? 2 : -7, -4, side ? 6 : 14, 6, 1.6);
      ctx.fillStyle = '#f2d89b';
      ctx.fillRect(side ? 4 : -1.5, 5, 3.4, 2.3);
      if (!side) {
        ctx.fillStyle = '#574737';
        ctx.fillRect(-8, -9, 2.4, 13);
        ctx.fillRect(6, -9, 2.4, 13);
      }
    }

    const headX = side ? 5 : 0;
    rounded(ctx, edge, headX - 10, -25, 20, 18, 7);
    rounded(ctx, '#777467', headX - 8.4, -23.6, 16.8, 11.6, 5.2);
    rounded(ctx, '#a6a18b', headX - 6, -22.5, 11.4, 3.7, 1.7);
    ctx.fillStyle = color;
    ctx.fillRect(headX - 1.8, -24, 3.6, north ? 11 : 6);
    if (north) {
      rounded(ctx, '#303632', -7.5, -13.6, 15, 5.2, 2);
      ctx.fillStyle = '#c4b576';
      ctx.fillRect(4.5, -12.3, 1.8, 2);
    } else {
      const visorX = side ? 3 : -7.8;
      rounded(ctx, '#1b292e', visorX, -16.3, side ? 10 : 15.6, 7.2, 2.4);
      ctx.fillStyle = '#7cb0b6';
      ctx.fillRect(visorX + 1.6, -15.1, side ? 6 : 11.4, 1.8);
      ctx.fillStyle = '#dbc88c';
      ctx.fillRect(headX - 8.3, -16.5, 2.5, 3);
    }

    if (!north && miningTool) tool(ctx, miningTool, handX, handY, swing, false);
    arm(ctx, armX, -3, armAngle, color);
    ctx.restore();
  }

  return { draw, face };
})();
