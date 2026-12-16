import * as THREE from 'three';

/**
 * 100% 離線高解析度 Canvas 2D 程式化紋理生成器
 * 為日式海岸車站、石砌橋墩、日式屋瓦、溫潤木紋、站名牌、復古時鐘、旅行海報、盲道磚、海底沙紋與櫻花花瓣提供精緻貼圖
 */

function makeCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
}

function toTexture(canvas, { srgb = true, repeatX = 1, repeatY = 1, anisotropy = 8 } = {}) {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  if (repeatX !== 1 || repeatY !== 1) {
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(repeatX, repeatY);
  } else {
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
  }
  tex.anisotropy = anisotropy;
  tex.needsUpdate = true;
  return tex;
}

// 簡易確定性雜訊輔助
function hash2(x, y) {
  const n = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
  return n - Math.floor(n);
}

export function createProceduralTextures(maxAnisotropy = 8) {
  const aniso = Math.min(maxAnisotropy, 8);

  // 1. 石砌橋墩與防波堤貼圖 (Masonry Stone Blocks Albedo + Bump)
  const stoneCanvas = makeCanvas(512, 512);
  const stoneBump = makeCanvas(512, 512);
  {
    const ctx = stoneCanvas.getContext('2d');
    const bctx = stoneBump.getContext('2d');
    ctx.fillStyle = '#5e6568';
    ctx.fillRect(0, 0, 512, 512);
    bctx.fillStyle = '#303030';
    bctx.fillRect(0, 0, 512, 512);

    const rows = 8;
    const rowH = 512 / rows;
    for (let r = 0; r < rows; r++) {
      const cols = 4;
      const colW = 512 / cols;
      const offset = (r % 2) * (colW * 0.5);
      for (let c = -1; c <= cols; c++) {
        const x = c * colW + offset;
        const y = r * rowH;
        const n = hash2(c + 13, r + 7);
        const lum = 138 + Math.floor(n * 34);
        const warm = Math.floor((hash2(c * 3, r * 5) - 0.5) * 16);
        // 靠海底部略帶青苔水漬感可由模型高度控制，這裡給溫潤灰米花崗岩色
        ctx.fillStyle = `rgb(${lum + warm + 6}, ${lum + 4}, ${lum - warm - 2})`;
        const pad = 4;
        ctx.beginPath();
        ctx.roundRect(x + pad, y + pad, colW - pad * 2, rowH - pad * 2, 6);
        ctx.fill();

        // 石塊頂部微亮邊與底部微暗邊（二次元手繪厚塗質感）
        ctx.strokeStyle = 'rgba(255,250,238,0.28)';
        ctx.lineWidth = 2;
        ctx.stroke();

        bctx.fillStyle = `rgb(${195 + Math.floor(n * 45)}, ${195 + Math.floor(n * 45)}, ${195 + Math.floor(n * 45)})`;
        bctx.beginPath();
        bctx.roundRect(x + pad, y + pad, colW - pad * 2, rowH - pad * 2, 6);
        bctx.fill();
      }
    }
    // 細緻石材顆粒感
    for (let i = 0; i < 3200; i++) {
      const px = Math.random() * 512;
      const py = Math.random() * 512;
      ctx.fillStyle = Math.random() > 0.5 ? 'rgba(255,255,255,0.06)' : 'rgba(30,40,45,0.07)';
      ctx.fillRect(px, py, 2, 2);
    }
  }

  // 2. 月台石板與盲道磚鋪面 (Platform Paving & Tactile Line)
  const platformCanvas = makeCanvas(512, 512);
  {
    const ctx = platformCanvas.getContext('2d');
    ctx.fillStyle = '#ddd6c8';
    ctx.fillRect(0, 0, 512, 512);
    const grid = 64;
    for (let y = 0; y < 512; y += grid) {
      for (let x = 0; x < 512; x += grid) {
        const v = 212 + Math.floor((hash2(x, y) - 0.5) * 18);
        ctx.fillStyle = `rgb(${v + 6}, ${v + 1}, ${v - 8})`;
        ctx.fillRect(x + 1.5, y + 1.5, grid - 3, grid - 3);
      }
    }
    // 柔和陽光斑駁質感
    for (let i = 0; i < 1800; i++) {
      ctx.fillStyle = Math.random() > 0.5 ? 'rgba(255,252,244,0.08)' : 'rgba(90,85,78,0.06)';
      ctx.fillRect(Math.random() * 512, Math.random() * 512, 3, 3);
    }
  }

  // 3. 日式溫潤木紋貼圖 (Warm Cedar Timber)
  const woodCanvas = makeCanvas(512, 512);
  {
    const ctx = woodCanvas.getContext('2d');
    ctx.fillStyle = '#8b5e3c';
    ctx.fillRect(0, 0, 512, 512);
    const planks = 8;
    const pw = 512 / planks;
    for (let p = 0; p < planks; p++) {
      const baseR = 132 + Math.floor((hash2(p, 1) - 0.5) * 22);
      const baseG = 90 + Math.floor((hash2(p, 2) - 0.5) * 16);
      const baseB = 58 + Math.floor((hash2(p, 3) - 0.5) * 12);
      ctx.fillStyle = `rgb(${baseR},${baseG},${baseB})`;
      ctx.fillRect(p * pw + 1, 0, pw - 2, 512);

      // 木紋纖維線條
      for (let s = 0; s < 26; s++) {
        const sx = p * pw + 3 + (s / 26) * (pw - 6);
        ctx.strokeStyle = s % 2 === 0 ? 'rgba(65,38,20,0.13)' : 'rgba(215,170,125,0.09)';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        for (let y = 0; y <= 512; y += 16) {
          const wave = Math.sin(y * 0.025 + p * 2.1 + s * 0.4) * 2.2;
          if (y === 0) ctx.moveTo(sx + wave, y);
          else ctx.lineTo(sx + wave, y);
        }
        ctx.stroke();
      }
      // 木板接縫
      ctx.fillStyle = 'rgba(42,24,12,0.55)';
      ctx.fillRect(p * pw, 0, 2, 512);
    }
  }

  // 4. 日式深灰藍釉面屋瓦貼圖 (Kawara Roof Tiles Albedo + Bump)
  const roofCanvas = makeCanvas(512, 512);
  const roofBump = makeCanvas(512, 512);
  {
    const ctx = roofCanvas.getContext('2d');
    const bctx = roofBump.getContext('2d');
    const cols = 16;
    const rows = 10;
    const cw = 512 / cols;
    const rh = 512 / rows;

    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const x = c * cw;
        const y = r * rh;
        const grad = ctx.createLinearGradient(x, y, x + cw, y);
        const tint = (hash2(c, r) - 0.5) * 10;
        grad.addColorStop(0.0, `rgb(${48 + tint}, ${60 + tint}, ${76 + tint})`);
        grad.addColorStop(0.38, `rgb(${86 + tint}, ${104 + tint}, ${124 + tint})`);
        grad.addColorStop(0.75, `rgb(${56 + tint}, ${68 + tint}, ${86 + tint})`);
        grad.addColorStop(1.0, `rgb(${36 + tint}, ${45 + tint}, ${58 + tint})`);
        ctx.fillStyle = grad;
        ctx.fillRect(x, y, cw, rh);

        // 瓦片下緣橫向陰影與高光線
        ctx.fillStyle = 'rgba(18,24,34,0.62)';
        ctx.fillRect(x, y + rh - 4, cw, 4);
        ctx.fillStyle = 'rgba(185,215,245,0.24)';
        ctx.fillRect(x + 2, y + rh - 6, cw - 4, 2);

        const bgrad = bctx.createLinearGradient(x, y, x + cw, y);
        bgrad.addColorStop(0.0, '#454545');
        bgrad.addColorStop(0.4, '#e5e5e5');
        bgrad.addColorStop(1.0, '#353535');
        bctx.fillStyle = bgrad;
        bctx.fillRect(x, y, cw, rh - 3);
      }
    }
  }

  // 5. 車站主站名牌貼圖：「海の終駅 · THE OCEAN TERMINUS」
  const signCanvas = makeCanvas(1024, 320);
  {
    const ctx = signCanvas.getContext('2d');
    // 溫潤象牙白琺瑯/和紙燈箱底色
    const bg = ctx.createLinearGradient(0, 0, 0, 320);
    bg.addColorStop(0, '#fffcf2');
    bg.addColorStop(1, '#f3ebd8');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, 1024, 320);

    // 內外雙線復古海藍與香檳金邊框
    ctx.strokeStyle = '#24596e';
    ctx.lineWidth = 8;
    ctx.strokeRect(18, 18, 988, 284);
    ctx.strokeStyle = '#c89d54';
    ctx.lineWidth = 3;
    ctx.strokeRect(30, 30, 964, 260);

    // 站名主漢字
    ctx.fillStyle = '#1b3544';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = 'bold 112px "Hiragino Mincho ProN", "Yu Mincho", "Noto Serif JP", "MS PMincho", Georgia, serif';
    ctx.fillText('海 の 終 駅', 512, 132);

    // 裝飾海浪分隔線與英文副標
    ctx.strokeStyle = '#2d7c88';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(210, 210);
    ctx.lineTo(360, 210);
    ctx.moveTo(664, 210);
    ctx.lineTo(814, 210);
    ctx.stroke();

    ctx.fillStyle = '#2a6b78';
    ctx.font = '600 28px "Cinzel", "Optima", "Georgia", serif';
    ctx.fillText('UMI-NO-OWARI', 512, 209);

    ctx.fillStyle = '#3b515e';
    ctx.font = '600 26px "Cinzel", "Optima", "Georgia", serif';
    ctx.letterSpacing = '6px';
    ctx.fillText('THE OCEAN TERMINUS', 512, 254);

    // 左右鄰站小標記（增添真實日本海邊小站敘事感）
    ctx.fillStyle = '#567380';
    ctx.font = '500 22px sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('◀ 汐風ヶ丘', 56, 254);
    ctx.textAlign = 'right';
    ctx.fillText('水平線 ▶', 968, 254);
  }

  // 6. 復古車站雙面大鐘錶盤貼圖 (無指針，指針以獨立 3D 幾何即時轉動！)
  const clockCanvas = makeCanvas(512, 512);
  {
    const ctx = clockCanvas.getContext('2d');
    const cx = 256, cy = 256;
    const rad = 244;
    const g = ctx.createRadialGradient(cx, cy, 10, cx, cy, rad);
    g.addColorStop(0, '#fffef7');
    g.addColorStop(0.85, '#f5ecd6');
    g.addColorStop(1, '#dfd2b5');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(cx, cy, rad, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = '#2a363b';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.arc(cx, cy, 222, 0, Math.PI * 2);
    ctx.stroke();

    // 60 分鐘刻度與 12 個羅馬數字
    const romans = ['XII', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI'];
    ctx.fillStyle = '#1f2b30';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (let i = 0; i < 60; i++) {
      const ang = (i / 60) * Math.PI * 2 - Math.PI / 2;
      const isHour = i % 5 === 0;
      const r1 = isHour ? 196 : 208;
      const r2 = 218;
      ctx.strokeStyle = '#1f2b30';
      ctx.lineWidth = isHour ? 5 : 2;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(ang) * r1, cy + Math.sin(ang) * r1);
      ctx.lineTo(cx + Math.cos(ang) * r2, cy + Math.sin(ang) * r2);
      ctx.stroke();
    }
    ctx.font = 'bold 34px Georgia, serif';
    for (let h = 0; h < 12; h++) {
      const ang = (h / 12) * Math.PI * 2 - Math.PI / 2;
      const rx = cx + Math.cos(ang) * 162;
      const ry = cy + Math.sin(ang) * 162;
      ctx.fillText(romans[h], rx, ry);
    }
    ctx.font = 'italic 18px Georgia, serif';
    ctx.fillStyle = '#5a6b70';
    ctx.fillText('OCEAN RAILWAY', cx, cy + 68);
  }

  // 7. 日式海岸復古旅行海報貼圖組 (2 張不同主題海報)
  function makePosterTexture(theme) {
    const c = makeCanvas(384, 512);
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#f8f3e6';
    ctx.fillRect(0, 0, 384, 512);

    if (theme === 'lighthouse') {
      const sky = ctx.createLinearGradient(0, 24, 0, 340);
      sky.addColorStop(0, '#2a80d8');
      sky.addColorStop(0.65, '#8bd4f8');
      sky.addColorStop(1, '#fff3d6');
      ctx.fillStyle = sky;
      ctx.fillRect(24, 24, 336, 390);

      // 積雲
      ctx.fillStyle = '#ffffff';
      for (const [bx, by, br] of [[240, 175, 55], [285, 195, 48], [195, 205, 44], [250, 215, 52]]) {
        ctx.beginPath();
        ctx.arc(bx, by, br, 0, Math.PI * 2);
        ctx.fill();
      }
      // 碧海
      const sea = ctx.createLinearGradient(0, 285, 0, 414);
      sea.addColorStop(0, '#1888c4');
      sea.addColorStop(1, '#26c8be');
      ctx.fillStyle = sea;
      ctx.fillRect(24, 285, 336, 129);

      // 小島與紅白燈塔插畫
      ctx.fillStyle = '#4e6b58';
      ctx.beginPath();
      ctx.ellipse(145, 290, 68, 16, 0, Math.PI, 0);
      ctx.fill();
      ctx.fillStyle = '#f7f5f0';
      ctx.beginPath();
      ctx.moveTo(133, 278);
      ctx.lineTo(138, 192);
      ctx.lineTo(152, 192);
      ctx.lineTo(157, 278);
      ctx.fill();
      ctx.fillStyle = '#d94c42';
      ctx.fillRect(136, 224, 18, 22);
      ctx.fillRect(138, 184, 14, 8);

      ctx.fillStyle = '#1e3f52';
      ctx.font = 'bold 28px serif';
      ctx.textAlign = 'center';
      ctx.fillText('夏 の 海 辺 鐵 道', 192, 452);
      ctx.fillStyle = '#537385';
      ctx.font = '600 15px sans-serif';
      ctx.fillText('COASTALSCENIC LINE · SINCE 1954', 192, 484);
    } else {
      // 黃昏海上電車海報
      const sky = ctx.createLinearGradient(0, 24, 0, 320);
      sky.addColorStop(0, '#3a468c');
      sky.addColorStop(0.55, '#eb8068');
      sky.addColorStop(1, '#ffd588');
      ctx.fillStyle = sky;
      ctx.fillRect(24, 24, 336, 390);

      // 夕陽圓日
      ctx.fillStyle = '#fff5cf';
      ctx.beginPath();
      ctx.arc(192, 225, 48, 0, Math.PI * 2);
      ctx.fill();

      // 夕陽海面與電車剪影
      ctx.fillStyle = '#255485';
      ctx.fillRect(24, 275, 336, 139);
      ctx.fillStyle = '#276b58';
      ctx.roundRect(78, 232, 228, 48, 8);
      ctx.fill();
      ctx.fillStyle = '#ffe9a8';
      for (let w = 0; w < 6; w++) {
        ctx.fillRect(94 + w * 34, 242, 24, 18);
      }

      ctx.fillStyle = '#2b3648';
      ctx.font = 'bold 27px serif';
      ctx.textAlign = 'center';
      ctx.fillText('水平線へ続く旅', 192, 452);
      ctx.fillStyle = '#8c5346';
      ctx.font = '600 15px sans-serif';
      ctx.fillText('THE OCEAN TERMINUS EXPRESS', 192, 484);
    }

    ctx.strokeStyle = '#c9bfae';
    ctx.lineWidth = 4;
    ctx.strokeRect(18, 18, 348, 476);
    return toTexture(c, { srgb: true, anisotropy: aniso });
  }

  // 8. 五瓣櫻花花瓣柔邊透明貼圖 (Sakura Petal Sprite / Alpha Cutout)
  const petalCanvas = makeCanvas(128, 128);
  {
    const ctx = petalCanvas.getContext('2d');
    ctx.clearRect(0, 0, 128, 128);
    const g = ctx.createLinearGradient(64, 14, 64, 118);
    g.addColorStop(0, '#fff4f8');
    g.addColorStop(0.55, '#ffc2d9');
    g.addColorStop(1, '#f493b8');
    ctx.fillStyle = g;

    // 經典日式櫻花花瓣造型（頂端有優雅小缺口 V-notch）
    ctx.beginPath();
    ctx.moveTo(64, 116);
    ctx.bezierCurveTo(22, 92, 16, 42, 48, 18);
    ctx.lineTo(64, 32);
    ctx.lineTo(80, 18);
    ctx.bezierCurveTo(112, 42, 106, 92, 64, 116);
    ctx.closePath();
    ctx.fill();
  }

  // 9. 櫻花花簇貼圖 (用於樹冠蓬鬆立體花球面片，帶多朵重疊五瓣櫻花細節！)
  const blossomClusterCanvas = makeCanvas(256, 256);
  {
    const ctx = blossomClusterCanvas.getContext('2d');
    ctx.clearRect(0, 0, 256, 256);

    function drawSakuraFlower(cx, cy, radius, rot, tone) {
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(rot);
      for (let p = 0; p < 5; p++) {
        ctx.save();
        ctx.rotate((p / 5) * Math.PI * 2);
        const pg = ctx.createRadialGradient(0, -radius * 0.3, 1, 0, -radius * 0.55, radius * 0.7);
        pg.addColorStop(0, tone === 0 ? '#ffe0ec' : '#ffd1e3');
        pg.addColorStop(1, tone === 0 ? '#fff7fa' : '#ffeaf2');
        ctx.fillStyle = pg;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.bezierCurveTo(-radius * 0.42, -radius * 0.35, -radius * 0.4, -radius * 0.92, -radius * 0.1, -radius);
        ctx.lineTo(0, -radius * 0.84);
        ctx.lineTo(radius * 0.1, -radius);
        ctx.bezierCurveTo(radius * 0.4, -radius * 0.92, radius * 0.42, -radius * 0.35, 0, 0);
        ctx.fill();
        ctx.restore();
      }
      // 粉紅花蕊中心
      ctx.fillStyle = '#e36d98';
      ctx.beginPath();
      ctx.arc(0, 0, radius * 0.15, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    const spots = [
      [128, 128, 52, 0.2, 0],
      [76, 96, 44, 0.9, 1],
      [176, 94, 45, 1.7, 0],
      [82, 166, 46, 2.3, 0],
      [172, 162, 44, 0.5, 1],
      [128, 68, 40, 1.2, 1],
      [126, 184, 42, 2.8, 1],
      [56, 132, 36, 0.4, 0],
      [196, 130, 36, 1.9, 0],
    ];
    for (const [x, y, r, rot, tone] of spots) {
      drawSakuraFlower(x, y, r, rot, tone);
    }
  }

  // 10. 水下沙紋與碎石海底貼圖 (Seabed Sand Ripples Albedo)
  const sandCanvas = makeCanvas(512, 512);
  {
    const ctx = sandCanvas.getContext('2d');
    ctx.fillStyle = '#d8cdb4';
    ctx.fillRect(0, 0, 512, 512);
    for (let y = 0; y < 512; y++) {
      const wave = Math.sin(y * 0.14 + Math.sin(y * 0.03) * 2.5) * 0.5 + 0.5;
      const lum = Math.floor(196 + wave * 32);
      ctx.fillStyle = `rgb(${lum + 14}, ${lum + 7}, ${lum - 14})`;
      ctx.fillRect(0, y, 512, 1);
    }
    // 散落貝殼砂礫細點
    for (let i = 0; i < 4500; i++) {
      const x = Math.random() * 512;
      const y = Math.random() * 512;
      ctx.fillStyle = Math.random() > 0.45 ? 'rgba(255,250,235,0.22)' : 'rgba(130,118,95,0.18)';
      ctx.fillRect(x, y, 2, 2);
    }
  }

  // 11. 電車目的地行先幕貼圖 ("海の終駅" 512x160)
  const trainDestCanvas = makeCanvas(512, 160);
  {
    const ctx = trainDestCanvas.getContext('2d');
    const bg = ctx.createLinearGradient(0, 0, 0, 160);
    bg.addColorStop(0, '#fff9eb');
    bg.addColorStop(1, '#efe4c8');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, 512, 160);

    ctx.strokeStyle = '#1f3f3a';
    ctx.lineWidth = 6;
    ctx.strokeRect(10, 10, 492, 140);
    ctx.strokeStyle = '#c89d54';
    ctx.lineWidth = 2;
    ctx.strokeRect(18, 18, 476, 124);

    ctx.fillStyle = '#15292d';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = 'bold 74px "Hiragino Mincho ProN", "Yu Mincho", "Noto Serif JP", Georgia, serif';
    ctx.fillText('海の終駅', 256, 68);

    ctx.fillStyle = '#2d5c63';
    ctx.font = '600 18px "Cinzel", Georgia, serif';
    ctx.fillText('THE OCEAN TERMINUS', 256, 122);
  }

  // 12. 電車黃銅車號銘牌貼圖 (305 / 306)
  function makeTrainNumberTexture(numStr) {
    const c = makeCanvas(256, 128);
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#235e4a';
    ctx.fillRect(0, 0, 256, 128);

    ctx.strokeStyle = '#e6c278';
    ctx.lineWidth = 8;
    ctx.strokeRect(8, 8, 240, 112);
    ctx.strokeStyle = '#9e7736';
    ctx.lineWidth = 3;
    ctx.strokeRect(16, 16, 224, 96);

    ctx.fillStyle = '#f2d388';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = 'bold 68px Georgia, "Times New Roman", serif';
    ctx.fillText(numStr, 128, 66);
    return toTexture(c, { srgb: true, anisotropy: aniso });
  }

  // 13. 電車車頭中央圓形黃銅鐵道紋章 (256x256)
  const emblemCanvas = makeCanvas(256, 256);
  {
    const ctx = emblemCanvas.getContext('2d');
    ctx.clearRect(0, 0, 256, 256);
    const cx = 128, cy = 128;

    const grad = ctx.createRadialGradient(cx - 18, cy - 18, 12, cx, cy, 118);
    grad.addColorStop(0, '#f7de9c');
    grad.addColorStop(0.7, '#d1a24e');
    grad.addColorStop(1, '#8c6626');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(cx, cy, 118, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = '#fff0c4';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.arc(cx, cy, 102, 0, Math.PI * 2);
    ctx.stroke();

    // 內圈翡翠底與放射翼輪圖騰
    ctx.fillStyle = '#245d4b';
    ctx.beginPath();
    ctx.arc(cx, cy, 88, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = '#f2d080';
    ctx.lineWidth = 5;
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(a) * 24, cy + Math.sin(a) * 24);
      ctx.lineTo(cx + Math.cos(a) * 76, cy + Math.sin(a) * 76);
      ctx.stroke();
    }
    ctx.beginPath();
    ctx.arc(cx, cy, 48, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#f5d98e';
    ctx.beginPath();
    ctx.arc(cx, cy, 22, 0, Math.PI * 2);
    ctx.fill();
  }

  // 14. 電車車身鋼板拼接縫與微凸鉚釘凹凸貼圖 (NoColorSpace)
  const panelBumpCanvas = makeCanvas(512, 512);
  {
    const ctx = panelBumpCanvas.getContext('2d');
    ctx.fillStyle = '#808080';
    ctx.fillRect(0, 0, 512, 512);

    // 垂直板金接縫溝槽
    ctx.fillStyle = '#505050';
    for (let x = 0; x < 512; x += 128) {
      ctx.fillRect(x, 0, 3, 512);
      // 接縫兩側微凸鉚釘行列
      ctx.fillStyle = '#b8b8b8';
      for (let y = 16; y < 512; y += 24) {
        ctx.beginPath();
        ctx.arc(x + 10, y, 2.2, 0, Math.PI * 2);
        ctx.arc((x + 118) % 512, y, 2.2, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = '#505050';
    }
    // 水平板金接縫線
    ctx.fillStyle = '#5a5a5a';
    ctx.fillRect(0, 254, 512, 3);
  }

  return {
    stoneMap: toTexture(stoneCanvas, { srgb: true, repeatX: 2, repeatY: 1, anisotropy: aniso }),
    stoneBumpMap: toTexture(stoneBump, { srgb: false, repeatX: 2, repeatY: 1, anisotropy: aniso }),
    platformMap: toTexture(platformCanvas, { srgb: true, repeatX: 14, repeatY: 3, anisotropy: aniso }),
    woodMap: toTexture(woodCanvas, { srgb: true, repeatX: 2, repeatY: 2, anisotropy: aniso }),
    roofMap: toTexture(roofCanvas, { srgb: true, repeatX: 6, repeatY: 3, anisotropy: aniso }),
    roofBumpMap: toTexture(roofBump, { srgb: false, repeatX: 6, repeatY: 3, anisotropy: aniso }),
    stationSignMap: toTexture(signCanvas, { srgb: true, anisotropy: aniso }),
    clockFaceMap: toTexture(clockCanvas, { srgb: true, anisotropy: aniso }),
    posterLighthouseMap: makePosterTexture('lighthouse'),
    posterSunsetMap: makePosterTexture('sunset'),
    sakuraPetalMap: toTexture(petalCanvas, { srgb: true, anisotropy: aniso }),
    blossomClusterMap: toTexture(blossomClusterCanvas, { srgb: true, anisotropy: aniso }),
    sandMap: toTexture(sandCanvas, { srgb: true, repeatX: 28, repeatY: 28, anisotropy: aniso }),
    trainDestSignMap: toTexture(trainDestCanvas, { srgb: true, anisotropy: aniso }),
    trainNumber305Map: makeTrainNumberTexture('305'),
    trainNumber306Map: makeTrainNumberTexture('306'),
    trainEmblemMap: toTexture(emblemCanvas, { srgb: true, anisotropy: aniso }),
    trainPanelBumpMap: toTexture(panelBumpCanvas, { srgb: false, repeatX: 3, repeatY: 1, anisotropy: aniso }),
  };
}
