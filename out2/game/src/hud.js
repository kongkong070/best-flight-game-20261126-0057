// HUD: altitude, speed, heading, throttle, fuel, score, rings, timer and a
// working artificial horizon drawn on a small canvas each frame.

const $ = (id) => document.getElementById(id);

function fmtTime(sec) {
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return m + ':' + String(s).padStart(2, '0');
}

export function createHud() {
  const horizon = $('horizon');
  const hctx = horizon.getContext('2d');
  const msgEl = $('hud-msg');
  const subEl = $('hud-sub');
  let msgTimer = 0;

  function drawHorizon(pitch, roll) {
    const w = 120;
    const h = 120;
    hctx.clearRect(0, 0, w, h);
    hctx.save();
    hctx.beginPath();
    hctx.arc(w / 2, h / 2, 58, 0, Math.PI * 2);
    hctx.clip();
    hctx.translate(w / 2, h / 2);
    hctx.rotate(-roll);
    const yOff = pitch * 70;
    hctx.fillStyle = '#3f7fc4';
    hctx.fillRect(-70, -70 + yOff, 140, 70);
    hctx.fillStyle = '#7a5230';
    hctx.fillRect(-70, yOff, 140, 70);
    hctx.strokeStyle = '#ffffff';
    hctx.lineWidth = 2;
    hctx.beginPath();
    hctx.moveTo(-70, yOff);
    hctx.lineTo(70, yOff);
    hctx.stroke();
    hctx.restore();
    // Fixed aircraft symbol.
    hctx.strokeStyle = '#ffe9a8';
    hctx.lineWidth = 3;
    hctx.beginPath();
    hctx.moveTo(44, 60);
    hctx.lineTo(76, 60);
    hctx.moveTo(60, 52);
    hctx.lineTo(60, 60);
    hctx.stroke();
  }

  return {
    update(f, ringsPassed, score, elapsed, objective, dt = 1 / 60) {
      $('hud-speed').textContent = Math.round(f.speed * 3.6);
      $('hud-alt').textContent = Math.max(0, Math.round(f.pos.y - 6));
      const hdg = ((Math.round((-f.yaw * 180) / Math.PI) % 360) + 360) % 360;
      $('hud-hdg').textContent = String(hdg).padStart(3, '0');
      $('hud-thr').textContent = Math.round(f.throttle * 100);
      $('thrbar').style.width = Math.round(f.throttle * 100) + '%';
      $('hud-fuel').textContent = Math.round(f.fuel);
      $('fuelbarfill').style.width = Math.round(f.fuel) + '%';
      $('fuelbarfill').style.background = f.fuel < 25 ? '#e8452c' : '#37d67a';
      $('hud-score').textContent = score;
      $('hud-rings').textContent = ringsPassed;
      $('hud-time').textContent = fmtTime(elapsed);
      $('hud-objective').textContent = objective;
      drawHorizon(f.pitch, f.roll);
      if (msgTimer > 0) {
        msgTimer -= dt;
        if (msgTimer <= 0) {
          msgEl.classList.add('hidden');
          subEl.classList.add('hidden');
        }
      }
    },
    flash(msg, sub = '') {
      msgEl.textContent = msg;
      msgEl.classList.remove('hidden');
      if (sub) {
        subEl.textContent = sub;
        subEl.classList.remove('hidden');
      } else {
        subEl.classList.add('hidden');
      }
      msgTimer = 2.6;
    },
    clearFlash() {
      msgTimer = 0;
      msgEl.classList.add('hidden');
      subEl.classList.add('hidden');
    },
  };
}

export function showScreen(title, subtitle, lines, buttonText, onClick) {
  const screen = $('screen');
  screen.querySelector('h1').textContent = title;
  screen.querySelector('h2').textContent = subtitle;
  const ps = screen.querySelectorAll('p');
  ps[0].innerHTML = lines;
  const btn = $('fly-btn');
  btn.textContent = buttonText;
  btn.onclick = () => { onClick(); };
  screen.classList.remove('hidden');
}

export function hideScreen() {
  $('screen').classList.add('hidden');
}
