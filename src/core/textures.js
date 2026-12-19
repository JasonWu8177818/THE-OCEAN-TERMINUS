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

  // =========================================================================
  // 15. 海蝕玄武岩與多層沉積岩貼圖 (依 ref_sea_rocks.jpg 升級為清爽暖米灰層理色調)
  // =========================================================================
  const basaltCanvas = makeCanvas(512, 512);
  const basaltBumpCanvas = makeCanvas(512, 512);
  {
    const ctx = basaltCanvas.getContext('2d');
    const bctx = basaltBumpCanvas.getContext('2d');

    ctx.fillStyle = '#9aa09c';
    ctx.fillRect(0, 0, 512, 512);
    bctx.fillStyle = '#808080';
    bctx.fillRect(0, 0, 512, 512);

    // 清爽明亮的暖米灰／淡褐灰沉積岩條帶與清晰切面高光
    const bands = 12;
    for (let i = 0; i < bands; i++) {
      const y0 = (i / bands) * 512;
      const bh = 512 / bands + 4;
      const n = hash2(i * 3.1, 7.7);
      const baseLum = 132 + Math.floor(n * 42);
      const warm = Math.floor((hash2(i * 5.3, 2.1) - 0.35) * 20);
      const g = ctx.createLinearGradient(0, y0, 0, y0 + bh);
      g.addColorStop(0.0, `rgb(${Math.min(242, baseLum + warm + 26)}, ${Math.min(238, baseLum + 22)}, ${Math.min(232, baseLum - warm + 14)})`);
      g.addColorStop(0.58, `rgb(${baseLum + warm + 4}, ${baseLum + 2}, ${baseLum - warm - 4})`);
      g.addColorStop(1.0, `rgb(${Math.max(66, baseLum + warm - 34)}, ${Math.max(68, baseLum - 30)}, ${Math.max(70, baseLum - warm - 26)})`);
      ctx.fillStyle = g;
      ctx.fillRect(0, y0, 512, bh);

      const bLum = 110 + Math.floor(n * 78);
      const bg = bctx.createLinearGradient(0, y0, 0, y0 + bh);
      bg.addColorStop(0.0, `rgb(${Math.min(252, bLum + 50)},${Math.min(252, bLum + 50)},${Math.min(252, bLum + 50)})`);
      bg.addColorStop(0.75, `rgb(${bLum},${bLum},${bLum})`);
      bg.addColorStop(1.0, 'rgb(34,34,34)');
      bctx.fillStyle = bg;
      bctx.fillRect(0, y0, 512, bh);

      ctx.fillStyle = 'rgba(42,46,48,0.42)';
      ctx.fillRect(0, y0 + bh - 3, 512, 3);
    }

    // 垂直玄武岩節理裂縫與二次元亮邊稜線
    const joints = 16;
    for (let j = 0; j < joints; j++) {
      const baseX = (j / joints) * 512 + (hash2(j, 11) - 0.5) * 16;
      ctx.strokeStyle = `rgba(38, 42, 46, ${0.32 + hash2(j, 3) * 0.30})`;
      ctx.lineWidth = 2 + hash2(j, 5) * 2.2;
      ctx.beginPath();
      for (let y = 0; y <= 512; y += 32) {
        const jx = baseX + Math.sin(y * 0.025 + j * 1.9) * 7 + (hash2(j, y) - 0.5) * 4;
        if (y === 0) ctx.moveTo(jx, y);
        else ctx.lineTo(jx, y);
      }
      ctx.stroke();

      ctx.strokeStyle = 'rgba(248, 244, 232, 0.32)';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      for (let y = 0; y <= 512; y += 32) {
        const jx = baseX + 3.2 + Math.sin(y * 0.025 + j * 1.9) * 7 + (hash2(j, y) - 0.5) * 4;
        if (y === 0) ctx.moveTo(jx, y);
        else ctx.lineTo(jx, y);
      }
      ctx.stroke();

      bctx.strokeStyle = 'rgb(20,20,20)';
      bctx.lineWidth = 3.2;
      bctx.beginPath();
      for (let y = 0; y <= 512; y += 32) {
        const jx = baseX + Math.sin(y * 0.025 + j * 1.9) * 7 + (hash2(j, y) - 0.5) * 4;
        if (y === 0) bctx.moveTo(jx, y);
        else bctx.lineTo(jx, y);
      }
      bctx.stroke();
    }

    for (let i = 0; i < 4200; i++) {
      const px = hash2(i * 1.3, 9.1) * 512;
      const py = hash2(i * 2.7, 4.3) * 512;
      const sz = 1 + (i % 3);
      if (i % 21 === 0) ctx.fillStyle = 'rgba(110, 148, 92, 0.24)';
      else ctx.fillStyle = i % 2 === 0 ? 'rgba(255, 252, 242, 0.14)' : 'rgba(55, 58, 62, 0.12)';
      ctx.fillRect(px, py, sz, sz);
      bctx.fillStyle = i % 2 === 0 ? 'rgba(225,225,225,0.12)' : 'rgba(38,38,38,0.14)';
      bctx.fillRect(px, py, sz, sz);
    }
  }

  // 15b. 海中礁岩潮間帶青苔藤壺貼圖 (rockWaterlineMap, 512x512)
  const rockWaterlineCanvas = makeCanvas(512, 512);
  {
    const ctx = rockWaterlineCanvas.getContext('2d');
    ctx.drawImage(basaltCanvas, 0, 0);

    // 下半部潮濕岩面加深＋鮮明翠綠海苔帶
    const mossGrad = ctx.createLinearGradient(0, 260, 0, 440);
    mossGrad.addColorStop(0.0, 'rgba(62, 118, 56, 0.0)');
    mossGrad.addColorStop(0.28, 'rgba(72, 138, 52, 0.72)');
    mossGrad.addColorStop(0.68, 'rgba(48, 108, 44, 0.88)');
    mossGrad.addColorStop(1.0, 'rgba(36, 72, 52, 0.78)');
    ctx.fillStyle = mossGrad;
    ctx.fillRect(0, 260, 512, 252);

    // 手繪海苔垂絲筆觸
    for (let i = 0; i < 180; i++) {
      const mx = hash2(i, 4.1) * 512;
      const my = 290 + hash2(i, 8.7) * 55;
      const ml = 18 + hash2(i, 2.3) * 42;
      ctx.strokeStyle = i % 2 === 0 ? 'rgba(118, 184, 72, 0.75)' : 'rgba(54, 112, 42, 0.75)';
      ctx.lineWidth = 2 + (i % 3);
      ctx.beginPath();
      ctx.moveTo(mx, my);
      ctx.quadraticCurveTo(mx + (hash2(i, 9) - 0.5) * 10, my + ml * 0.5, mx, my + ml);
      ctx.stroke();
    }

    // 密集立體白灰藤壺群 (Barnacles)
    for (let b = 0; b < 95; b++) {
      const bx = hash2(b * 3.1, 1.7) * 512;
      const by = 325 + hash2(b * 2.3, 6.9) * 125;
      const br = 3.5 + hash2(b, 11.4) * 5.2;
      ctx.fillStyle = '#ddd7c5';
      ctx.beginPath();
      ctx.arc(bx, by, br, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(72, 68, 58, 0.55)';
      ctx.lineWidth = 1.1;
      ctx.stroke();
      ctx.fillStyle = '#5c584e';
      ctx.beginPath();
      ctx.arc(bx, by, br * 0.36, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // =========================================================================
  // 16. 二次元清新草坡紋理 (依 ref_foliage.jpg 升級：明亮暖黃綠＋三葉草與小白花)
  // =========================================================================
  const cliffGrassCanvas = makeCanvas(512, 512);
  const cliffGrassBumpCanvas = makeCanvas(512, 512);
  {
    const ctx = cliffGrassCanvas.getContext('2d');
    const bctx = cliffGrassBumpCanvas.getContext('2d');
    ctx.fillStyle = '#73bd59';
    ctx.fillRect(0, 0, 512, 512);
    bctx.fillStyle = '#787878';
    bctx.fillRect(0, 0, 512, 512);

    for (let i = 0; i < 240; i++) {
      const x = hash2(i, 1.7) * 512;
      const y = hash2(i, 8.3) * 512;
      const r = 18 + hash2(i, 4.2) * 38;
      const tone = i % 3 === 0 ? 'rgba(162, 214, 98, 0.28)' : i % 3 === 1 ? 'rgba(82, 152, 66, 0.22)' : 'rgba(186, 226, 118, 0.20)';
      ctx.fillStyle = tone;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }

    for (let i = 0; i < 2200; i++) {
      const x = hash2(i * 3.1, 2.9) * 512;
      const y = hash2(i * 1.9, 6.7) * 512;
      const len = 5 + hash2(i, 12.4) * 9;
      const tilt = (hash2(i, 5.5) - 0.5) * 0.7;
      const bright = hash2(i, 9.9);
      ctx.strokeStyle = bright > 0.65 ? '#b4e478' : bright > 0.3 ? '#7fc962' : '#4f9648';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.quadraticCurveTo(x + tilt * len * 0.5, y - len * 0.55, x + tilt * len, y - len);
      ctx.stroke();

      bctx.strokeStyle = bright > 0.5 ? '#c8c8c8' : '#585858';
      bctx.lineWidth = 1.5;
      bctx.beginPath();
      bctx.moveTo(x, y);
      bctx.lineTo(x + tilt * len, y - len);
      bctx.stroke();
    }

    // 零星手繪三葉草與小白花點綴
    for (let f = 0; f < 56; f++) {
      const fx = hash2(f * 4.3, 1.9) * 512;
      const fy = hash2(f * 2.1, 7.3) * 512;
      if (f % 3 === 0) {
        ctx.fillStyle = f % 6 === 0 ? '#fffdf2' : '#fff0a6';
        for (let p = 0; p < 5; p++) {
          const pa = (p / 5) * Math.PI * 2;
          ctx.beginPath();
          ctx.arc(fx + Math.cos(pa) * 3.0, fy + Math.sin(pa) * 3.0, 2.2, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.fillStyle = '#e8b43c';
        ctx.beginPath();
        ctx.arc(fx, fy, 1.5, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.fillStyle = '#5da34f';
        for (let p = 0; p < 3; p++) {
          const pa = (p / 3) * Math.PI * 2 + f;
          ctx.beginPath();
          ctx.arc(fx + Math.cos(pa) * 2.8, fy + Math.sin(pa) * 2.8, 2.4, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }
  }

  // =========================================================================
  // 17. 溫潤赤褐櫻樹皮紋理 (依 ref_sakura.jpg 強化橫向皮孔與立體肌理)
  // =========================================================================
  const barkCanvas = makeCanvas(512, 512);
  const barkBumpCanvas = makeCanvas(512, 512);
  {
    const ctx = barkCanvas.getContext('2d');
    const bctx = barkBumpCanvas.getContext('2d');
    ctx.fillStyle = '#6e4d42';
    ctx.fillRect(0, 0, 512, 512);
    bctx.fillStyle = '#707070';
    bctx.fillRect(0, 0, 512, 512);

    const strips = 36;
    for (let s = 0; s < strips; s++) {
      const bx = (s / strips) * 512;
      const sw = 512 / strips;
      const lum = 84 + Math.floor(hash2(s, 3.3) * 36);
      ctx.fillStyle = `rgb(${lum + 22}, ${lum - 4}, ${lum - 16})`;
      ctx.fillRect(bx + 1, 0, sw - 2, 512);

      const bVal = 118 + Math.floor(hash2(s, 3.3) * 88);
      bctx.fillStyle = `rgb(${bVal},${bVal},${bVal})`;
      bctx.fillRect(bx + 1, 0, sw - 2, 512);

      ctx.strokeStyle = 'rgba(38, 24, 18, 0.58)';
      ctx.lineWidth = 2.0;
      bctx.strokeStyle = 'rgb(28,28,28)';
      bctx.lineWidth = 2.6;
      ctx.beginPath();
      bctx.beginPath();
      for (let y = 0; y <= 512; y += 24) {
        const dx = Math.sin(y * 0.03 + s * 1.4) * 3.0;
        if (y === 0) { ctx.moveTo(bx + dx, y); bctx.moveTo(bx + dx, y); }
        else { ctx.lineTo(bx + dx, y); bctx.lineTo(bx + dx, y); }
      }
      ctx.stroke();
      bctx.stroke();
    }

    // 清晰橫向櫻樹皮孔條紋 (Lenticels)
    for (let k = 0; k < 280; k++) {
      const lx = hash2(k, 14.1) * 512;
      const ly = hash2(k, 2.3) * 512;
      const lw = 12 + hash2(k, 7.9) * 34;
      ctx.fillStyle = k % 3 === 0 ? 'rgba(182, 138, 114, 0.55)' : 'rgba(42, 26, 20, 0.52)';
      ctx.fillRect(lx, ly, lw, 2 + (k % 2));
      bctx.fillStyle = 'rgb(40,40,40)';
      bctx.fillRect(lx, ly, lw, 2.2);
    }
  }

  // =========================================================================
  // 18. 日式海濱黑松針葉枝簇 Alpha Cutout (256x256)
  // =========================================================================
  const pineNeedleCanvas = makeCanvas(256, 256);
  {
    const ctx = pineNeedleCanvas.getContext('2d');
    ctx.clearRect(0, 0, 256, 256);

    function drawPineFan(cx, cy, radius, baseAng, spread, count, shade) {
      for (let i = 0; i < count; i++) {
        const t = count === 1 ? 0.5 : i / (count - 1);
        const ang = baseAng + (t - 0.5) * spread + (hash2(cx + i, cy) - 0.5) * 0.08;
        const len = radius * (0.76 + hash2(i * 3, cx) * 0.32);
        const ex = cx + Math.cos(ang) * len;
        const ey = cy + Math.sin(ang) * len;
        const g = ctx.createLinearGradient(cx, cy, ex, ey);
        if (shade === 0) {
          g.addColorStop(0, '#1d4430');
          g.addColorStop(0.6, '#2d6844');
          g.addColorStop(1, '#589c5a');
        } else {
          g.addColorStop(0, '#153626');
          g.addColorStop(0.6, '#25593a');
          g.addColorStop(1, '#48884d');
        }
        ctx.strokeStyle = g;
        ctx.lineWidth = 4.2;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(cx, cy);
        ctx.lineTo(ex, ey);
        ctx.stroke();
      }
      // 中心褐綠嫩芽核
      ctx.fillStyle = '#3b4a2b';
      ctx.beginPath();
      ctx.arc(cx, cy, 4.5, 0, Math.PI * 2);
      ctx.fill();
    }

    const clusters = [
      [128, 128, 66, -Math.PI / 2, 2.7, 19, 1],
      [78, 138, 56, -Math.PI * 0.65, 2.4, 15, 1],
      [178, 138, 56, -Math.PI * 0.35, 2.4, 15, 1],
      [128, 178, 54, Math.PI / 2, 2.6, 15, 1],
      [96, 98, 52, -Math.PI * 0.58, 2.5, 15, 0],
      [160, 98, 52, -Math.PI * 0.42, 2.5, 15, 0],
      [128, 120, 48, -Math.PI / 2, 3.0, 17, 0],
    ];
    for (const [cx, cy, r, a, sp, cnt, sh] of clusters) {
      drawPineFan(cx, cy, r, a, sp, cnt, sh);
    }
  }

  // =========================================================================
  // 19. 立體闊葉枝葉叢 Alpha Cutout (256x256)
  // =========================================================================
  const broadleafCanvas = makeCanvas(256, 256);
  {
    const ctx = broadleafCanvas.getContext('2d');
    ctx.clearRect(0, 0, 256, 256);

    function drawLeaf(cx, cy, len, wid, rot, tone) {
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(rot);
      const g = ctx.createLinearGradient(0, 0, 0, -len);
      if (tone === 0) {
        g.addColorStop(0, '#2a6b38');
        g.addColorStop(0.55, '#4da350');
        g.addColorStop(1, '#84cc66');
      } else if (tone === 1) {
        g.addColorStop(0, '#225930');
        g.addColorStop(0.6, '#3e8c46');
        g.addColorStop(1, '#6db558');
      } else {
        g.addColorStop(0, '#3a8042');
        g.addColorStop(0.55, '#68b85c');
        g.addColorStop(1, '#a0db72');
      }
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.bezierCurveTo(-wid, -len * 0.28, -wid * 0.85, -len * 0.78, 0, -len);
      ctx.bezierCurveTo(wid * 0.85, -len * 0.78, wid, -len * 0.28, 0, 0);
      ctx.fill();

      // 清晰中央葉脈亮線
      ctx.strokeStyle = 'rgba(218, 245, 168, 0.42)';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(0, -2);
      ctx.lineTo(0, -len * 0.88);
      ctx.stroke();
      ctx.restore();
    }

    // 底層深綠葉片增加層次厚度
    for (let i = 0; i < 16; i++) {
      const ang = (i / 16) * Math.PI * 2 + 0.15;
      const dist = 18 + hash2(i, 4.1) * 38;
      drawLeaf(128 + Math.cos(ang) * dist, 128 + Math.sin(ang) * dist, 52 + hash2(i, 9) * 18, 21, ang + Math.PI / 2, 1);
    }
    // 中層翠綠葉片
    for (let i = 0; i < 12; i++) {
      const ang = (i / 12) * Math.PI * 2 + 0.42;
      const dist = 12 + hash2(i, 7.2) * 26;
      drawLeaf(128 + Math.cos(ang) * dist, 128 + Math.sin(ang) * dist, 46 + hash2(i, 12) * 16, 19, ang + Math.PI / 2, 0);
    }
    // 頂層迎光嫩葉
    for (let i = 0; i < 7; i++) {
      const ang = (i / 7) * Math.PI * 2;
      drawLeaf(128 + Math.cos(ang) * 10, 128 + Math.sin(ang) * 10, 40, 16, ang + Math.PI / 2, 2);
    }
  }

  // =========================================================================
  // 20. 海濱草葉與野花穗 Alpha Cutout (256x256)
  // =========================================================================
  const coastalGrassCanvas = makeCanvas(256, 256);
  {
    const ctx = coastalGrassCanvas.getContext('2d');
    ctx.clearRect(0, 0, 256, 256);

    const blades = 26;
    for (let i = 0; i < blades; i++) {
      const t = i / (blades - 1);
      const bx = 28 + t * 200 + (hash2(i, 3.2) - 0.5) * 14;
      const h = 110 + hash2(i, 8.7) * 120;
      const lean = (t - 0.5) * 90 + (hash2(i, 5.1) - 0.5) * 38;
      const w = 7 + hash2(i, 1.9) * 5;
      const g = ctx.createLinearGradient(bx, 256, bx + lean, 256 - h);
      g.addColorStop(0, '#2e6b36');
      g.addColorStop(0.5, '#59a64d');
      g.addColorStop(1, '#9ad66b');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(bx - w * 0.5, 256);
      ctx.quadraticCurveTo(bx + lean * 0.42 - w * 0.25, 256 - h * 0.55, bx + lean, 256 - h);
      ctx.quadraticCurveTo(bx + lean * 0.42 + w * 0.35, 256 - h * 0.52, bx + w * 0.5, 256);
      ctx.closePath();
      ctx.fill();

      // 少許頂端小白花與淡黃野花點綴
      if (i % 5 === 0) {
        const fx = bx + lean;
        const fy = 256 - h;
        const petalCol = i % 10 === 0 ? '#fff9e6' : '#ffe89e';
        ctx.fillStyle = petalCol;
        for (let p = 0; p < 5; p++) {
          const pa = (p / 5) * Math.PI * 2;
          ctx.beginPath();
          ctx.arc(fx + Math.cos(pa) * 5.5, fy + Math.sin(pa) * 5.5, 4.2, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.fillStyle = '#f2b844';
        ctx.beginPath();
        ctx.arc(fx, fy, 3.2, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  // =========================================================================
  // 21. 垂直流動飛瀑水絲紋理 (Seamless Waterfall Map, 256x512)
  // =========================================================================
  const waterfallCanvas = makeCanvas(256, 512);
  {
    const ctx = waterfallCanvas.getContext('2d');
    const bg = ctx.createLinearGradient(0, 0, 256, 0);
    bg.addColorStop(0, '#4bc4d4');
    bg.addColorStop(0.5, '#a8f0f7');
    bg.addColorStop(1, '#4bc4d4');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, 256, 512);

    // 垂直無縫流動水絲與亮白泡沫帶
    for (let i = 0; i < 64; i++) {
      const sx = hash2(i, 4.4) * 256;
      const sy = hash2(i, 9.8) * 512;
      const sw = 2 + hash2(i, 1.3) * 9;
      const sh = 65 + hash2(i, 6.2) * 145;
      const isFoam = i % 3 === 0;
      const drawStreak = (oy) => {
        const sg = ctx.createLinearGradient(0, oy, 0, oy + sh);
        if (isFoam) {
          sg.addColorStop(0, 'rgba(255,255,255,0)');
          sg.addColorStop(0.3, 'rgba(240,253,255,0.78)');
          sg.addColorStop(0.7, 'rgba(255,255,255,0.88)');
          sg.addColorStop(1, 'rgba(255,255,255,0)');
        } else {
          sg.addColorStop(0, 'rgba(130,226,240,0)');
          sg.addColorStop(0.5, 'rgba(195,248,255,0.48)');
          sg.addColorStop(1, 'rgba(130,226,240,0)');
        }
        ctx.fillStyle = sg;
        ctx.fillRect(sx, oy, sw, sh);
      };
      drawStreak(sy);
      if (sy + sh > 512) drawStreak(sy - 512);
    }
  }

  // =========================================================================
  // 22. 銀白海濱芒草羽穗 (pampasGrassMap, 256x256 Alpha Cutout)
  // =========================================================================
  const pampasGrassCanvas = makeCanvas(256, 256);
  {
    const ctx = pampasGrassCanvas.getContext('2d');
    ctx.clearRect(0, 0, 256, 256);

    // 基部修長綠葉叢
    for (let i = 0; i < 16; i++) {
      const t = i / 15;
      const bx = 92 + t * 72;
      const lean = (t - 0.5) * 145;
      const h = 86 + hash2(i, 4.7) * 54;
      const g = ctx.createLinearGradient(bx, 256, bx + lean, 256 - h);
      g.addColorStop(0, '#366838');
      g.addColorStop(0.6, '#629c52');
      g.addColorStop(1, '#9cc972');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(bx - 4, 256);
      ctx.quadraticCurveTo(bx + lean * 0.45, 256 - h * 0.72, bx + lean, 256 - h);
      ctx.quadraticCurveTo(bx + lean * 0.4 + 4, 256 - h * 0.52, bx + 4, 256);
      ctx.fill();
    }

    // 3 支優雅弧形垂墜的銀白／奶油金芒草羽穗
    const plumes = [
      { bx: 112, tipX: 62, tipY: 36, dir: -1 },
      { bx: 128, tipX: 142, tipY: 16, dir: 1 },
      { bx: 144, tipX: 204, tipY: 54, dir: 1 },
    ];
    for (const pl of plumes) {
      ctx.strokeStyle = '#9ca878';
      ctx.lineWidth = 3.2;
      ctx.beginPath();
      ctx.moveTo(pl.bx, 254);
      ctx.quadraticCurveTo((pl.bx + pl.tipX) * 0.5, 130, pl.tipX, pl.tipY + 42);
      ctx.stroke();

      // 蓬鬆柔和放射羽毛狀芒草穗 (避免平行斑馬紋)
      const plumeCx = pl.tipX + pl.dir * 3;
      const plumeCy = pl.tipY + 34;
      const pg = ctx.createRadialGradient(plumeCx - pl.dir * 4, plumeCy - 8, 4, plumeCx, plumeCy, 44);
      pg.addColorStop(0.0, 'rgba(255, 253, 246, 0.96)');
      pg.addColorStop(0.55, 'rgba(242, 234, 212, 0.78)');
      pg.addColorStop(1.0, 'rgba(225, 212, 184, 0.0)');
      ctx.fillStyle = pg;
      ctx.beginPath();
      ctx.ellipse(plumeCx, plumeCy, 19, 38, pl.dir * 0.24, 0, Math.PI * 2);
      ctx.fill();

      for (let f = 0; f < 46; f++) {
        const u = f / 45;
        const px = THREE.MathUtils.lerp(pl.tipX - pl.dir * 6, pl.tipX + pl.dir * 10, u);
        const py = pl.tipY + u * 64;
        const spread = (Math.sin(u * Math.PI) * 18 + 3) * (0.72 + hash2(f, pl.bx) * 0.45);
        const tilt = (hash2(f * 2, pl.tipY) - 0.5) * 10;
        ctx.strokeStyle = f % 3 === 0 ? 'rgba(255, 252, 245, 0.85)' : 'rgba(228, 216, 188, 0.68)';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(px, py);
        ctx.quadraticCurveTo(px + pl.dir * spread * 0.55, py - 8, px + pl.dir * spread, py - 12 + tilt);
        ctx.moveTo(px, py);
        ctx.quadraticCurveTo(px - pl.dir * spread * 0.45, py - 6, px - pl.dir * spread * 0.72, py - 9 - tilt * 0.5);
        ctx.stroke();
      }
    }
  }

  // =========================================================================
  // 23. 日式粉藍／淺紫繡球花叢 (hydrangeaMap, 256x256 Alpha Cutout)
  // =========================================================================
  const hydrangeaCanvas = makeCanvas(256, 256);
  {
    const ctx = hydrangeaCanvas.getContext('2d');
    ctx.clearRect(0, 0, 256, 256);

    // 底部深翠鋸齒大葉襯底
    for (let i = 0; i < 14; i++) {
      const ang = (i / 14) * Math.PI * 2;
      const lx = 128 + Math.cos(ang) * 44;
      const ly = 148 + Math.sin(ang) * 32;
      ctx.save();
      ctx.translate(lx, ly);
      ctx.rotate(ang + Math.PI / 2);
      ctx.fillStyle = i % 2 === 0 ? '#2f6e3f' : '#40854a';
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.bezierCurveTo(-24, -18, -22, -46, 0, -56);
      ctx.bezierCurveTo(22, -46, 24, -18, 0, 0);
      ctx.fill();
      ctx.strokeStyle = 'rgba(182, 226, 152, 0.35)';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(0, -4);
      ctx.lineTo(0, -48);
      ctx.stroke();
      ctx.restore();
    }

    // 4 球飽滿繡球花團 (由數十朵四瓣小花拼成)
    const globes = [
      [128, 86, 40, '#8cc8fa'],
      [82, 134, 34, '#a6c4f7'],
      [174, 130, 35, '#82bef2'],
      [128, 154, 36, '#b5b8f5'],
    ];
    for (const [gx, gy, gr, baseHex] of globes) {
      for (let k = 0; k < 22; k++) {
        const ka = hash2(gx + k, gy) * Math.PI * 2;
        const kr = Math.sqrt(hash2(k * 2, gx)) * (gr - 4);
        const fx = gx + Math.cos(ka) * kr;
        const fy = gy + Math.sin(ka) * kr;
        ctx.fillStyle = k % 3 === 0 ? '#d8eeff' : k % 2 === 0 ? baseHex : '#72a8e8';
        for (let p = 0; p < 4; p++) {
          const pa = (p / 4) * Math.PI * 2 + k * 0.4;
          ctx.beginPath();
          ctx.arc(fx + Math.cos(pa) * 5.2, fy + Math.sin(pa) * 5.2, 4.6, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.fillStyle = '#f5f8ff';
        ctx.beginPath();
        ctx.arc(fx, fy, 1.8, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  // =========================================================================
  // 24. 白波斯菊與金黃海濱雛菊野花束 (wildflowerClusterMap, 256x256 Alpha Cutout)
  // =========================================================================
  const wildflowerCanvas = makeCanvas(256, 256);
  {
    const ctx = wildflowerCanvas.getContext('2d');
    ctx.clearRect(0, 0, 256, 256);

    function drawFlower(fx, fy, r, isWhite) {
      const petals = isWhite ? 8 : 12;
      for (let p = 0; p < petals; p++) {
        ctx.save();
        ctx.translate(fx, fy);
        ctx.rotate((p / petals) * Math.PI * 2);
        ctx.fillStyle = isWhite ? (p % 2 === 0 ? '#ffffff' : '#f2f0ea') : (p % 2 === 0 ? '#ffe066' : '#f5c638');
        ctx.beginPath();
        ctx.ellipse(0, -r * 0.65, r * 0.28, r * 0.52, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
      ctx.fillStyle = isWhite ? '#f2ba36' : '#c9841e';
      ctx.beginPath();
      ctx.arc(fx, fy, r * 0.34, 0, Math.PI * 2);
      ctx.fill();
    }

    // 修長綠莖與羽狀細葉
    const stems = [
      [128, 252, 72, 92, true, 22],
      [128, 252, 128, 52, true, 25],
      [128, 252, 184, 88, false, 20],
      [128, 252, 54, 152, false, 18],
      [128, 252, 108, 126, false, 19],
      [128, 252, 162, 146, true, 20],
      [128, 252, 202, 158, false, 17],
    ];
    for (const [x0, y0, x1, y1] of stems) {
      ctx.strokeStyle = '#4f8f44';
      ctx.lineWidth = 4.2;
      ctx.beginPath();
      ctx.moveTo(x0, y0);
      ctx.quadraticCurveTo((x0 + x1) * 0.5, (y0 + y1) * 0.5 + 16, x1, y1);
      ctx.stroke();
    }
    // 底部細草襯托
    for (let i = 0; i < 18; i++) {
      const bx = 46 + (i / 17) * 164;
      const lean = (i - 8.5) * 8;
      const h = 58 + hash2(i, 7.1) * 52;
      ctx.strokeStyle = i % 2 === 0 ? '#5ea64e' : '#3d7d3d';
      ctx.lineWidth = 4.8;
      ctx.beginPath();
      ctx.moveTo(bx, 256);
      ctx.quadraticCurveTo(bx + lean * 0.5, 256 - h * 0.6, bx + lean, 256 - h);
      ctx.stroke();
    }
    for (const [, , x1, y1, isWhite, r] of stems) {
      drawFlower(x1, y1, r, isWhite);
    }
  }

  // =========================================================================
  // 25. 日本黑尾鷗翅膀羽衣貼圖 (seagullWingMap, 256x256)
  // UV.x: 0 = 翼根 -> 1 = 翼尖; UV.y: 0 = 後緣 -> 1 = 前緣
  // =========================================================================
  const seagullWingCanvas = makeCanvas(256, 256);
  {
    const ctx = seagullWingCanvas.getContext('2d');
    const bg = ctx.createLinearGradient(0, 0, 256, 0);
    bg.addColorStop(0.0, '#eef3f7');
    bg.addColorStop(0.45, '#c8d2dc');
    bg.addColorStop(0.72, '#a4b0bc');
    bg.addColorStop(0.76, '#262d36');
    bg.addColorStop(1.0, '#181d24');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, 256, 256);

    // 內段白色前緣高光與後緣白邊
    ctx.fillStyle = 'rgba(255, 255, 255, 0.72)';
    ctx.fillRect(0, 0, 178, 22);
    ctx.fillRect(0, 232, 162, 24);

    // 層層飛羽羽片細節線條
    for (let f = 0; f < 14; f++) {
      const fx = 16 + f * 17;
      ctx.strokeStyle = fx > 186 ? 'rgba(255,255,255,0.16)' : 'rgba(72, 86, 102, 0.28)';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(fx, 18);
      ctx.quadraticCurveTo(fx + 10, 128, fx - 4, 248);
      ctx.stroke();
    }

    // 經典黑尾鷗白色翼尖圓斑 (White Mirrors)
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.ellipse(234, 62, 9, 14, -0.3, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(222, 118, 7, 11, -0.3, 0, Math.PI * 2);
    ctx.fill();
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
    basaltRockMap: toTexture(basaltCanvas, { srgb: true, repeatX: 2, repeatY: 2, anisotropy: aniso }),
    basaltRockBumpMap: toTexture(basaltBumpCanvas, { srgb: false, repeatX: 2, repeatY: 2, anisotropy: aniso }),
    rockWaterlineMap: toTexture(rockWaterlineCanvas, { srgb: true, repeatX: 2, repeatY: 1, anisotropy: aniso }),
    cliffGrassMap: toTexture(cliffGrassCanvas, { srgb: true, repeatX: 12, repeatY: 12, anisotropy: aniso }),
    cliffGrassBumpMap: toTexture(cliffGrassBumpCanvas, { srgb: false, repeatX: 12, repeatY: 12, anisotropy: aniso }),
    barkMap: toTexture(barkCanvas, { srgb: true, repeatX: 2, repeatY: 4, anisotropy: aniso }),
    barkBumpMap: toTexture(barkBumpCanvas, { srgb: false, repeatX: 2, repeatY: 4, anisotropy: aniso }),
    pineNeedleMap: toTexture(pineNeedleCanvas, { srgb: true, anisotropy: aniso }),
    broadleafMap: toTexture(broadleafCanvas, { srgb: true, anisotropy: aniso }),
    coastalGrassMap: toTexture(coastalGrassCanvas, { srgb: true, anisotropy: aniso }),
    pampasGrassMap: toTexture(pampasGrassCanvas, { srgb: true, anisotropy: aniso }),
    hydrangeaMap: toTexture(hydrangeaCanvas, { srgb: true, anisotropy: aniso }),
    wildflowerClusterMap: toTexture(wildflowerCanvas, { srgb: true, anisotropy: aniso }),
    seagullWingMap: toTexture(seagullWingCanvas, { srgb: true, anisotropy: aniso }),
    waterfallMap: toTexture(waterfallCanvas, { srgb: true, repeatX: 1, repeatY: 2, anisotropy: aniso }),
  };
}
