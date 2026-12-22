import { mkdirSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { deflateSync } from 'node:zlib';
import { join } from 'node:path';

// All art is drawn on an integer pixel grid; the PNGs contain no antialiasing.
const output = fileURLToPath(new URL('../public/assets/pixel/', import.meta.url));
mkdirSync(output, { recursive: true });
const assets = [];
const palette = {
  ink: '#131d29', dark: '#263340', steel: '#465160', light: '#6a7882',
  ember: '#9f372b', red: '#db4d2e', orange: '#f88b36', gold: '#ffce62', cream: '#fff1b5',
  forest: '#203c37', moss: '#355445', green: '#527750', leaf: '#83a75b', lime: '#b8d477',
};

function crc32(bytes) {
  let crc = 0xffffffff;
  for (const byte of bytes) {
    crc ^= byte;
    for (let bit = 0; bit < 8; bit++) crc = (crc >>> 1) ^ ((crc & 1) ? 0xedb88320 : 0);
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function chunk(type, data) {
  const name = Buffer.from(type);
  const size = Buffer.alloc(4);
  size.writeUInt32BE(data.length);
  const checksum = Buffer.alloc(4);
  checksum.writeUInt32BE(crc32(Buffer.concat([name, data])));
  return Buffer.concat([size, name, data, checksum]);
}

function png(image) {
  const header = Buffer.alloc(13);
  header.writeUInt32BE(image.width, 0);
  header.writeUInt32BE(image.height, 4);
  header[8] = 8;
  header[9] = 6;
  const rows = [];
  for (let y = 0; y < image.height; y++) {
    rows.push(Buffer.from([0]), image.pixels.subarray(y * image.width * 4, (y + 1) * image.width * 4));
  }
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk('IHDR', header), chunk('IDAT', deflateSync(Buffer.concat(rows))), chunk('IEND', Buffer.alloc(0)),
  ]);
}

class Pixels {
  constructor(width, height) {
    this.width = width;
    this.height = height;
    this.pixels = Buffer.alloc(width * height * 4);
  }

  dot(x, y, color) {
    x = Math.round(x);
    y = Math.round(y);
    if (x < 0 || y < 0 || x >= this.width || y >= this.height) return;
    const hex = color.replace('#', '');
    const i = (y * this.width + x) * 4;
    this.pixels[i] = parseInt(hex.slice(0, 2), 16);
    this.pixels[i + 1] = parseInt(hex.slice(2, 4), 16);
    this.pixels[i + 2] = parseInt(hex.slice(4, 6), 16);
    this.pixels[i + 3] = hex.length === 8 ? parseInt(hex.slice(6, 8), 16) : 255;
  }

  rect(x, y, width, height, color) {
    for (let row = y; row < y + height; row++) {
      for (let col = x; col < x + width; col++) this.dot(col, row, color);
    }
  }

  line(x0, y0, x1, y1, color) {
    let dx = Math.abs(x1 - x0), sx = x0 < x1 ? 1 : -1;
    let dy = -Math.abs(y1 - y0), sy = y0 < y1 ? 1 : -1;
    let error = dx + dy;
    while (true) {
      this.dot(x0, y0, color);
      if (x0 === x1 && y0 === y1) break;
      const next = error * 2;
      if (next >= dy) { error += dy; x0 += sx; }
      if (next <= dx) { error += dx; y0 += sy; }
    }
  }

  polygon(points, color) {
    const top = Math.min(...points.map((p) => p[1]));
    const bottom = Math.max(...points.map((p) => p[1]));
    for (let y = top; y <= bottom; y++) {
      const hits = [];
      for (let i = 0; i < points.length; i++) {
        const a = points[i], b = points[(i + 1) % points.length];
        if ((a[1] <= y && b[1] > y) || (b[1] <= y && a[1] > y)) {
          hits.push(a[0] + (y - a[1]) * (b[0] - a[0]) / (b[1] - a[1]));
        }
      }
      hits.sort((a, b) => a - b);
      for (let i = 0; i + 1 < hits.length; i += 2) {
        this.rect(Math.ceil(hits[i]), y, Math.floor(hits[i + 1]) - Math.ceil(hits[i]) + 1, 1, color);
      }
    }
  }

  ellipse(cx, cy, rx, ry, color) {
    for (let y = Math.floor(cy - ry); y <= cy + ry; y++) {
      for (let x = Math.floor(cx - rx); x <= cx + rx; x++) {
        if (((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 <= 1) this.dot(x, y, color);
      }
    }
  }

  save(name) {
    writeFileSync(join(output, `${name}.png`), png(this));
    assets.push({ name, image: this });
    return this;
  }
}

const p = palette;
// Compact 8/16-bit sprites: small canvases, 1px outlines, flat 3-tone shading.
const body = new Pixels(28, 34);
for (const side of [0, 1]) {
  const mx = (x) => (side ? 27 - x : x);
  body.polygon([[mx(6), 24], [mx(13), 24], [mx(13), 33], [mx(5), 33]], p.ink);
  body.polygon([[mx(7), 25], [mx(12), 25], [mx(12), 31], [mx(7), 31]], p.dark);
  body.rect(Math.min(mx(6), mx(12)), 32, 7, 1, p.steel);
  body.polygon([[mx(0), 14], [mx(4), 13], [mx(5), 27], [mx(1), 27]], p.ink);
  body.polygon([[mx(1), 16], [mx(4), 15], [mx(4), 25], [mx(2), 25]], p.dark);
  body.rect(Math.min(mx(1), mx(4)), 25, 4, 3, p.red);
  body.rect(Math.min(mx(2), mx(4)), 25, 3, 1, p.gold);
}
body.polygon([[5, 11], [22, 11], [26, 16], [22, 26], [5, 26], [1, 16]], p.ink);
body.polygon([[7, 12], [20, 12], [23, 16], [20, 24], [7, 24], [4, 16]], p.ember);
body.polygon([[10, 13], [17, 13], [19, 17], [17, 23], [10, 23], [8, 17]], p.orange);
body.rect(12, 14, 3, 8, p.gold);
body.line(9, 14, 11, 18, p.red);
body.line(18, 15, 16, 20, p.red);
body.rect(8, 24, 12, 2, p.dark);
body.polygon([[0, 11], [8, 10], [9, 15], [2, 16]], p.steel);
body.polygon([[19, 10], [27, 11], [25, 16], [18, 15]], p.steel);
body.line(1, 11, 7, 11, p.light);
body.line(20, 10, 26, 11, p.light);
body.polygon([[8, 1], [19, 1], [21, 5], [19, 11], [8, 11], [6, 5]], p.ink);
body.polygon([[9, 2], [18, 2], [19, 5], [17, 10], [10, 10], [8, 5]], p.dark);
body.rect(9, 5, 3, 2, p.gold);
body.rect(15, 5, 3, 2, p.gold);
body.rect(10, 5, 1, 1, p.cream);
body.rect(16, 5, 1, 1, p.cream);
body.rect(11, 9, 5, 1, p.ember);
body.save('heatblast-body');

for (let frame = 0; frame < 2; frame++) {
  const flame = new Pixels(16, 12);
  flame.polygon([[2, 11], [1, 6], [4, 7], [4, 2 + frame], [7, 6], [8, frame], [10, 5], [13, 3 - frame], [13, 8], [15, 6], [13, 11]], p.ember);
  flame.polygon([[4, 11], [3, 7], [6, 8], [8, 3 + frame], [10, 8], [12, 6], [11, 11]], p.red);
  flame.polygon([[5, 11], [6, 8], [8, 6 + frame], [10, 9], [10, 11]], p.orange);
  flame.rect(7, 9, 2, 3, p.gold);
  flame.save(`heatblast-flame-${frame ? 'b' : 'a'}`);
}

const brute = new Pixels(30, 26);
brute.polygon([[7, 17], [23, 17], [26, 25], [20, 25], [18, 23], [12, 23], [10, 25], [4, 25]], p.ink);
brute.polygon([[3, 10], [8, 6], [14, 3], [21, 6], [26, 8], [28, 14], [27, 20], [22, 22], [8, 22], [3, 19]], p.ink);
brute.polygon([[4, 11], [9, 7], [21, 7], [26, 10], [26, 18], [21, 21], [9, 21], [4, 18]], p.green);
brute.ellipse(15, 14, 9, 6, p.moss);
brute.ellipse(13, 12, 7, 4, p.leaf);
brute.polygon([[5, 10], [1, 6], [4, 2], [7, 6], [9, 7]], p.leaf);
brute.polygon([[21, 7], [25, 2], [28, 6], [26, 9]], p.leaf);
brute.polygon([[11, 5], [14, 0], [17, 5]], p.lime);
brute.rect(9, 11, 4, 3, '#dd8550');
brute.rect(17, 11, 4, 3, '#dd8550');
brute.rect(10, 11, 2, 2, '#ffdfa0');
brute.rect(18, 11, 2, 2, '#ffdfa0');
brute.rect(11, 17, 8, 2, p.ink);
brute.dot(12, 17, '#a5aa79');
brute.dot(17, 17, '#a5aa79');
brute.save('plant-brute');
const flash = new Pixels(30, 26);
for (let y = 0; y < 26; y++) {
  for (let x = 0; x < 30; x++) {
    if (brute.pixels[(y * 30 + x) * 4 + 3]) flash.dot(x, y, '#fff4cc');
  }
}
flash.save('plant-brute-flash');

// Tidehorn: an original squat, horned water brawler.
const tide = { navy: '#1c3f5c', teal: '#2f7f9a', aqua: '#5cc3d6', foam: '#d6f5f0', horn: '#e8c872' };
const tidehorn = new Pixels(30, 30);
for (const side of [0, 1]) {
  const mx = (x) => (side ? 29 - x : x);
  tidehorn.polygon([[mx(6), 24], [mx(13), 24], [mx(14), 29], [mx(5), 29]], p.ink);
  tidehorn.rect(Math.min(mx(7), mx(12)), 25, 6, 3, tide.navy);
  tidehorn.polygon([[mx(0), 15], [mx(5), 14], [mx(5), 25], [mx(0), 23]], p.ink);
  tidehorn.polygon([[mx(1), 16], [mx(4), 15], [mx(4), 23], [mx(1), 22]], tide.navy);
  tidehorn.rect(Math.min(mx(1), mx(4)), 21, 4, 3, tide.aqua);
  tidehorn.polygon([[mx(3), 5], [mx(0), 0], [mx(6), 2], [mx(8), 5]], p.ink);
  tidehorn.polygon([[mx(4), 5], [mx(2), 2], [mx(6), 3], [mx(7), 5]], tide.horn);
  tidehorn.rect(Math.min(mx(8), mx(10)), 12, 3, 3, tide.horn);
}
tidehorn.polygon([[4, 13], [25, 13], [28, 19], [24, 26], [5, 26], [1, 19]], p.ink);
tidehorn.polygon([[5, 14], [24, 14], [26, 19], [23, 24], [6, 24], [3, 19]], tide.teal);
tidehorn.polygon([[9, 16], [20, 16], [21, 20], [18, 24], [11, 24], [8, 20]], tide.foam);
tidehorn.line(10, 18, 19, 18, tide.aqua);
tidehorn.line(10, 21, 19, 21, tide.aqua);
tidehorn.polygon([[6, 4], [23, 4], [26, 9], [24, 15], [5, 15], [3, 9]], p.ink);
tidehorn.polygon([[7, 5], [22, 5], [24, 9], [22, 14], [7, 14], [5, 9]], tide.teal);
tidehorn.ellipse(14, 11, 6, 3, tide.aqua);
tidehorn.rect(8, 7, 4, 3, tide.foam);
tidehorn.rect(17, 7, 4, 3, tide.foam);
tidehorn.rect(10, 8, 2, 2, p.ink);
tidehorn.rect(17, 8, 2, 2, p.ink);
tidehorn.rect(11, 12, 7, 1, tide.navy);
tidehorn.rect(10, 13, 2, 3, tide.horn);
tidehorn.rect(17, 13, 2, 3, tide.horn);
tidehorn.save('tidehorn-body');

for (const [frame, name] of ['a', 'b'].entries()) {
  const crest = new Pixels(12, 9);
  crest.polygon([[2, 8], [1, 4 + frame], [4, 5], [6, frame], [8, 5], [11, 4 + frame], [10, 8]], tide.teal);
  crest.polygon([[4, 8], [4, 5], [6, 2 + frame], [8, 5], [8, 8]], tide.aqua);
  crest.rect(5, 6, 2, 3, tide.foam);
  crest.save(`tidehorn-crest-${name}`);
}

const bolt = new Pixels(14, 14);
bolt.ellipse(7, 7, 6, 6, tide.teal);
bolt.ellipse(7, 7, 5, 5, tide.aqua);
bolt.ellipse(8, 6, 3, 3, tide.foam);
bolt.dot(2, 3, tide.foam);
bolt.dot(11, 11, tide.navy);
bolt.save('water-bolt');

for (const name of ['heatblast-shadow', 'plant-brute-shadow']) {
  const shadow = new Pixels(30, 10);
  shadow.ellipse(15, 5, 14, 4, '#0e202a70');
  shadow.ellipse(15, 5, 10, 3, '#0e202a90');
  shadow.save(name);
}

const fireball = new Pixels(16, 16);
fireball.polygon([[1, 2], [8, 4], [13, 5], [15, 9], [13, 13], [8, 15], [4, 12], [3, 7]], p.ember);
fireball.polygon([[4, 4], [9, 6], [13, 6], [14, 10], [11, 13], [7, 13], [5, 10]], p.red);
fireball.ellipse(10, 9, 4, 4, p.orange);
fireball.ellipse(10, 9, 3, 3, p.gold);
fireball.rect(9, 7, 3, 3, p.cream);
fireball.dot(2, 10, p.gold);
fireball.dot(6, 1, p.orange);
fireball.save('fireball');

const charge = new Pixels(12, 12);
charge.polygon([[4, 0], [8, 0], [11, 4], [11, 8], [8, 11], [4, 11], [0, 8], [0, 4]], p.ink);
charge.polygon([[4, 1], [8, 1], [10, 4], [10, 8], [7, 10], [4, 10], [1, 7], [1, 4]], '#317c65');
charge.ellipse(6, 5, 4, 4, '#63c879');
charge.ellipse(5, 4, 3, 3, '#b8ed91');
charge.rect(4, 3, 3, 2, '#efffc3');
charge.line(4, 4, 7, 7, '#28745b');
charge.line(7, 4, 4, 7, '#28745b');
charge.save('omnitrix-charge');

const rock = new Pixels(38, 32);
rock.ellipse(19, 27, 18, 4, '#10232980');
rock.polygon([[2, 25], [3, 17], [9, 7], [20, 3], [30, 8], [35, 18], [36, 25], [28, 29], [10, 29]], p.ink);
rock.polygon([[4, 23], [5, 16], [11, 9], [21, 5], [29, 10], [33, 19], [32, 25], [24, 27], [10, 26]], '#4e6262');
rock.polygon([[5, 16], [11, 9], [21, 5], [29, 10], [24, 16], [14, 19]], '#7d8b7c');
rock.polygon([[14, 19], [24, 16], [29, 10], [32, 20], [25, 25], [17, 25]], '#5e7572');
rock.line(11, 9, 20, 6, '#acb49b');
rock.line(6, 17, 13, 19, '#93a28c');
rock.line(22, 7, 19, 12, '#4e6262');
rock.line(19, 12, 22, 16, '#4e6262');
rock.polygon([[7, 12], [11, 9], [14, 10], [12, 14], [8, 17], [5, 17]], '#4f7050');
rock.rect(8, 12, 3, 2, '#83a565');
rock.rect(10, 25, 7, 2, '#355445');
rock.save('arena-rock');

const crate = new Pixels(34, 32);
crate.ellipse(17, 28, 16, 3, '#10232980');
crate.polygon([[2, 9], [10, 2], [31, 2], [32, 25], [24, 30], [2, 27]], p.ink);
crate.polygon([[4, 10], [11, 4], [29, 4], [23, 10]], '#bb9464');
crate.polygon([[4, 12], [23, 12], [23, 28], [4, 26]], '#9b6846');
crate.polygon([[25, 12], [30, 7], [30, 24], [25, 27]], '#654b3d');
crate.rect(5, 13, 17, 2, '#dcac6c');
crate.rect(5, 23, 17, 2, '#c39259');
crate.rect(5, 14, 2, 9, '#c39259');
crate.rect(20, 14, 2, 9, '#c39259');
crate.line(9, 15, 9, 22, '#6b4b37');
crate.line(15, 15, 15, 22, '#6b4b37');
crate.line(6, 24, 21, 13, '#543f33');
crate.line(6, 23, 21, 12, '#e0af70');
crate.line(7, 24, 22, 13, '#c9955e');
crate.line(11, 5, 28, 5, '#e0b77b');
for (const [x, y] of [[5, 13], [21, 13], [5, 24], [21, 24]]) crate.dot(x, y, '#43483e');
crate.save('arena-crate');

const pillar = new Pixels(38, 58);
pillar.ellipse(19, 53, 18, 4, '#10232980');
pillar.polygon([[4, 48], [9, 44], [9, 11], [5, 10], [5, 4], [11, 1], [31, 1], [34, 6], [31, 11], [28, 12], [28, 44], [33, 47], [33, 53], [4, 53]], p.ink);
pillar.rect(10, 11, 18, 35, '#5a6e69');
pillar.rect(11, 11, 4, 34, '#95a38a');
pillar.rect(16, 11, 7, 35, '#788d7c');
pillar.rect(25, 11, 2, 34, '#3c5655');
pillar.rect(6, 5, 25, 5, '#81977f');
pillar.rect(9, 2, 21, 3, '#b0b99b');
pillar.rect(7, 5, 23, 1, '#d2ceaa');
pillar.rect(5, 47, 27, 5, '#687f71');
pillar.rect(9, 44, 19, 3, '#93a38b');
pillar.rect(6, 47, 24, 1, '#b0b99b');
pillar.line(21, 12, 18, 21, '#354e4b');
pillar.line(18, 21, 23, 26, '#354e4b');
pillar.line(23, 26, 19, 31, '#354e4b');
pillar.rect(16, 32, 7, 8, '#405f4e');
pillar.rect(17, 33, 2, 5, '#89b579');
pillar.rect(20, 33, 2, 5, '#89b579');
pillar.rect(18, 35, 3, 1, '#b5cf86');
pillar.line(9, 12, 8, 23, '#5c8553');
pillar.rect(6, 15, 3, 2, '#87a967');
pillar.rect(9, 21, 3, 2, '#719557');
pillar.rect(25, 45, 5, 3, '#50724f');
pillar.save('ruin-pillar');

let seed = 7311;
function random(max) {
  seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
  return seed % max;
}

for (let variant = 0; variant < 4; variant++) {
  const tile = new Pixels(32, 32);
  tile.rect(0, 0, 32, 32, '#304c46');
  for (let i = 0; i < 50; i++) {
    const x = random(32), y = random(32);
    tile.rect(x, y, 2 + random(3), 1 + random(2), ['#344f47', '#2d4943', '#365149'][random(3)]);
  }
  for (let i = 0; i < 5; i++) {
    const x = random(29), y = random(29);
    tile.line(x, y + 2, x + 1, y, '#40604d');
    tile.dot(x + 2, y + 2, '#263f3d');
  }
  tile.save(`ground-${variant}`);
}

const path = new Pixels(32, 32);
path.rect(0, 0, 32, 32, '#4b5d52');
for (let y = 0; y < 32; y += 16) {
  for (let x = -16 + (y ? 8 : 0); x < 32; x += 16) {
    path.rect(x, y, 15, 15, '#58695b');
    path.rect(x + 1, y + 1, 13, 1, '#6b7a64');
    path.rect(x, y + 13, 15, 2, '#3d524c');
    path.rect(x + 14, y, 1, 14, '#3d524c');
  }
}
path.line(19, 2, 17, 5, '#43584e');
path.line(17, 5, 21, 9, '#43584e');
path.rect(4, 26, 3, 1, '#7c876d');
path.rect(26, 14, 5, 3, '#3c5c46');
path.save('stone-path');

const grass = new Pixels(20, 14);
grass.ellipse(10, 12, 8, 1, '#213c3680');
for (const [x, h] of [[4, 5], [7, 9], [10, 7], [13, 11], [16, 5]]) {
  grass.line(x, 12, x - 2, 12 - h, '#223d38');
  grass.line(x + 1, 12, x, 12 - h + 2, '#55754d');
  grass.dot(x, 12 - h + 1, '#88a565');
}
grass.save('grass-tuft');

const flowers = new Pixels(20, 18);
for (const [x, y] of [[5, 7], [13, 3], [10, 12]]) {
  flowers.line(x, y + 2, x, y + 6, '#70905e');
  flowers.rect(x - 2, y, 5, 1, '#ab8c9b');
  flowers.rect(x, y - 2, 1, 5, '#ab8c9b');
  flowers.dot(x, y, '#f2dba1');
  flowers.dot(x - 1, y - 1, '#dab8b0');
}
flowers.save('wildflowers');

const pebbles = new Pixels(24, 14);
for (const [x, y, w] of [[2, 6, 4], [11, 9, 6], [18, 3, 3]]) {
  pebbles.rect(x, y + 1, w, 3, '#243d3b');
  pebbles.rect(x + 1, y, w - 1, 2, '#718576');
  pebbles.dot(x + 1, y, '#9ba68b');
}
pebbles.save('pebbles');

const wall = new Pixels(32, 24);
wall.rect(0, 0, 32, 24, '#1b3333');
for (let y = 0; y < 24; y += 8) {
  for (let x = y === 8 ? -8 : 0; x < 32; x += 16) {
    wall.rect(x + 1, y + 1, 14, 6, '#526e63');
    wall.rect(x + 1, y + 1, 14, 1, '#87987b');
    wall.rect(x + 2, y + 2, 12, 1, '#687f6b');
    wall.rect(x + 1, y + 6, 14, 1, '#344e49');
  }
}
wall.rect(22, 2, 6, 2, '#648853');
wall.rect(25, 4, 3, 3, '#456949');
wall.save('border-wall');

const sigil = new Pixels(128, 96);
sigil.ellipse(64, 48, 63, 43, '#213d38');
sigil.ellipse(64, 46, 63, 43, '#768669');
sigil.ellipse(64, 46, 61, 41, '#3e5c4b');
sigil.ellipse(64, 46, 54, 37, '#8c9675');
sigil.ellipse(64, 46, 52, 35, '#566d56');
sigil.ellipse(64, 46, 47, 31, '#425b4b');
sigil.polygon([[36, 24], [92, 24], [73, 46], [92, 68], [36, 68], [55, 46]], '#839d6e');
sigil.polygon([[42, 27], [86, 27], [69, 46], [86, 65], [42, 65], [59, 46]], '#536f4e');
for (let i = 0; i < 12; i++) {
  const angle = i * Math.PI / 6;
  const x = Math.round(64 + Math.cos(angle) * 57);
  const y = Math.round(46 + Math.sin(angle) * 38);
  sigil.rect(x - 1, y - 1, 3, 3, '#b1b48a');
}
sigil.line(24, 21, 34, 30, '#2c463d');
sigil.line(34, 30, 30, 39, '#2c463d');
sigil.line(99, 64, 90, 69, '#2c463d');
sigil.save('omnitrix-sigil');

const ringStyles = {
  fire: { outer: p.ember, mid: p.orange, inner: p.red, bright: p.gold, spike: p.orange, tip: p.cream, fill: '#cc69243c' },
  water: { outer: tide.navy, mid: tide.aqua, inner: tide.teal, bright: tide.foam, spike: tide.aqua, tip: tide.foam, fill: '#2f7f9a3c' },
};
for (const [kind, style] of Object.entries(ringStyles)) {
  for (let frame = 0; frame < 2; frame++) {
    const ring = new Pixels(128, 80);
    for (let y = 0; y < 80; y++) {
      for (let x = 0; x < 128; x++) {
        const distance = ((x - 64) / 62) ** 2 + ((y - 40) / 38) ** 2;
        if (distance > 0.75 && distance < 1.03) {
          ring.dot(x, y, distance > 0.97 ? style.outer : distance > 0.90 ? style.mid : style.inner);
        }
        if (distance > 0.87 && distance < 0.94) ring.dot(x, y, style.bright);
      }
    }
    for (let i = 0; i < 18; i++) {
      const angle = i * Math.PI / 9;
      const x = Math.round(64 + Math.cos(angle) * 58);
      const y = Math.round(40 + Math.sin(angle) * 35);
      const height = 3 + (i + frame) % 4;
      ring.polygon([[x - 2, y], [x - 1, y - height], [x + 1, y - 2], [x + 2, y - height - 2], [x + 3, y]], style.spike);
      ring.line(x, y - 2, x, y, style.tip);
    }
    ring.save(`${kind}-ring-${frame}`);
  }
}

const glyphs = {
  A: ['01110','10001','10001','11111','10001','10001','10001'],
  B: ['11110','10001','10001','11110','10001','10001','11110'],
  C: ['01111','10000','10000','10000','10000','10000','01111'],
  D: ['11110','10001','10001','10001','10001','10001','11110'],
  E: ['11111','10000','10000','11110','10000','10000','11111'],
  F: ['11111','10000','10000','11110','10000','10000','10000'],
  G: ['01111','10000','10000','10111','10001','10001','01111'],
  H: ['10001','10001','10001','11111','10001','10001','10001'],
  I: ['11111','00100','00100','00100','00100','00100','11111'],
  J: ['00111','00010','00010','00010','10010','10010','01100'],
  K: ['10001','10010','10100','11000','10100','10010','10001'],
  L: ['10000','10000','10000','10000','10000','10000','11111'],
  M: ['10001','11011','10101','10101','10001','10001','10001'],
  N: ['10001','11001','11001','10101','10011','10011','10001'],
  O: ['01110','10001','10001','10001','10001','10001','01110'],
  P: ['11110','10001','10001','11110','10000','10000','10000'],
  Q: ['01110','10001','10001','10001','10101','10010','01101'],
  R: ['11110','10001','10001','11110','10100','10010','10001'],
  S: ['01111','10000','10000','01110','00001','00001','11110'],
  T: ['11111','00100','00100','00100','00100','00100','00100'],
  U: ['10001','10001','10001','10001','10001','10001','01110'],
  V: ['10001','10001','10001','10001','10001','01010','00100'],
  W: ['10001','10001','10001','10101','10101','11011','10001'],
  X: ['10001','10001','01010','00100','01010','10001','10001'],
  Y: ['10001','10001','01010','00100','00100','00100','00100'],
  Z: ['11111','00001','00010','00100','01000','10000','11111'],
  0: ['01110','10001','10011','10101','11001','10001','01110'],
  1: ['00100','01100','00100','00100','00100','00100','01110'],
  2: ['01110','10001','00001','00010','00100','01000','11111'],
  3: ['11110','00001','00001','01110','00001','00001','11110'],
  4: ['00010','00110','01010','10010','11111','00010','00010'],
  5: ['11111','10000','10000','11110','00001','00001','11110'],
  6: ['01110','10000','10000','11110','10001','10001','01110'],
  7: ['11111','00001','00010','00100','01000','01000','01000'],
  8: ['01110','10001','10001','01110','10001','10001','01110'],
  9: ['01110','10001','10001','01111','00001','00001','01110'],
  ':': ['00000','00100','00100','00000','00100','00100','00000'],
  '/': ['00001','00001','00010','00100','01000','10000','10000'],
  '-': ['00000','00000','00000','11111','00000','00000','00000'],
  '+': ['00000','00100','00100','11111','00100','00100','00000'],
  '.': ['00000','00000','00000','00000','00000','00110','00110'],
  '[': ['01110','01000','01000','01000','01000','01000','01110'],
  ']': ['01110','00010','00010','00010','00010','00010','01110'],
  '!': ['00100','00100','00100','00100','00100','00000','00100'],
  '>': ['10000','01000','00100','00010','00100','01000','10000'],
  ' ': ['00000','00000','00000','00000','00000','00000','00000'],
};
const font = new Pixels(128, 32);
const chars = Object.keys(glyphs);
const xml = [];
for (let i = 0; i < chars.length; i++) {
  const x = (i % 16) * 8, y = Math.floor(i / 16) * 8;
  const char = chars[i];
  glyphs[char].forEach((row, gy) => [...row].forEach((bit, gx) => {
    if (bit === '1') font.dot(x + gx, y + gy, '#ffffff');
  }));
  xml.push(`<char id="${char.charCodeAt(0)}" x="${x}" y="${y}" width="5" height="7" xoffset="0" yoffset="0" xadvance="6" page="0" chnl="15"/>`);
}
font.save('pixel-font');
writeFileSync(join(output, 'pixel-font.xml'), `<?xml version="1.0"?><font><info face="OmniPixel" size="8"/><common lineHeight="10" base="7" scaleW="128" scaleH="32" pages="1"/><pages><page id="0" file="pixel-font.png"/></pages><chars count="${chars.length}">${xml.join('')}</chars></font>`);

const sheet = new Pixels(720, Math.ceil(assets.length / 5) * 112);
sheet.rect(0, 0, sheet.width, sheet.height, '#1b292c');
assets.forEach(({ image }, i) => {
  const left = (i % 5) * 144 + 8, top = Math.floor(i / 5) * 112 + 8;
  const scale = image.width <= 40 && image.height <= 50 ? 2 : 1;
  for (let y = 0; y < image.height; y++) {
    for (let x = 0; x < image.width; x++) {
      const rgba = image.pixels.subarray((y * image.width + x) * 4, (y * image.width + x) * 4 + 4);
      if (rgba[3]) sheet.rect(left + x * scale, top + y * scale, scale, scale, `#${rgba.toString('hex')}`);
    }
  }
});
writeFileSync(join(output, 'asset-sheet.png'), png(sheet));
console.log(`Generated ${assets.length} pixel-art textures, bitmap font and preview sheet in public\\assets\\pixel.`);
