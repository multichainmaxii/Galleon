/**
 * The counting-house scale: a brass balance on a 2D canvas. Coins pour from a
 * chute into the left pan, pile up under a small physics simulation, and tip
 * the beam against the brass weights on the right. No images, no WebGL.
 */

export type Metal = "gold" | "silver" | "bronze";
export type Pour = { gold: number; silver: number; bronze: number };

export type Scale = {
  /** Empty the pan and pour the purse again. */
  pour(): void;
  /** Skip the performance: the pan as it ends up, in one frame. */
  settle(): void;
  /** A finger in the pan. Coordinates are in CSS pixels from the canvas corner. */
  poke(x: number, y: number): void;
  destroy(): void;
};

type Coin = { metal: Metal; x: number; y: number; vx: number; vy: number; r: number; spin: number; turn: number; tilt: number; landed: boolean; still: number };

const VIEW_W = 520;
const VIEW_H = 300;
const PIVOT = { x: 260, y: 56 };
const ARM = 150;
const DROP = 104; // chain length, beam to pan rim
const PAN = 88; // half the pan's width
const BOWL = 24; // how deep the pan is
const EMPTY_TILT = 0.15;
const FULL_TILT = -0.13;
const SIZE: Record<Metal, number> = { gold: 7.2, silver: 5.8, bronze: 4.7 };
const FACE: Record<Metal, { hi: string; mid: string; lo: string; edge: string; letter: string }> = {
  gold: { hi: "#fff4c4", mid: "#e9b949", lo: "#8a5a12", edge: "#5d3b08", letter: "G" },
  silver: { hi: "#ffffff", mid: "#c5cad3", lo: "#646b78", edge: "#3d424c", letter: "S" },
  bronze: { hi: "#f6c79a", mid: "#b8733a", lo: "#5e3210", edge: "#3b1d07", letter: "K" },
};

function mint(metal: Metal, px: number): HTMLCanvasElement {
  const size = Math.ceil(px * 2 + 4);
  const sprite = document.createElement("canvas");
  sprite.width = sprite.height = size;
  const c = sprite.getContext("2d")!;
  const m = size / 2;
  const face = FACE[metal];
  const body = c.createRadialGradient(m - px * 0.35, m - px * 0.4, px * 0.1, m, m, px);
  body.addColorStop(0, face.hi);
  body.addColorStop(0.45, face.mid);
  body.addColorStop(1, face.lo);
  c.fillStyle = body;
  c.beginPath();
  c.arc(m, m, px, 0, Math.PI * 2);
  c.fill();
  c.lineWidth = Math.max(1, px * 0.14);
  c.strokeStyle = face.edge;
  c.stroke();
  c.beginPath();
  c.arc(m, m, px * 0.7, 0, Math.PI * 2);
  c.lineWidth = Math.max(0.6, px * 0.07);
  c.strokeStyle = "rgba(60,30,0,0.35)";
  c.stroke();
  c.font = `400 ${Math.round(px * 1.15)}px "Pirata One", Georgia, serif`;
  c.textAlign = "center";
  c.textBaseline = "middle";
  c.fillStyle = "rgba(60,30,0,0.55)";
  c.fillText(face.letter, m + px * 0.04, m + px * 0.12);
  c.fillStyle = "rgba(255,255,255,0.35)";
  c.fillText(face.letter, m - px * 0.03, m + px * 0.05);
  return sprite;
}

