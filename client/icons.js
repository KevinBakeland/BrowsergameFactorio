'use strict';

// Dezelfde getekende sprites worden gebruikt in de HUD en op het speelveld.
const ItemIcons = (() => {
  const size = 128;
  const cache = new Map();
  const edge = '#13191d';
  const steel = ['#afc2c8', '#536a73', '#31434b'];
  const gunmetal = ['#7d929b', '#40515b', '#263740'];
  const brass = ['#e7bb67', '#a16b37', '#653e26'];
  const copper = ['#f0ab77', '#b25a38', '#70372b'];
  const timber = ['#cea168', '#8e5e37', '#553626'];

  function paint(ctx, id) {
    function gradient(y0, y1, light, dark) {
      const ramp = ctx.createLinearGradient(0, y0, 0, y1);
      ramp.addColorStop(0, light);
      ramp.addColorStop(1, dark);
      return ramp;
    }

    function polygon(points, fill, outline = edge, width = 1.5) {
      ctx.beginPath();
      for (const [i, [x, y]] of points.entries()) {
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.closePath();
      ctx.fillStyle = fill;
      ctx.fill();
      if (outline) {
        ctx.lineWidth = width;
        ctx.strokeStyle = outline;
        ctx.stroke();
      }
    }

    function oval(x, y, rx, ry, fill, outline = edge, angle = 0) {
      ctx.beginPath();
      ctx.ellipse(x, y, rx, ry, angle, 0, 2 * Math.PI);
      ctx.fillStyle = fill;
      ctx.fill();
      if (outline) {
        ctx.lineWidth = 1.4;
        ctx.strokeStyle = outline;
        ctx.stroke();
      }
    }

    function line(points, color, width = 2) {
      ctx.beginPath();
      for (const [i, [x, y]] of points.entries()) {
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.lineWidth = width;
      ctx.strokeStyle = color;
      ctx.stroke();
    }

    function panel(x, y, w, h, light, dark = light, radius = 2) {
      ctx.beginPath();
      ctx.roundRect(x, y, w, h, radius);
      ctx.fillStyle = gradient(y, y + h, light, dark);
      ctx.fill();
      ctx.lineWidth = 1.5;
      ctx.strokeStyle = edge;
      ctx.stroke();
    }

    function bolt(x, y, radius = 1.45) {
      oval(x, y, radius, radius, '#d1bc8d', '#2c2922');
    }

    function box(x, y, w, depth, h, colors) {
      const dx = depth * .78;
      const [top, face, side] = colors;
      polygon([[x, y + depth], [x + w, y + depth], [x + w, y + depth + h], [x, y + depth + h]], gradient(y + depth, y + depth + h, face, side));
      polygon([[x + w, y + depth], [x + w + dx, y], [x + w + dx, y + h], [x + w, y + depth + h]], side);
      polygon([[x, y + depth], [x + dx, y], [x + w + dx, y], [x + w, y + depth]], gradient(y, y + depth, top, face));
      line([[x + dx + 1, y + 1], [x + w + dx - 2, y + 1]], '#ffffff45', 1);
    }

    function drum(x, y, w, h, colors) {
      panel(x - w / 2, y, w, h, colors[1], colors[2], 4);
      oval(x, y + h - 1, w / 2 - .3, w * .17, colors[2]);
      oval(x, y, w / 2, w * .21, colors[0]);
      line([[x - w * .28, y + 6], [x - w * .28, y + h - 4]], '#ffffff42', 1.5);
    }

    function gear(x, y, radius, colors) {
      const teeth = 8;
      const points = [];
      for (let i = 0; i < teeth * 4; i++) {
        const angle = (i / (teeth * 4) - .25) * 2 * Math.PI;
        const r = i % 4 === 1 || i % 4 === 2 ? radius : radius * .78;
        points.push([x + Math.cos(angle) * r, y + Math.sin(angle) * r]);
      }
      polygon(points, gradient(y - radius, y + radius, colors[0], colors[1]));
      oval(x, y, radius * .56, radius * .56, colors[2]);
      oval(x, y, radius * .34, radius * .34, '#18232a');
      ctx.beginPath();
      ctx.arc(x, y, radius * .66, Math.PI * 1.05, Math.PI * 1.68);
      ctx.strokeStyle = '#e6e3cb99';
      ctx.lineWidth = 1.45;
      ctx.stroke();
    }

    function ore(colors, fleck) {
      polygon([[7, 42], [12, 31], [22, 30], [31, 40], [27, 52], [14, 53]], colors[2]);
      polygon([[14, 33], [22, 31], [27, 37], [19, 41], [11, 40]], colors[1], null);
      polygon([[31, 45], [38, 34], [51, 35], [58, 45], [53, 53], [37, 55]], colors[2]);
      polygon([[38, 36], [50, 36], [55, 43], [46, 45], [35, 44]], colors[1], null);
      polygon([[13, 30], [19, 15], [33, 8], [48, 16], [53, 31], [43, 46], [22, 44]], gradient(11, 47, colors[1], colors[2]));
      polygon([[19, 15], [33, 8], [48, 16], [40, 24], [24, 21]], colors[0], null);
      polygon([[13, 30], [24, 21], [40, 24], [32, 38], [22, 44]], colors[1], null);
      polygon([[40, 24], [48, 16], [53, 31], [43, 46], [32, 38]], colors[2], null);
      polygon([[25, 16], [31, 12], [34, 17], [30, 21]], fleck, null);
      polygon([[19, 29], [22, 25], [28, 27], [24, 32]], fleck, null);
      polygon([[41, 28], [47, 25], [48, 31], [43, 34]], fleck, null);
      polygon([[43, 41], [46, 38], [51, 40], [47, 43]], fleck, null);
    }

    function flask(x, y, scale, colors) {
      ctx.save();
      ctx.translate(x, y);
      ctx.scale(scale, scale);
      polygon([[-6, -20], [6, -20], [6, -7], [15, 11], [14, 18], [8, 21], [-8, 21], [-14, 18], [-15, 11], [-6, -7]], gradient(-20, 21, '#d7e5df', '#44656b'));
      polygon([[-10, 4], [-5, 2], [4, 5], [10, 3], [13, 13], [11, 17], [6, 19], [-7, 19], [-12, 16], [-13, 12]], gradient(2, 19, colors[0], colors[1]), null);
      panel(-8, -24, 16, 6, '#ded5ae', '#766348');
      line([[-7, 0], [-11, 11], [-10, 15]], '#ecffffbb');
      oval(5, 12, 2, 2, colors[0], null);
      oval(2, 6, 1.2, 1.2, colors[0], null);
      ctx.restore();
    }

    function conveyor(x, y, w, h, color) {
      panel(x, y, w, h, '#5e6f73', '#2d3e45', 3);
      panel(x + 4, y + 3, w - 8, h - 6, '#343c41', '#1d272c', 1);
      for (let i = x + 7; i < x + w - 7; i += 9) {
        line([[i, y + 4], [i + 2, y + h - 4]], '#546269', 1.4);
      }
      const mid = y + h / 2;
      for (let i = x + 9; i + 6 < x + w; i += 12) {
        line([[i, mid - 3.5], [i + 4, mid], [i, mid + 3.5]], color, 2.2);
      }
    }

    function arm(colors, reach) {
      box(11, 43, 35, 9, 6, gunmetal);
      oval(28, 45, 10, 5, colors[2]);
      const tip = reach ? [51, 14] : [47, 21];
      line([[27, 44], [21, 20], [32, 12], tip], edge, 10);
      line([[27, 43], [21, 20], [32, 12], tip], colors[1], 6.5);
      line([[27, 41], [22, 21], [32, 14], [tip[0] - 1, tip[1]]], colors[0], 2.4);
      oval(21, 20, 5, 5, colors[2]);
      oval(27, 42, 4.4, 4.4, colors[2]);
      bolt(21, 20);
      bolt(27, 42);
      line([tip, [tip[0] + 1, tip[1] + 10], [tip[0] - 3, tip[1] + 14]], steel[0], 2.4);
      line([tip, [tip[0] + 7, tip[1] + 8], [tip[0] + 7, tip[1] + 13]], steel[0], 2.4);
    }

    function furnace(colors, reinforced) {
      box(9, 44, 43, 7, 7, gunmetal);
      polygon([[12, 45], [17, 18], [24, 11], [43, 11], [52, 18], [55, 46], [48, 53], [18, 53]], gradient(13, 55, colors[0], colors[2]));
      polygon([[17, 19], [24, 11], [43, 11], [52, 18], [43, 24], [22, 24]], colors[1]);
      oval(33, 16, 8, 3, '#22292d');
      panel(23, 31, 21, 19, '#372521', '#221b1d', 6);
      polygon([[26, 46], [28, 39], [31, 41], [34, 32], [40, 42], [41, 46]], gradient(34, 47, '#ffdeb0', '#db632e'), null);
      line([[25, 48], [42, 48]], '#c77a46', 2);
      if (reinforced) {
        panel(15, 24, 6, 24, steel[0], steel[2], 1);
        panel(47, 24, 6, 24, steel[0], steel[2], 1);
        bolt(18, 27); bolt(50, 27); bolt(18, 45); bolt(50, 45);
      } else {
        line([[15, 29], [23, 29]], '#b88762', 2);
        line([[43, 29], [52, 29]], '#b88762', 2);
      }
    }

    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    if (!['power', 'heat', 'keyboard'].includes(id)) oval(33, 55, 24, 5, '#00000053', null);

    switch (id) {
      case 'coal': ore(['#687579', '#39484b', '#1c282e'], '#9da9a6'); break;
      case 'stone': ore(['#d0c4aa', '#9d967e', '#626351'], '#e7d8bd'); break;
      case 'iron': ore(['#8ea6a7', '#586e79', '#344451'], '#d8e6e5'); break;
      case 'copper': ore(['#b58163', '#80523c', '#513c32'], '#efa570'); break;
      case 'wood':
        for (const [x, y] of [[15, 31], [26, 41], [18, 19]]) {
          polygon([[x - 6, y + 6], [x + 25, y - 12], [x + 35, y - 5], [x + 4, y + 13]], gradient(y - 12, y + 13, timber[0], timber[2]));
          oval(x, y + 9, 7, 8.5, '#c9945d', '#4b3629', -.45);
          oval(x, y + 9, 3.7, 5.2, '#a77646', '#7b542e', -.45);
          line([[x + 5, y + 5], [x + 25, y - 7]], '#e1ad704f', 1.4);
        }
        break;
      case 'iron_ingot':
      case 'copper_ingot':
      case 'steel_plate':
      case 'stone_brick': {
        const colors = id === 'copper_ingot' ? copper : id === 'stone_brick' ? ['#d19170', '#a05942', '#65372f'] : id === 'iron_ingot' ? steel : ['#b2c8e0', '#617b9c', '#334963'];
        const h = id === 'stone_brick' ? 8 : id === 'steel_plate' ? 3 : 6;
        box(7, 32, 42, 10, h, colors);
        box(11, 22, 40, 10, h, colors);
        box(8, 12, 38, 10, h, colors);
        line([[17, 18], [43, 18]], '#ffffff45', 1.2);
        break;
      }
      case 'basic_chip':
        box(7, 18, 44, 12, 10, ['#80ad79', '#376b56', '#233d37']);
        for (let i = 0; i < 6; i++) {
          const x = 11 + i * 6.9;
          line([[x, 39], [x, 43]], '#c9a66b', 2);
          line([[x + 9, 19], [x + 7, 24], [x + 4, 24]], '#b3bb67', 1.5);
        }
        panel(21, 24, 22, 15, '#364747', '#20272b');
        line([[24, 27], [38, 27]], '#93aaa05e', 1.1);
        bolt(13, 33); bolt(47, 33);
        break;
      case 'gear': gear(32, 32, 24, steel); break;
      case 'copper_wire':
        for (const x of [25, 29, 33, 37, 41]) {
          oval(x, 32, 12, 19, '#5b3e31', edge, -.32);
          oval(x, 31, 12, 18, gradient(13, 48, '#f3a46f', '#7d3b2d'), '#492d25', -.32);
        }
        oval(42, 31, 6.4, 12, '#2b211f', '#fec294', -.32);
        line([[45, 45], [54, 51], [58, 45]], '#d88759', 3);
        break;
      case 'water':
        ctx.beginPath();
        ctx.moveTo(32, 8);
        ctx.bezierCurveTo(24, 23, 14, 30, 16, 42);
        ctx.bezierCurveTo(18, 58, 45, 58, 48, 41);
        ctx.bezierCurveTo(50, 30, 39, 20, 32, 8);
        ctx.fillStyle = gradient(9, 54, '#a4e7e9', '#327ab1');
        ctx.fill(); ctx.strokeStyle = edge; ctx.lineWidth = 1.8; ctx.stroke();
        line([[27, 27], [22, 36], [23, 41]], '#d7ffff', 2.3);
        break;
      case 'steam':
        for (const [x, y, r] of [[23, 43, 10], [38, 38, 12], [25, 27, 12], [41, 22, 12], [34, 13, 7]]) {
          oval(x, y, r, r * .8, gradient(y - r, y + r, '#e1edec', '#738f98'), '#435860');
        }
        break;
      case 'science_red': flask(32, 32, 1.05, ['#fe9a77', '#b03738']); break;
      case 'science_green': flask(32, 32, 1.05, ['#bcf086', '#318858']); break;
      case 'chest':
        box(9, 17, 39, 16, 20, timber);
        for (const x of [16, 42]) {
          line([[x + 12, 17], [x, 33], [x, 52]], '#4e3b2b', 4);
          bolt(x, 36); bolt(x, 49);
        }
        panel(25, 31, 9, 9, brass[0], brass[2]);
        line([[29, 35], [29, 37]], '#342f27', 1.5);
        break;
      case 'burner_inserter':
        arm(copper, false);
        panel(9, 40, 13, 10, '#583530', '#29221e', 2);
        line([[12, 45], [19, 45]], '#ef9e50', 2);
        break;
      case 'inserter': arm(brass, false); break;
      case 'inserter_long': arm(['#f19d76', '#b95949', '#692f2d'], true); break;
      case 'inserter_fast': arm(['#acd4eb', '#4886b5', '#284868'], false); break;
      case 'belt':
        conveyor(7, 22, 50, 24, '#f4c778');
        bolt(11, 25); bolt(53, 43);
        break;
      case 'underground':
        conveyor(6, 24, 51, 23, '#f2c371');
        box(28, 13, 24, 8, 12, brass);
        panel(29, 26, 24, 14, '#272c2e', '#141b20', 1);
        line([[34, 32], [40, 37], [46, 32]], '#e4ae59', 3);
        break;
      case 'splitter':
        conveyor(7, 15, 50, 16, '#eac277');
        conveyor(7, 36, 50, 16, '#eac277');
        box(22, 11, 15, 6, 35, brass);
        line([[26, 32], [34, 32]], '#29323a', 2.8);
        line([[29, 32], [34, 25]], '#29323a', 2.8);
        line([[29, 32], [34, 39]], '#29323a', 2.8);
        break;
      case 'oven': furnace(['#b9a082', '#86614e', '#533a34'], false); break;
      case 'steel_furnace': furnace(steel, true); break;
      case 'burner_miner':
      case 'miner':
        box(7, 43, 45, 9, 6, gunmetal);
        box(11, 18, 38, 10, 18, brass);
        for (const x of [15, 44]) { line([[x, 29], [x, 48]], '#869ba0', 3); bolt(x, 30); }
        drum(31, 26, 16, 15, steel);
        polygon([[24, 42], [39, 42], [34, 53], [30, 56]], gradient(42, 56, steel[0], steel[2]));
        line([[26, 44], [36, 46], [28, 49], [33, 51]], '#2b3c45', 2);
        if (id === 'burner_miner') {
          box(34, 30, 20, 7, 18, copper);
          panel(38, 40, 11, 6, '#ef9851', '#503330', 2);
        }
        break;
      case 'autocrafter':
        box(9, 41, 43, 8, 8, gunmetal);
        box(10, 15, 38, 11, 23, ['#a4bea8', '#648678', '#394f4a']);
        panel(15, 29, 28, 16, '#3e5356', '#1d2b31', 3);
        gear(31, 36, 11, brass);
        bolt(14, 27); bolt(44, 27);
        line([[46, 25], [52, 19], [52, 9]], edge, 6);
        line([[46, 25], [52, 19], [52, 9]], copper[1], 3);
        break;
      case 'pipe':
        line([[10, 40], [34, 40], [40, 34], [40, 15], [54, 15]], edge, 18);
        line([[10, 39], [34, 39], [40, 33], [40, 15], [54, 15]], steel[1], 14);
        line([[12, 36], [34, 36], [37, 33], [37, 13], [53, 13]], steel[0], 3);
        oval(12, 40, 5, 9, steel[0]);
        oval(12, 40, 2.8, 5.8, '#222e34');
        oval(53, 15, 4.8, 8.5, steel[0]);
        oval(53, 15, 2.5, 5, '#222e34');
        break;
      case 'pump':
        box(8, 42, 43, 9, 6, gunmetal);
        line([[14, 45], [10, 34], [10, 24]], edge, 12);
        line([[14, 45], [10, 34], [10, 24]], steel[1], 8);
        drum(31, 24, 24, 23, ['#a3c6c3', '#548b8a', '#2b565b']);
        panel(29, 9, 23, 14, '#84b2a7', '#416b64', 4);
        oval(31, 24, 7, 3.5, brass[1]);
        panel(44, 31, 12, 11, steel[0], steel[2]);
        break;
      case 'boiler':
        box(7, 43, 44, 8, 8, gunmetal);
        drum(25, 21, 23, 29, copper);
        drum(43, 18, 20, 29, brass);
        panel(15, 33, 15, 12, '#333232', '#1b2327', 3);
        line([[19, 40], [26, 40]], '#f09857', 3);
        panel(40, 7, 8, 12, steel[0], steel[2], 2);
        oval(44, 7, 4.2, 2.3, '#9bb1aa');
        break;
      case 'generator':
        box(6, 42, 44, 9, 8, gunmetal);
        panel(12, 23, 41, 24, steel[0], steel[2], 8);
        oval(48, 35, 10, 13, brass[1]);
        oval(48, 35, 6, 8, '#514433');
        oval(48, 35, 2.7, 3.8, steel[0]);
        for (const x of [17, 22, 27, 32]) line([[x, 28], [x, 42]], copper[0], 2.4);
        line([[12, 26], [12, 16], [22, 16]], steel[0], 5);
        break;
      case 'pole':
        box(15, 47, 32, 7, 5, gunmetal);
        polygon([[23, 48], [28, 10], [36, 10], [42, 48], [36, 51], [32, 21], [28, 51]], gradient(9, 51, brass[0], timber[2]));
        line([[26, 43], [36, 33], [28, 26], [34, 17]], '#c59059', 2.6);
        panel(13, 15, 37, 6, copper[0], copper[2], 2);
        for (const x of [16, 46]) {
          panel(x - 3, 10, 6, 10, steel[0], steel[2], 2);
          oval(x, 11, 3.7, 2, '#ddc8a9');
        }
        line([[19, 13], [31, 6], [44, 13]], '#d3a366', 1.7);
        break;
      case 'lab':
        box(7, 42, 43, 9, 7, gunmetal);
        oval(32, 35, 23, 16, gradient(19, 52, '#73a6af', '#314950'));
        oval(32, 28, 20, 17, gradient(10, 44, '#709ca5', '#263c4b'));
        ctx.beginPath();
        ctx.ellipse(32, 28, 17, 14, 0, 3.55, 5.32);
        ctx.strokeStyle = '#d1e8e2'; ctx.lineWidth = 2.1; ctx.stroke();
        flask(25, 29, .43, ['#f69a7f', '#c4534f']);
        flask(38, 29, .43, ['#c5ed97', '#4c986a']);
        line([[15, 42], [48, 42]], '#77cbb9', 2.3);
        bolt(13, 49); bolt(47, 49);
        break;
      case 'assembler2':
        box(6, 43, 46, 8, 8, gunmetal);
        box(10, 15, 40, 10, 23, ['#96b9d1', '#4b7f9d', '#2e4960']);
        panel(14, 28, 31, 16, '#476477', '#20313a', 3);
        gear(29, 36, 11, brass);
        panel(47, 21, 7, 22, steel[0], steel[2]);
        line([[19, 16], [47, 16]], '#d5e0dc', 2);
        break;
      case 'belt_fast':
        conveyor(7, 22, 50, 24, '#f18876');
        line([[10, 23], [54, 23]], '#b64238', 3);
        line([[10, 45], [54, 45]], '#b64238', 3);
        break;
      case 'underground_fast':
        conveyor(6, 24, 51, 23, '#f18b76');
        box(28, 13, 24, 8, 12, ['#e5a078', '#a04d43', '#663832']);
        panel(29, 26, 24, 14, '#272c2e', '#141b20', 1);
        line([[33, 32], [40, 37], [47, 32]], '#f18770', 3);
        break;
      case 'splitter_fast':
        conveyor(7, 15, 50, 16, '#f08c76');
        conveyor(7, 36, 50, 16, '#f08c76');
        box(22, 11, 15, 6, 35, ['#e5a078', '#a04d43', '#663832']);
        line([[26, 32], [34, 32], [34, 25]], '#29323a', 2.8);
        line([[29, 32], [34, 39]], '#29323a', 2.8);
        break;
      case 'inserter_stack': arm(['#c3d894', '#729350', '#3b5739'], false); break;
      case 'engine_unit':
        box(8, 38, 42, 10, 6, gunmetal);
        box(12, 21, 33, 12, 13, steel);
        for (const x of [18, 24, 30, 36]) line([[x, 33], [x, 43]], '#ad7550', 2.3);
        oval(47, 35, 7, 10, '#8a795f');
        oval(47, 35, 3.2, 5, '#39464b');
        line([[20, 23], [20, 15], [40, 15]], steel[0], 5);
        break;
      case 'iron_stick':
        for (const x of [20, 28, 36, 44]) {
          line([[x - 11, 48], [x + 11, 16]], edge, 6);
          line([[x - 11, 47], [x + 11, 16]], steel[0], 3.5);
        }
        break;
      case 'car':
        for (const [x, y] of [[17, 18], [47, 18], [17, 44], [47, 44]]) {
          panel(x - 5, y - 6, 10, 12, '#5e6870', '#242e31', 3);
          line([[x - 3, y], [x + 3, y]], '#253033', 2);
        }
        panel(19, 8, 26, 49, '#c29355', '#5f4839', 7);
        polygon([[22, 23], [42, 23], [40, 37], [24, 37]], gradient(23, 37, '#8aa5a3', '#324b56'));
        panel(22, 40, 20, 12, '#726549', '#443d31', 2);
        line([[23, 14], [27, 14]], '#fff0b0', 3.1);
        line([[37, 14], [41, 14]], '#fff0b0', 3.1);
        line([[23, 53], [41, 53]], '#ab5844', 2.5);
        break;
      case 'pole_medium':
      case 'pole_big': {
        const big = id === 'pole_big';
        box(big ? 7 : 12, 46, big ? 42 : 34, 7, 6, gunmetal);
        const outer = big ? 13 : 21, right = 64 - outer;
        polygon([[outer, 49], [27, 8], [37, 8], [right, 49], [right - 6, 49], [32, 18], [outer + 6, 49]], gradient(8, 50, steel[0], steel[2]));
        line([[outer + 4, 43], [39, 32], [26, 25], [35, 17]], '#a6b0a7', 2.8);
        panel(7, 13, 50, 5, copper[0], copper[2], 2);
        for (const x of [12, 32, 52]) oval(x, 12, 4, 3, '#d4c3a9');
        break;
      }
      case 'storage_tank':
        box(6, 44, 44, 9, 6, gunmetal);
        drum(31, 20, 43, 29, ['#a8b8b2', '#728481', '#3e5356']);
        oval(31, 19, 15, 3.6, '#bdcbbb', null);
        for (const x of [18, 30, 42]) line([[x, 24], [x, 45]], '#c9d2bc55', 1.7);
        panel(49, 32, 9, 9, steel[0], steel[2], 2);
        break;
      case 'fluid_pump':
        box(7, 43, 45, 8, 7, gunmetal);
        line([[7, 33], [54, 33]], edge, 13);
        line([[7, 33], [54, 33]], steel[0], 8);
        panel(19, 20, 28, 21, '#83ada2', '#3c6865', 5);
        gear(32, 31, 10, steel);
        break;
      case 'pumpjack':
        box(6, 47, 45, 7, 5, gunmetal);
        polygon([[19, 51], [29, 19], [34, 19], [45, 51], [38, 51], [31, 29], [26, 51]], gradient(20, 51, brass[0], brass[2]));
        line([[10, 28], [29, 17], [52, 23]], edge, 11);
        line([[10, 27], [29, 16], [52, 22]], brass[1], 7);
        line([[12, 25], [29, 15], [50, 21]], brass[0], 2);
        line([[51, 24], [50, 44]], steel[0], 3);
        bolt(30, 18, 2.2);
        break;
      case 'oil_refinery':
        box(5, 43, 47, 8, 8, gunmetal);
        drum(21, 15, 15, 35, copper);
        drum(37, 24, 17, 27, steel);
        drum(51, 14, 11, 31, brass);
        line([[20, 19], [20, 9], [49, 9], [49, 16]], edge, 7);
        line([[20, 19], [20, 9], [49, 9], [49, 16]], copper[0], 4);
        line([[28, 34], [37, 34], [37, 23]], '#b8c2b5', 3);
        break;
      case 'chemical_plant':
        box(6, 43, 45, 9, 7, gunmetal);
        drum(20, 26, 17, 22, ['#a9cbb1', '#648e78', '#3d6559']);
        drum(43, 22, 22, 27, ['#a0bfb7', '#528a84', '#335b61']);
        line([[21, 27], [21, 14], [43, 14], [43, 22]], edge, 8);
        line([[21, 27], [21, 14], [43, 14], [43, 22]], steel[0], 4);
        panel(31, 31, 13, 11, '#8eb8a9', '#546c60');
        break;
      case 'crude_oil':
      case 'petroleum_gas':
      case 'sulfuric_acid': {
        const colors = id === 'crude_oil' ? ['#a08364', '#392d25'] : id === 'petroleum_gas' ? ['#dab1e5', '#865985'] : ['#eded97', '#958c37'];
        flask(32, 33, 1, colors);
        break;
      }
      case 'basic_oil_processing':
        drum(22, 22, 29, 29, copper);
        flask(41, 31, .75, ['#dcb5e7', '#895886']);
        break;
      case 'plastic_bar':
        box(8, 33, 35, 10, 6, ['#dddcc8', '#abae97', '#696f69']);
        box(12, 22, 36, 10, 7, ['#ece8d1', '#b9bca6', '#73796c']);
        box(9, 12, 38, 10, 7, ['#eae2ca', '#b1b19d', '#73796c']);
        break;
      case 'sulfur': ore(['#e4d269', '#ad983b', '#645731'], '#eee88a'); break;
      case 'battery':
        for (const [x, y] of [[21, 22], [39, 17]]) {
          panel(x - 8, y, 16, 29, '#8eaa6b', '#365747', 4);
          oval(x, y, 8, 3.9, '#c7bf8f');
          panel(x - 3, y - 6, 6, 5, steel[0], steel[2]);
          line([[x - 4, y + 9], [x - 4, y + 24]], '#d3ce955d', 2);
        }
        break;
      case 'advanced_circuit':
        box(8, 18, 42, 12, 9, ['#c77968', '#8e4d49', '#523b40']);
        for (const x of [15, 22, 29, 36, 43]) {
          line([[x, 36], [x, 43]], '#d9af73', 2.2);
          line([[x + 6, 23], [x + 1, 28]], '#df9d6d', 1.3);
        }
        panel(21, 24, 22, 14, '#484955', '#252f3a');
        bolt(15, 32); bolt(47, 32);
        break;
      case 'inventory_bonus':
        box(10, 21, 39, 13, 19, timber);
        panel(25, 30, 16, 16, '#768f5d', '#3c594c');
        line([[29, 38], [37, 38]], '#edebbc', 2.6);
        line([[33, 34], [33, 42]], '#edebbc', 2.6);
        break;
      case 'inserter_capacity':
        arm(['#c3d894', '#729350', '#3b5739'], false);
        line([[42, 41], [56, 41]], '#eee4a0', 3);
        line([[49, 34], [49, 48]], '#eee4a0', 3);
        break;
      case 'pick':
        line([[14, 52], [41, 18]], edge, 9);
        line([[14, 52], [41, 18]], timber[0], 5.5);
        polygon([[10, 19], [25, 9], [42, 13], [56, 27], [43, 22], [28, 18]], steel[0]);
        break;
      case 'axe':
        line([[16, 55], [42, 15]], edge, 10);
        line([[16, 55], [42, 15]], timber[0], 6);
        polygon([[38, 10], [54, 13], [57, 22], [48, 35], [37, 27], [27, 24]], gradient(10, 35, '#c4d2d3', '#50636d'));
        line([[54, 17], [55, 22], [48, 32]], '#e0eaeb', 2);
        break;
      case 'power':
        polygon([[34, 5], [15, 34], [31, 34], [26, 59], [51, 26], [35, 26], [42, 5]], gradient(5, 59, '#fff0a8', '#d99942'), '#5b3526', 2.5);
        break;
      case 'heat':
        polygon([[18, 51], [13, 41], [19, 26], [24, 33], [29, 19], [34, 9], [38, 25], [44, 18], [52, 38], [49, 49], [39, 56], [28, 56]], gradient(9, 57, '#ffec9d', '#de5b37'));
        polygon([[28, 50], [23, 44], [33, 30], [35, 40], [41, 36], [44, 45], [39, 51]], '#ffe8ad', null);
        break;
      case 'keyboard':
        panel(4, 19, 56, 26, steel[0], steel[2], 4);
        for (const y of [23, 30]) for (let x = 9; x < 55; x += 8) panel(x, y, 5, 5, '#d0d6cb', '#667b82', .8);
        panel(17, 37, 30, 4, '#a7b3ae', '#748388', 1);
        break;
      default:
        box(11, 16, 36, 14, 21, gunmetal);
        line([[21, 32], [33, 27], [40, 32]], '#d0b779', 2);
    }
  }

  function sprite(id) {
    if (!cache.has(id)) {
      const canvas = document.createElement('canvas');
      canvas.width = canvas.height = size;
      const ctx = canvas.getContext('2d');
      ctx.scale(size / 64, size / 64);
      paint(ctx, id);
      cache.set(id, { canvas });
    }
    return cache.get(id);
  }

  function url(id) {
    const entry = sprite(id);
    if (!entry.url) entry.url = entry.canvas.toDataURL();
    return entry.url;
  }

  function element(id, className = '') {
    const image = document.createElement('img');
    image.className = 'item-icon ' + className;
    image.alt = '';
    image.draggable = false;
    image.dataset.item = id;
    image.src = url(id);
    return image;
  }

  function show(container, id) {
    const image = container.firstElementChild;
    if (image?.dataset.item === id) return;
    container.replaceChildren(...(id ? [element(id)] : []));
  }

  function draw(ctx, id, x, y, extent) {
    ctx.drawImage(sprite(id).canvas, x - extent / 2, y - extent / 2, extent, extent);
  }

  return { element, show, draw };
})();
