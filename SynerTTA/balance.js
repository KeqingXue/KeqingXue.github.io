"use strict";

// The beam pivots around a fixed axle. The two suspended pans stay horizontal.
function createBalance(canvas, leftLabel, rightLabel) {
  const ctx = canvas.getContext("2d");
  const width = 760;
  const height = 480;
  const axle = { x: 380, y: 116 };
  const arm = 228;
  const panDrop = 168;
  const tau = 2 * Math.PI;
  const cyan = { light:"#b2f3ff", edge:"#58d8ff", deep:"#2079fd" };
  const violet = { light:"#edceff", edge:"#c184ff", deep:"#7941ff" };
  let angle = 0;
  let velocity = 0;
  let time = 0;
  let scale = 1;

  function gradient(x1, y1, x2, y2, stops) {
    const color = ctx.createLinearGradient(x1, y1, x2, y2);
    stops.forEach(([offset, value]) => color.addColorStop(offset, value));
    return color;
  }
  function oval(x, y, rx, ry, fill, stroke, lineWidth = 1) {
    ctx.beginPath();
    ctx.ellipse(x, y, rx, ry, 0, 0, tau);
    if (fill) { ctx.fillStyle = fill; ctx.fill(); }
    if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = lineWidth; ctx.stroke(); }
  }
  function shape(d, fill, stroke, lineWidth = 1) {
    const path = new Path2D(d);
    if (fill) { ctx.fillStyle = fill; ctx.fill(path); }
    if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = lineWidth; ctx.stroke(path); }
  }
  function glow(x, y, rx, ry, color) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(rx, ry);
    const light = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
    light.addColorStop(0, color);
    light.addColorStop(1, "transparent");
    ctx.fillStyle = light;
    ctx.fillRect(-1, -1, 2, 2);
    ctx.restore();
  }
  const metal = [
    [0,"#304363"],[.08,"#8da6d3"],[.18,"#dae5ff"],[.26,"#8497c5"],
    [.39,"#364266"],[.58,"#10172c"],[.75,"#3b3f68"],[.89,"#b1abe6"],[1,"#464870"]
  ];
  const particleSeeds = Array.from({length:360}, () => ({
    x: Math.random() * width,
    y: Math.random() * 390 + 8,
    phase: Math.random() * tau,
    speed: .35 + .5 * Math.random(),
    radius: .3 + Math.random() ** 3 * 1.35
  }));

  function drawStand() {
    ctx.save();
    ctx.translate(axle.x, 0);
    // The faint projection on the ground separates the pedestal from the controls.
    glow(0, 418, 206, 31, "#5662ed59");
    for (let i = 0; i < 3; i++) {
      oval(0, 415, 114 + 22 * i, 17 + i * 5, null, ["#8095fc5c","#7890ff31","#8798ff18"][i]);
    }
    const baseMetal = gradient(-94, 0, 94, 0, metal);
    shape("M-94 405 L-94 414 C-93 433 93 433 94 414 L94 405Z", baseMetal, "#6676ad");
    oval(0, 406, 94, 14.5, "#141b35", "#adbdf4", 1.3);
    oval(0, 406, 89, 12, "#202944", "#6475bd");
    oval(0, 404, 80, 9.5, "#111831", "#576990");
    shape("M-93 411C-85 429 85 429 93 411", null, "#a3bcff", 1.3);
    glow(0, 411, 89, 13, "#6591ff4a");
    const shaft = gradient(-16, 0, 16, 0, metal);
    shape("M-8 126 C-8 268 -9 339 -19 376 Q-22 391 -49 397 Q-62 400 -60 404 Q0 418 60 404 Q62 400 49 397 Q22 391 19 376 C9 339 8 268 8 126Z", shaft, "#819aca", 1.1);
    shape("M-6 136 C-6 312 -9 367 -19 386 Q-24 395 -40 401", null, "#daedff", 1.2);
    shape("M7 137 C7 312 9 367 19 386 Q24 395 40 401", null, "#a599df", 1.2);
    shape("M-63 399 Q-28 389 -19 370 C-8 318 -11 237 -9 151 L-2 151 Q-2 344 -10 377 Q-15 398 -63 406Z", "#92b3fb26");
    oval(0, 403, 61, 7, null, "#b2c9ff94", 1.4);
    for (const y of [153, 362, 367]) {
      const radius = y < 200 ? 12 : 20;
      oval(0, y, radius, 3, gradient(-radius,0,radius,0,metal), "#b4c9fa82");
    }
    // A fixed graduated arc makes even small corrections in tilt legible.
    ctx.translate(0, axle.y);
    const arc = .86;
    ctx.strokeStyle = "#94a9f14d";
    ctx.beginPath();
    ctx.arc(0, 0, 87, -Math.PI / 2 - arc, -Math.PI / 2 + arc);
    ctx.stroke();
    for (let i = -14; i <= 14; i++) {
      ctx.save();
      ctx.rotate(i * .06);
      const tick = i % 5 === 0 ? 12 : 5;
      ctx.fillStyle = i === 0 ? "#edf5ff" : "#aabaff80";
      ctx.fillRect(-.8, -87, 1.6, tick);
      ctx.restore();
    }
    ctx.restore();
  }

  function drawBeam() {
    ctx.save();
    ctx.translate(axle.x, axle.y);
    ctx.rotate(angle);
    const sheen = gradient(0,-10,0,10,[
      [0,"#4f6595"],[.21,"#b8c8f5"],[.35,"#f1f7ff"],[.44,"#7d90bf"],
      [.55,"#38466b"],[.73,"#121832"],[.92,"#3d4875"],[1,"#a7a9dc"]
    ]);
    for (const side of [-1,1]) {
      ctx.save();
      ctx.scale(side,1);
      const tint = side < 0 ? cyan : violet;
      shape("M0 -14 C58 -9 129 -4 196 -6 Q216 -7 228 -5 L228 5 Q197 2 156 6 L0 14Z", sheen, "#b9ccf0", 1.1);
      shape("M12 4 L215 0", null, tint.edge + "b7", 1.25);
      shape("M15 -10 Q143 -2 216 -5", null, "#e3eaffbd", 1.15);
      for (let i = 1; i <= 14; i++) {
        ctx.fillStyle = "#0d142e82";
        ctx.fillRect(23 + i * 12, -4, 1, i % 3 ? 3 : 6);
      }
      ctx.restore();
    }
    shape("M-6 -12 L0 -82 L6 -12Z", "#cddeff", "#c2d1fe");
    shape("M0 -76 L0 -12 L5 -12Z", "#424675");
    glow(0,-78,12,12,"#bacdff91");
    oval(0,-78,2.3,2.3,"#f7fbff");
    const hub = gradient(-22,-19,22,22,metal);
    oval(0,0,28,28,hub,"#cbdcff",1.2);
    oval(0,0,23,23,"#121b35","#46527e",2);
    oval(0,0,18,18,"#222947","#bcc5ff",1.3);
    oval(0,0,14,14,gradient(-10,-10,10,10,metal),"#12182d",1.4);
    oval(0,0,7,7,"#172442","#cedaff",1.2);
    glow(0,0,20,20,"#7cb7ffc4");
    oval(0,0,3,3,"#fff");
    ctx.restore();
  }

  // A regular spherical lattice represents retention. The other surface changes
  // shape as it rotates, illustrating the model's ability to follow new evidence.
  function drawCloud(tint, weight, fluid) {
    const radius = 39 + 16 * weight;
    const turn = time * (fluid ? .56 : -.22);
    const tilt = fluid ? .44 : -.37;
    const sinTilt = Math.sin(tilt);
    const cosTilt = Math.cos(tilt);
    ctx.save();
    ctx.translate(0, -radius - 6);
    glow(0, 0, 118, 112, tint.deep + "70");
    glow(0, 0, radius * 1.26, radius * 1.2, tint.edge + "45");
    ctx.globalCompositeOperation = "lighter";
    const rows = 32;
    const columns = 76;
    for (let i = 1; i < rows; i++) {
      const latitude = Math.PI * (i / rows - .5);
      const band = Math.cos(latitude);
      const level = Math.sin(latitude);
      const wave = time * 1.08 + latitude * 3;
      ctx.beginPath();
      for (let j = 0; j <= columns; j++) {
        const longitude = j / columns * tau + turn;
        const ripple = fluid ? .20 * Math.sin(wave + longitude * 3) * band + .08 * Math.sin(latitude * 5 - time) : 0;
        const size = radius * (1 + ripple);
        const x = size * band * Math.cos(longitude);
        const z = size * band * Math.sin(longitude);
        const vertical = level * cosTilt + band * Math.sin(longitude) * sinTilt;
        const y = radius * vertical * (1 + ripple * (1 - vertical ** 2));
        const depth = (z * cosTilt - size * level * sinTilt) / radius;
        if (j === 0) ctx.moveTo(x,y);
        else ctx.lineTo(x,y);
        if (j === columns) continue;
        const dot = .85 + .42 * (1 + depth) + ((j + i * 3) % 16 === 0 ? .76 : 0);
        ctx.fillStyle = depth > .4 ? tint.light : tint.edge;
        ctx.globalAlpha = .46 + depth * .29 + .16 * Math.cos(j * 3 + wave);
        ctx.fillRect(x - dot / 2, y - dot / 2, dot, dot);
      }
      ctx.globalAlpha = fluid ? .38 : .26;
      ctx.lineWidth = .8;
      ctx.strokeStyle = tint.edge;
      ctx.stroke();
    }
    ctx.rotate(fluid ? .36 : -.4);
    for (let ring = 0; ring < 3; ring++) {
      ctx.rotate(.083);
      ctx.globalAlpha = .65 - ring * .16;
      oval(0,0,radius * 1.21 + ring * 5, radius * .32 + ring * 2, null,tint.edge,.9);
    }
    ctx.restore();
  }

  function drawPan(side, weight, label) {
    const x = axle.x + side * arm * Math.cos(angle);
    const y = axle.y + side * arm * Math.sin(angle);
    const tint = side < 0 ? cyan : violet;
    label.style.left = (100 * x / width) + "%";
    label.style.top = (100 * (y + panDrop + 54) / height) + "%";
    ctx.save();
    ctx.translate(x, y);
    glow(0,0,22,22,tint.deep + "86");
    oval(0,0,10,10,gradient(-7,-7,7,7,metal),tint.light);
    oval(0,0,5,5,"#0c1735",tint.edge);
    oval(0,0,2,2,tint.light);
    oval(0,12,4,6,null,"#acb6da",1.6);
    ctx.translate(0,panDrop);
    const strands = gradient(-102,0,102,0,[[0,tint.edge],[.32,"#e8edff"],[.55,"#9eacd9"],[1,tint.edge]]);
    shape("M-101 0L0 -151L101 0",null,strands,1.85);
    shape("M-80 -6L0 -151L80 -6",null,tint.edge+"7d",.85);
    glow(0,0,135,38,tint.deep+"71");
    oval(0,0,107,13,"#121d3b",tint.edge,1.7);
    oval(0,0,99,10,tint.deep+"4c",tint.light+"aa",1);
    glow(0,0,88,12,tint.edge+"c9");
    drawCloud(tint,weight,side > 0);
    const bowl = gradient(0,0,0,38,[
      [0,tint.edge],[.12,"#b4ccf3"],[.33,"#39496b"],[.5,"#141932"],[.9,tint.deep+"68"],[1,tint.light]
    ]);
    shape("M-107 0 C-68 18 68 18 107 0 C78 47 -78 47 -107 0Z",bowl,tint.edge,1.6);
    shape("M-106 1 C-72 22 72 22 106 1",null,tint.light,1.65);
    shape("M-82 18 Q0 42 82 18",null,tint.edge+"88",1);
    glow(0,9,103,9,tint.edge+"6f");
    for (const px of [-101,101]) {
      oval(px,0,3.1,3.1,tint.light);
      glow(px,0,12,12,tint.edge+"b3");
    }
    ctx.restore();
  }

  function draw(reliability) {
    ctx.setTransform(scale,0,0,scale,0,0);
    ctx.clearRect(0,0,width,height);
    for (const star of particleSeeds) {
      const t = star.phase + time * star.speed;
      ctx.globalAlpha = .16 + .38 * (.5 + .5 * Math.sin(t));
      ctx.fillStyle = star.x < axle.x ? cyan.edge : violet.edge;
      ctx.fillRect(star.x + 4 * Math.cos(t),star.y + 6 * Math.sin(t),star.radius,star.radius);
    }
    ctx.globalAlpha = 1;
    drawStand();
    drawBeam();
    drawPan(-1,1 - reliability,leftLabel);
    drawPan(1,reliability,rightLabel);
  }
  function resize(reliability) {
    scale = Math.min(2.5, canvas.clientWidth * Math.max(1.6, window.devicePixelRatio) / width);
    canvas.width = Math.round(width * scale);
    canvas.height = Math.round(height * scale);
    draw(reliability);
  }
  function step(reliability, dt, instant = false) {
    const target = (reliability - .5) * .49;
    time += dt;
    if (instant) {
      angle = target;
      velocity = 0;
    } else {
      // Damped rotational spring. Small steps keep it stable at low frame rates.
      for (let remaining = dt; remaining > 0; remaining -= .008) {
        const h = Math.min(remaining,.008);
        velocity += ((target - angle) * 105 - velocity * 13) * h;
        angle += velocity * h;
      }
    }
    draw(reliability);
    return Math.abs(angle - target) > .00015 || Math.abs(velocity) > .001;
  }
  return {resize, step};
}