export function createScale(
  canvas: HTMLCanvasElement,
  purse: Pour,
  on: { land(metal: Metal, landed: Pour): void; done(): void; touch?(metal: Metal): void },
): Scale {
  const screen = canvas.getContext("2d")!;
  // Brass is drawn on a layer of its own, so that real metal can be laid over it before it reaches the screen.
  const layer = document.createElement("canvas");
  const layerCtx = layer.getContext("2d")!;
  let ctx = screen;
  let hammered: CanvasPattern | null = null;
  const painted: Partial<Record<Metal, HTMLImageElement>> = {};
  let width = 0;
  let height = 0;
  let unit = 1;
  let originX = 0;
  let originY = 0;
  let dpr = 1;
  let sprites: Record<Metal, HTMLCanvasElement> | null = null;

  const total = purse.gold + purse.silver + purse.bronze;
  let coins: Coin[] = [];
  let queue: Metal[] = [];
  let landed: Pour = { gold: 0, silver: 0, bronze: 0 };
  let pouring = false;
  let finished = false;
  let spawnClock = 0;
  let spawnEvery = 0.04;
  let tilt = EMPTY_TILT;
  let swing = 0;
  let sparkles: { x: number; y: number; life: number }[] = [];
  let frame = 0;
  let running = false;
  let alive = true;
  let last = 0;
  let quiet = 0;
  let clock = 0;
  let stirred = 0;

  const resize = () => {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    width = canvas.clientWidth;
    height = canvas.clientHeight;
    if (!width || !height) return;
    canvas.width = layer.width = Math.round(width * dpr);
    canvas.height = layer.height = Math.round(height * dpr);
    unit = Math.min(width / VIEW_W, height / VIEW_H);
    originX = (width - VIEW_W * unit) / 2;
    originY = (height - VIEW_H * unit) / 2;
    const scale = unit * dpr;
    sprites = { gold: mint("gold", SIZE.gold * scale), silver: mint("silver", SIZE.silver * scale), bronze: mint("bronze", SIZE.bronze * scale) };
    wake();
  };

  const target = () => {
    if (total === 0) return EMPTY_TILT;
    const share = (landed.gold + landed.silver + landed.bronze) / total;
    return EMPTY_TILT + (FULL_TILT - EMPTY_TILT) * (1 - Math.pow(1 - share, 1.6));
  };

  // Where the two pans hang, given the beam's tilt.
  const leftRim = () => ({ x: PIVOT.x - ARM * Math.cos(tilt), y: PIVOT.y - ARM * Math.sin(tilt) + DROP });
  const rightRim = () => ({ x: PIVOT.x + ARM * Math.cos(tilt), y: PIVOT.y + ARM * Math.sin(tilt) + DROP });

  // The bowl's inside, in the pan's own coordinates: zero at the rim, deepest in the middle.
  const floorAt = (x: number) => BOWL * (1 - (x / PAN) * (x / PAN));

  const order = () => {
    const list: Metal[] = [];
    let { gold, silver, bronze } = purse;
    // Mostly gold first, with the small change mixed through the tail.
    while (gold + silver + bronze > 0) {
      const left = gold + silver + bronze;
      const pick = Math.random() * left;
      if (gold > 0 && (pick < gold * 1.8 || silver + bronze === 0)) {
        list.push("gold");
        gold--;
      } else if (silver > 0 && (Math.random() < silver / (silver + bronze) || bronze === 0)) {
        list.push("silver");
        silver--;
      } else if (bronze > 0) {
        list.push("bronze");
        bronze--;
      }
    }
    return list;
  };

  const spawn = (metal: Metal) => {
    coins.push({
      metal,
      x: -PAN - 34 + Math.random() * 14,
      y: -126 + Math.random() * 10,
      vx: 120 + Math.random() * 70,
      vy: 30 + Math.random() * 40,
      r: SIZE[metal],
      spin: Math.random() * Math.PI * 2,
      turn: (Math.random() - 0.5) * 14,
      tilt: 0.62 + Math.random() * 0.38,
      landed: false,
      still: 0,
    });
  };

  const touchDown = (coin: Coin) => {
    if (coin.landed) return;
    coin.landed = true;
    landed = { ...landed, [coin.metal]: landed[coin.metal] + 1 };
    swing -= 0.012 + coin.r * 0.0012;
    const rim = leftRim();
    sparkles.push({ x: rim.x + coin.x, y: rim.y + coin.y - coin.r, life: 0.35 });
    on.land(coin.metal, landed);
  };

  const step = (dt: number) => {
    for (const coin of coins) {
      coin.vy += 1500 * dt;
      coin.x += coin.vx * dt;
      coin.y += coin.vy * dt;
      coin.spin += coin.turn * dt;
    }
    for (let pass = 0; pass < 4; pass++) {
      for (let i = 0; i < coins.length; i++) {
        const a = coins[i];
        // The bowl's sides, and above them the slope a heap can stand at.
        const edge = PAN - a.r;
        if (a.landed) {
          const limit = Math.max(6, edge - Math.max(0, -a.y - 4) * 0.62);
          if (a.x > limit) {
            a.x -= Math.min(1.2, a.x - limit);
            if (a.vx > 0) a.vx *= -0.2;
          } else if (a.x < -limit) {
            a.x += Math.min(1.2, -limit - a.x);
            if (a.vx < 0) a.vx *= -0.2;
          }
        } else if (a.x > edge) {
          a.x = edge;
          if (a.vx > 0) a.vx *= -0.3;
        } else if (a.x < -edge && a.x > -edge - 16 && a.y > -14) {
          a.x = -edge;
          if (a.vx < 0) a.vx *= -0.3;
        }
        const floor = floorAt(Math.max(-PAN, Math.min(PAN, a.x))) - a.r;
        if (a.y > floor && Math.abs(a.x) <= PAN) {
          a.y = floor;
          if (a.vy > 0) a.vy *= -0.18;
          a.vx = a.vx * 0.82 - (a.x / PAN) * 22;
          a.turn *= 0.7;
          touchDown(a);
        }
        for (let j = i + 1; j < coins.length; j++) {
          const b = coins[j];
          const dx = b.x - a.x;
          const dy = b.y - a.y;
          const reach = a.r + b.r;
          const gap = dx * dx + dy * dy;
          if (gap >= reach * reach || gap === 0) continue;
          const distance = Math.sqrt(gap);
          const nx = dx / distance;
          const ny = dy / distance;
          const overlap = (reach - distance) / 2;
          a.x -= nx * overlap;
          a.y -= ny * overlap;
          b.x += nx * overlap;
          b.y += ny * overlap;
          const closing = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny;
          if (closing < 0) {
            const push = closing * 0.56;
            a.vx += nx * push;
            a.vy += ny * push;
            b.vx -= nx * push;
            b.vy -= ny * push;
          }
          if (a.landed && !b.landed) touchDown(b);
          else if (b.landed && !a.landed) touchDown(a);
          if (a.landed && b.landed) {
            a.turn *= 0.8;
            b.turn *= 0.8;
          }
        }
      }
    }
    for (const coin of coins) {
      if (!coin.landed) continue;
      coin.vx *= 0.9;
      coin.vy *= 0.96;
      coin.still = Math.abs(coin.vx) + Math.abs(coin.vy) < 14 ? coin.still + dt : 0;
    }
    // Anything that somehow missed the pan is quietly forgotten.
    coins = coins.filter((coin) => {
      if (coin.y < 220) return true;
      touchDown(coin);
      return false;
    });
  };

  const advance = (dt: number) => {
    if (pouring) {
      spawnClock += dt;
      while (queue.length && spawnClock >= spawnEvery) {
        spawnClock -= spawnEvery;
        spawn(queue.shift()!);
      }
    }
    step(dt / 2);
    step(dt / 2);
    swing += ((target() - tilt) * 46 - swing * 5.5) * dt;
    tilt += swing * dt;
    const at = landed.gold + landed.silver + landed.bronze;
    if (pouring && !queue.length && at >= total) {
      pouring = false;
      finished = true;
      stirred = clock;
      on.done();
    }
  };

  const brass = (x0: number, x1: number) => {
    const g = ctx.createLinearGradient(x0, 0, x1, 0);
    g.addColorStop(0, "#5a3c12");
    g.addColorStop(0.3, "#f3d489");
    g.addColorStop(0.55, "#c9973f");
    g.addColorStop(1, "#4a300d");
    return g;
  };

  const pan = (rim: { x: number; y: number }, front: boolean) => {
    if (!front) {
      // The far lip and the dark inside.
      ctx.fillStyle = "#1c1208";
      ctx.beginPath();
      ctx.ellipse(rim.x, rim.y, PAN + 5, 8, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = "#8f6626";
      ctx.lineWidth = 1.6;
      ctx.stroke();
      return;
    }
    const metal = ctx.createLinearGradient(rim.x - PAN, rim.y, rim.x + PAN, rim.y + BOWL);
    metal.addColorStop(0, "#6b4614");
    metal.addColorStop(0.28, "#f0cd7c");
    metal.addColorStop(0.6, "#b98632");
    metal.addColorStop(1, "#4a300d");
    ctx.fillStyle = metal;
    ctx.beginPath();
    ctx.moveTo(rim.x - PAN - 5, rim.y);
    ctx.quadraticCurveTo(rim.x, rim.y + (BOWL + 9) * 2, rim.x + PAN + 5, rim.y);
    ctx.ellipse(rim.x, rim.y, PAN + 5, 8, 0, 0, Math.PI, false);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = "#fff1c2";
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.ellipse(rim.x, rim.y, PAN + 5, 8, 0, 0.12, Math.PI - 0.12, false);
    ctx.stroke();
  };

  const chains = (end: { x: number; y: number }, rim: { x: number; y: number }) => {
    ctx.strokeStyle = "#c9973f";
    ctx.lineWidth = 1.5;
    ctx.setLineDash([3.5, 2.5]);
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(end.x, end.y);
      ctx.lineTo(rim.x + side * (PAN + 3), rim.y);
      ctx.stroke();
    }
    ctx.setLineDash([]);
  };

  const frame0 = (target: CanvasRenderingContext2D) => {
    target.setTransform(dpr, 0, 0, dpr, 0, 0);
    target.clearRect(0, 0, width, height);
    target.translate(originX, originY);
    target.scale(unit, unit);
  };
  const beginBrass = () => {
    ctx = layerCtx;
    frame0(ctx);
  };
  const endBrass = () => {
    if (hammered) {
      layerCtx.save();
      layerCtx.setTransform(1, 0, 0, 1, 0, 0);
      layerCtx.globalCompositeOperation = "source-atop";
      layerCtx.globalAlpha = 0.5;
      layerCtx.fillStyle = hammered;
      layerCtx.fillRect(0, 0, layer.width, layer.height);
      layerCtx.restore();
    }
    ctx = screen;
    screen.save();
    screen.setTransform(1, 0, 0, 1, 0, 0);
    screen.drawImage(layer, 0, 0);
    screen.restore();
  };

  const render = (dt: number) => {
    if (!sprites) return;
    ctx = screen;
    frame0(ctx);

    const left = leftRim();
    const right = rightRim();
    const leftEnd = { x: left.x, y: left.y - DROP };
    const rightEnd = { x: right.x, y: right.y - DROP };

    // Lamplight behind the scale.
    const halo = ctx.createRadialGradient(PIVOT.x, 150, 10, PIVOT.x, 150, 250);
    halo.addColorStop(0, "rgba(240,180,80,0.16)");
    halo.addColorStop(1, "rgba(240,180,80,0)");
    ctx.fillStyle = halo;
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);

    beginBrass();
    // The chute the clerk tips the purse down.
    ctx.fillStyle = brass(0, 90);
    ctx.beginPath();
    ctx.moveTo(-30, -12);
    ctx.lineTo(left.x - PAN - 22, left.y - 138);
    ctx.lineTo(left.x - PAN - 30, left.y - 122);
    ctx.lineTo(-30, 14);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = "#3d280a";
    ctx.lineWidth = 1.2;
    ctx.stroke();

    // Base and pillar.
    ctx.fillStyle = brass(190, 330);
    ctx.beginPath();
    ctx.moveTo(196, 292);
    ctx.lineTo(324, 292);
    ctx.lineTo(312, 278);
    ctx.lineTo(208, 278);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(222, 278);
    ctx.quadraticCurveTo(254, 268, 253, 238);
    ctx.lineTo(267, 238);
    ctx.quadraticCurveTo(266, 268, 298, 278);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = brass(252, 268);
    ctx.fillRect(254, PIVOT.y + 6, 12, 236 - PIVOT.y);
    for (const y of [PIVOT.y + 22, 150, 232]) {
      ctx.beginPath();
      ctx.ellipse(260, y, 10, 4, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    // The needle and its dial.
    ctx.strokeStyle = "rgba(240,205,124,0.55)";
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.arc(PIVOT.x, PIVOT.y, 46, Math.PI / 2 - 0.5, Math.PI / 2 + 0.5);
    ctx.stroke();
    ctx.save();
    ctx.translate(PIVOT.x, PIVOT.y);
    ctx.rotate(tilt * 2.6);
    ctx.fillStyle = "#f0cd7c";
    ctx.beginPath();
    ctx.moveTo(-2.4, 0);
    ctx.lineTo(0, 50);
    ctx.lineTo(2.4, 0);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    pan(left, false);
    pan(right, false);
    chains(leftEnd, left);
    chains(rightEnd, right);

    // The brass weights the purse is weighed against.
    for (const [dx, w, h] of [
      [-30, 30, 34],
      [6, 24, 26],
      [34, 16, 18],
    ]) {
      const x = right.x + dx;
      const y = right.y + 10;
      ctx.fillStyle = brass(x - w / 2, x + w / 2);
      ctx.fillRect(x - w / 2, y - h, w, h);
      ctx.beginPath();
      ctx.ellipse(x, y - h, w / 2, 3.5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillRect(x - 3, y - h - 8, 6, 6);
      ctx.beginPath();
      ctx.arc(x, y - h - 9, 4.5, 0, Math.PI * 2);
      ctx.fill();
    }

    endBrass();

    // Coins: in the pan's own frame, so they ride down with it.
    for (const coin of coins) {
      const flip = coin.landed ? coin.tilt : 0.25 + 0.75 * Math.abs(Math.cos(coin.spin * 1.7));
      const art = painted[coin.metal];
      ctx.save();
      ctx.translate(left.x + coin.x, left.y + coin.y);
      ctx.rotate(coin.spin);
      ctx.scale(1, flip);
      if (art) {
        const half = coin.r * 1.12;
        ctx.drawImage(art, -half, -half, half * 2, half * 2);
      } else {
        const sprite = sprites[coin.metal];
        ctx.drawImage(sprite, -coin.r - 2 / (unit * dpr), -coin.r - 2 / (unit * dpr), sprite.width / (unit * dpr), sprite.height / (unit * dpr));
      }
      ctx.restore();
    }

    beginBrass();
    pan(left, true);
    pan(right, true);

    // The beam, across the top.
    ctx.save();
    ctx.translate(PIVOT.x, PIVOT.y);
    ctx.rotate(tilt);
    const beam = ctx.createLinearGradient(0, -6, 0, 6);
    beam.addColorStop(0, "#fff1c2");
    beam.addColorStop(0.4, "#c9973f");
    beam.addColorStop(1, "#5a3c12");
    ctx.fillStyle = beam;
    ctx.beginPath();
    ctx.moveTo(-ARM - 6, -3);
    ctx.quadraticCurveTo(0, -13, ARM + 6, -3);
    ctx.lineTo(ARM + 6, 3);
    ctx.quadraticCurveTo(0, 6, -ARM - 6, 3);
    ctx.closePath();
    ctx.fill();
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.arc(side * ARM, 0, 5, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
    ctx.fillStyle = "#f0cd7c";
    ctx.beginPath();
    ctx.arc(PIVOT.x, PIVOT.y, 8, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(PIVOT.x - 5, PIVOT.y - 8);
    ctx.lineTo(PIVOT.x, PIVOT.y - 26);
    ctx.lineTo(PIVOT.x + 5, PIVOT.y - 8);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = "#5a3c12";
    ctx.beginPath();
    ctx.arc(PIVOT.x, PIVOT.y, 3, 0, Math.PI * 2);
    ctx.fill();

    endBrass();

    // Glints where coins strike.
    if (sparkles.length) {
      ctx.globalCompositeOperation = "lighter";
      sparkles = sparkles.filter((sparkle) => {
        sparkle.life -= dt;
        if (sparkle.life <= 0) return false;
        const size = 9 * (sparkle.life / 0.35);
        ctx.strokeStyle = `rgba(255,236,170,${sparkle.life * 2.4})`;
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(sparkle.x - size, sparkle.y);
        ctx.lineTo(sparkle.x + size, sparkle.y);
        ctx.moveTo(sparkle.x, sparkle.y - size);
        ctx.lineTo(sparkle.x, sparkle.y + size);
        ctx.stroke();
        return true;
      });
      ctx.globalCompositeOperation = "source-over";
    }
  };

  const loop = (now: number) => {
    if (!alive) return;
    const dt = Math.min(0.033, (now - last) / 1000 || 0.016);
    last = now;
    clock += dt;
    advance(dt);
    render(dt);
    // Once everything has come to rest, stop drawing until something moves again.
    const rested = coins.every((coin) => coin.landed && coin.still > 0.4) || clock - stirred > 4;
    const calm = !pouring && !sparkles.length && Math.abs(swing) < 0.004 && Math.abs(target() - tilt) < 0.002 && rested;
    quiet = calm ? quiet + dt : 0;
    if (quiet > 0.5) {
      running = false;
      return;
    }
    frame = requestAnimationFrame(loop);
  };

  const wake = () => {
    quiet = 0;
    if (running || !alive) return;
    running = true;
    last = performance.now();
    frame = requestAnimationFrame(loop);
  };

  const begin = () => {
    coins = [];
    landed = { gold: 0, silver: 0, bronze: 0 };
    queue = order();
    spawnClock = 0;
    // A small purse is counted out slowly; a large one comes in a rush, but never takes long.
    spawnEvery = Math.max(0.018, Math.min(0.09, 2.3 / Math.max(1, total)));
    finished = false;
    pouring = true;
  };

  // Painted coin and hammered metal, cut from the bank's own artwork. Until they arrive, the drawn ones stand in.
  const fetchArt = (name: string, ready: (image: HTMLImageElement) => void) => {
    const image = new Image();
    image.decoding = "async";
    image.onload = () => {
      if (!alive) return;
      ready(image);
      if (running) return;
      render(0);
    };
    image.src = `/art/${name}.webp`;
  };
  for (const metal of ["gold", "silver", "bronze"] as const) fetchArt(`coin-${metal}-s`, (image) => (painted[metal] = image));
  fetchArt("brass", (image) => (hammered = screen.createPattern(image, "repeat")));

  resize();
  const watcher = new ResizeObserver(resize);
  watcher.observe(canvas);

  return {
    pour() {
      begin();
      if (total === 0) {
        pouring = false;
        finished = true;
        on.done();
      }
      wake();
    },
    settle() {
      begin();
      for (let i = 0; i < 900 && (pouring || i < 240); i++) advance(1 / 60);
      for (let i = 0; i < 200; i++) advance(1 / 60);
      tilt = target();
      swing = 0;
      sparkles = [];
      if (!finished) {
        finished = true;
        pouring = false;
        on.done();
      }
      render(0);
    },
    poke(x, y) {
      const rim = leftRim();
      const px = (x - originX) / unit - rim.x;
      const py = (y - originY) / unit - rim.y;
      let nearest: Coin | undefined;
      for (const coin of coins) {
        const dx = coin.x - px;
        const dy = coin.y - py;
        const distance = Math.hypot(dx, dy);
        if (distance > 46) continue;
        const force = (1 - distance / 46) * 260;
        coin.vx += (dx / (distance || 1)) * force;
        coin.vy += (dy / (distance || 1)) * force - 150;
        coin.turn = (Math.random() - 0.5) * 10;
        coin.still = 0;
        if (!nearest) nearest = coin;
      }
      swing += (px < 0 ? -1 : 1) * 0.05;
      if (nearest) on.touch?.(nearest.metal);
      stirred = clock;
      wake();
    },
    destroy() {
      alive = false;
      cancelAnimationFrame(frame);
      watcher.disconnect();
    },
  };
}
