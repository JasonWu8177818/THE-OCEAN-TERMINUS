# 日式二次元即時 3D 網頁場景技術與美術藍圖（WebGL / Three.js 單檔離線架構）

> 本文件整理自 **《海之終站 · THE OCEAN TERMINUS》** 專案實戰經驗，涵蓋**零依賴單檔交付架構、二次元光影管線、雙通道水體與動漫天空 GLSL 著色器、程式化建模、Web Audio 音效合成**與**硬體 GPU 實機避坑守則**，可直接作為新專案的架構範本與 AI 開發上下文。

---

## 一、技術棧與零依賴單檔交付架構

### 1.1 核心技術棧
| 層級 | 選型 / 版本 | 用途與關鍵優勢 |
| :--- | :--- | :--- |
| **3D 渲染引擎** | `three@^0.187.0` (`WebGLRenderer`) | 支援 `NeutralToneMapping`、`PMREMGenerator`、Custom `ShaderMaterial` 與 `onBeforeCompile` |
| **後製管線** | `EffectComposer` + `UnrealBloomPass` + `ShaderPass` + `OutputPass` | `HalfFloatType` HDR 緩衝 + MSAA 4x 抗鋸齒 + 電影級調色 |
| **打包建置** | `esbuild@^0.25.0` (IIFE 格式壓縮) | 將 Three.js 與所有模組打包為單一 JS 字串，零 CDN、可 `file://` 離線開啟 |
| **紋理生成** | 原生 `Canvas 2D` (`THREE.CanvasTexture`) | 100% 離線程式化繪製石材、木紋、屋瓦、字體招牌、海報與花瓣 |
| **環境音效** | 原生 `Web Audio API` | 100% 離線即時合成海浪、微風、五聲音階玻璃風鈴與細雨白噪音 |
| **UI 介面** | 原生 HTML5 / CSS3 (`backdrop-filter`) | 極簡半透明毛玻璃攝影模式介面，零前端框架負擔 |

### 1.2 推薦模組目錄骨架
```text
project-root/
├── package.json            # "type": "module", build: "node build.mjs"
├── build.mjs               # esbuild IIFE 單檔內嵌打包 + 零外部 URL 稽核
├── concepts/               # 視覺基準概念圖與結構化 Prompt
└── src/
    ├── index.html          # /* __INLINE_CSS__ */ 與 // __INLINE_JS__ 佔位符
    ├── styles.css          # 全螢幕 Canvas + 毛玻璃攝影 UI
    ├── main.js             # Renderer / Water FBO / Composer / Camera / Loop
    ├── core/
    │   ├── atmospheres.js      # 多時段氛圍預設庫與平滑插值引擎
    │   ├── animeShaderSetup.js # 全域 Shared Uniforms 與 onBeforeCompile 二次元材質擴充
    │   ├── textures.js         # Canvas 2D 離線 PBR 紋理生成工廠
    │   └── audio.js            # 純 Web Audio 程式化音景合成器
    ├── shaders/
    │   ├── ocean.js            # 雙通道折射/反射/焦散/尾跡海洋著色器
    │   └── skyClouds.js        # 三段大氣散射/立體積雨雲/星空銀河著色器
    └── world/
        ├── seabedAndTrack.js   # 地形、水下焦散材質注入、軌道曲線與接觸網
        ├── station.js          # 建築、鑄鐵雕花、時鐘、風鈴、燈光與道具
        ├── train.js            # 載具幾何、過彎轉向架、滑門動畫與狀態機
        ├── floraAndVista.js    # 變徑樹幹、球面法線花冠、遠方燈塔與群島
        └── particles.js        # 實例化花瓣、跟隨相機 Shader 雨絲、水花、飛鳥
```

### 1.3 單一離線 HTML 打包關鍵要點 (`build.mjs`)
1. **跳脫字串中的 `</script>`**：壓縮後的 JS 若包含 `</script` 字樣會提前終止 HTML `<script>` 標籤，必須跳脫：
   ```js
   const safeJsCode = result.outputFiles[0].text.replace(/<\/script/gi, '<\\/script');
   ```
2. **使用函式替換避免 `$` 符號誤判**：`String.prototype.replace(token, () => code)` 可防止壓縮碼中的 `$&`、`$'` 觸發正則替換異常。
3. **零外部網路依賴稽核**：在打包完成後掃描 `https?://`，僅排除 Three.js/SVG 內部必備的 W3C XML Namespace（`http://www.w3.org/2000/svg`、`http://www.w3.org/1999/xlink`、`http://www.w3.org/1999/xhtml`），確保無任何外部 CDN 或字型請求殘留。

---

## 二、二次元開放世界 3D 光影與色彩管線

### 2.1 二次元理想化光影哲學
不同於寫實 PBR 容易出現的「死黑陰影」與「灰髒中間調」，日式動畫電影美學的核心在於：
1. **冷暖雙色調補光（Warm-Cool Split-Toning）**：主光（太陽）使用溫暖象牙/橘金色，背光陰影面不降為黑灰，而是注入清透的天空青藍色（`uAnimeShadowTint`）。
2. **朝天菲涅爾邊緣光（Sky Rim Light）**：依據世界空間法線朝天分量 (`animeN.y * 0.5 + 0.5`) 疊加柔和的空氣邊緣輪廓光，讓建築、列車與礁石在逆光下依然通透立體。
3. **植被逆光次表面散射（Foliage SSS）**：櫻花與草叢在逆光方向 (`dot(V, -sunDir)`) 透出粉白或嫩綠暖光。

### 2.2 通用二次元材質擴充器 (`enhanceAnimeMaterial`)
透過 `material.onBeforeCompile` 為所有 `MeshStandardMaterial` / `MeshPhysicalMaterial` 統一注入全域動態參數，並務必實作 `customProgramCacheKey()` 避免相同基礎材質共用錯誤變體的 Shader Program：

```js
// 關鍵注入點：
// 1. 頂點著色器 '#include <begin_vertex>'：依 uTime 與世界座標計算風場搖曳 (需支援 USE_INSTANCING)
// 2. 頂點著色器 '#include <worldpos_vertex>'：輸出 vAnimeWorldNormal 與 vAnimeWorldPos
// 3. 片段著色器 '#include <roughnessmap_fragment>'：依 uWetness 動態壓低粗糙度，呈現雨天濕潤反光
// 4. 片段著色器 '#include <opaque_fragment>'：計算冷色陰影補色、朝天 Rim Light 與植物 SSS
```

> **重要提示**：Three.js r160+ 已移除 `output_fragment`，所有自訂光照結算請統一注入在 `#include <opaque_fragment>` 之前。

### 2.3 渲染器與後製管線配置
- **Renderer 設定**：
  - `antialias: false`（因後製 `EffectComposer` 自行建立 MSAA RenderTarget，關閉主畫布預設 MSAA 可節省顯存）。
  - `renderer.toneMapping = THREE.NeutralToneMapping`（保留二次元高飽和色彩純度，避免 `ACESFilmicToneMapping` 在高亮度下將粉紅櫻花與碧海色相偏移成橘黃）。
  - `renderer.shadowMap.type = THREE.PCFShadowMap`（避免已棄用的 `PCFSoftShadowMap` 警告）。
  - `renderer.shadowMap.autoUpdate = false` + `renderer.info.autoReset = false`（由水體/主迴圈精準控制陰影更新次數，避免重複繪製浪費效能）。
- **環境貼圖烘焙節流**：
  - 利用 `PMREMGenerator.fromScene(envScene)` 將純天空穹頂即時烘焙為 `scene.environment`（`scene.environmentIntensity = 0.55`），提供金屬與玻璃真實環境反射。
  - 氛圍切換插值期間每 `12` 幀才重新烘焙一次，過渡結束後執行最終烘焙並停用，確保 60fps 絲滑過渡。
- **HDR 後製鏈順序**：
  1. `composerRT`：`WebGLRenderTarget(w * PR, h * PR, { type: THREE.HalfFloatType, samples: 4 })`
  2. `RenderPass(scene, camera)`
  3. `UnrealBloomPass(resolution, strength, radius, threshold)`
  4. `gradePass`：微調飽和度（晴天 `1.08`、雨天 `0.96`）與柔和電影暗角（`uVig = 0.28`）
  5. `OutputPass()`：統一執行 Tone Mapping 與 sRGB 轉換

### 2.4 多時段氛圍預設與防過曝參數表
透過 `AtmosphereController` 對所有顏色與數值進行 `smoothstep` 插值（速度約 `0.65/s`）。以下為實機驗證過、絕不過曝且保持通透層次的參考參數：

| 氛圍 ID | 名稱 | Bloom 強度 / 閾值 | 曝光 (`exposure`) | 陰影補色 (`animeShadowTint`) | 天頂 / 地平線色 | 人工燈光 (`artificialLight`) |
| :--- | :--- | :---: | :---: | :---: | :---: | :---: |
| `afternoon` | 晴朗午後 | `0.24` / `0.96` | `0.88` | `#4f8ec4` | `#1868d6` / `#ccf0ff` | `0.12` |
| `sunset` | 浪漫黃昏 | `0.28` / `0.94` | `0.90` | `#5d5794` | `#2c3b82` / `#ffd28a` | `0.78` |
| `twilight` | 藍調時分 | `0.32` / `0.88` | `0.94` | `#2d4b8e` | `#101e52` / `#ee8da4` | `1.05` |
| `night` | 繁星夏夜 | `0.36` / `0.85` | `0.96` | `#1a3266` | `#050b1f` / `#1c4073` | `1.25` |
| `rain` | 微雨海岸 | `0.24` / `0.92` | `0.92` | `#4d6f8c` | `#4e6b85` / `#bfd3e0` | `0.92` |

---

## 三、核心自訂 GLSL 著色器工法（海洋與天空）

### 3.1 雙通道寶石水體渲染管線 (`src/shaders/ocean.js`)
要同時達成「近處水下物體清晰見底」與「遠處倒映天空與建築」，需採雙離屏 RenderTarget 架構：
1. **Pass 1 — 水下折射與深度 FBO (`refrRT` + `DepthTexture`)**：隱藏水面網格，以主相機渲染水下海床、鐵軌、枕木與礁石。
2. **Pass 2 — 平面鏡像反射 FBO (`reflRT`)**：將虛擬相機對稱翻轉至水面對側（$Y = 0$），搭配 `renderer.clippingPlanes = [Plane(0, 1, 0, 0.04)]` 裁切水下幾何，渲染天空、雲朵、建築與載具倒影。
3. **Shader 關鍵光學處理**：
   - **世界空間真實垂直水深重建**：避免斜視角下光徑膨脹造成近岸水色過深：
     ```glsl
     vec3 rayDir = normalize(vWorldPos - cameraPosition);
     vec3 camFwd = -vec3(viewMatrix[0][2], viewMatrix[1][2], viewMatrix[2][2]);
     float sceneDist = sceneDepthEye / max(dot(rayDir, camFwd), 0.05);
     float sceneY = cameraPosition.y + rayDir.y * sceneDist;
     float verticalDepth = rawSceneDepth > 0.9999 ? 12.0 : max(0.0, vWorldPos.y - sceneY);
     ```
   - **防前景折射鬼影保護**：若折射 UV 偏移後採樣到的深度比水面還近（打到橋墩或船/車身），立即退回未偏移的 `screenUv`。
   - **Beer-Lambert 寶石吸收曲線**：`absorption = vec3(0.72, 0.24, 0.19)`，紅光快速衰減而保留清澈青綠藍光，近處呈現水晶通透感，遠處依序過渡至蒂芬妮藍與深群青。
   - **動態水下焦散 (`applyUnderwaterCaustics`)**：在水下物體（海床、枕木、石墩）材質上於 `vAnimeWorldPos.y < 0.04` 處疊加雙層反向移動的 Voronoi 細胞邊緣干涉網格。
   - **跟隨環境亮度的泡沫與動態交互**：泡沫色乘上 `dayLum`（避免夜間泡沫發光死白）；傳入載具頭尾座標與速度向量計算開爾文 V 字尾跡，並在雨天疊加 3x3 網格同心圓雨滴漣漪。

### 3.2 日式動畫巨型積雨雲與星空穹頂 (`src/shaders/skyClouds.js`)
- **避免天頂投影拉伸**：若僅用 `dir.xz / dir.y` 投影平面雲，接近地平線的積雨雲塔會嚴重拉扁。本專案改用**方位角與仰角座標** `(az = atan(dir.x, -dir.z + 1e-5), el = dir.y)` 構建多層圓球雲包堆疊而成的遠海花椰菜狀積雨雲塔，並將高空輕柔捲雲與雲塔分層處理。
- **三階動漫雲朵著色**：混合高度漸層、太陽方向投影與 FBM 細節產生柔和明暗塊面，並在雲朵邊緣疊加 `uCloudSilver` 逆光銀邊，低仰角柔和混入 `uSkyHorizon` 水氣霧。
- **夜間星辰與銀河**：在 `uStarVisibility > 0.01` 時，以 3D 網格細胞雜訊產生閃爍星點，並沿斜軸疊加低頻 FBM 銀河星雲光帶。

---

## 四、程式化 3D 建模與離線紋理技法

### 4.1 精細程式化建模原則
- **杜絕生硬等粗幾何體**：
  - 樹幹與枝條使用自訂 `createTaperedBranchGeo` 沿 `CatmullRomCurve3` 與 Frenet Frame 進行半徑漸細放樣。
  - 車頭流線曲面與拱形屋頂使用 `THREE.Shape` + `ExtrudeGeometry`（開啟 `bevelEnabled: true` 圓角倒角）。
  - 雕花鑄鐵托架、金邊徽飾與接觸網使用 `TubeGeometry` 沿 3D 曲線生成。
- **真實簍空結構替代貼圖假窗**：載具側牆依門洞與窗柱分段建構，搭配透明 `MeshPhysicalMaterial` 玻璃，讓室內暖燈、座椅與吊環從外部清晰可見。
- **曲線貼合運動學**：長車身載具的兩個轉向架分別獨立查詢 `getTrackPose(z ± BOGIE_OFFSET)`，再反推車體中心與偏航角 `atan2(dx, dz)`，確保過彎時輪緣嚴絲合縫貼合雙軌。

### 4.2 二次元蓬鬆樹冠核心秘訣：球面化法線 (Spherized Normals)
交叉面片組成的花冠若保留原始平面法線，會出現雜亂破碎的陰影接縫。**解決方案**：
1. 將 4 片微幅外凸的交叉面片合併為單一花簇幾何體。
2. 將所有頂點法線覆寫為**由花簇球心向外偏上的統一球面向量**：
   ```js
   v.set(pos.getX(i), pos.getY(i) + 0.38, pos.getZ(i)).normalize();
   norm.setXYZ(i, v.x, v.y, v.z);
   ```
3. 以 `InstancedMesh` 依黃金螺旋球殼分佈密集生成數千簇花團，並透過 `setColorAt` 依高度賦予底層櫻桃粉至頂層粉白的漸層，結合 `foliageSSS` 即可呈現動畫電影般的軟綿花海。

### 4.3 離線 Canvas 2D 紋理色彩空間規範 (`src/core/textures.js`)
- **色彩貼圖**（磚牆、木紋、屋瓦、招牌、時鐘、海報、花瓣、沙地）：必須設定 `tex.colorSpace = THREE.SRGBColorSpace`，否則在中灰調會顯得過亮發白。
- **數據貼圖**（`bumpMap`、`normalMap`、`roughnessMap`）：必須保持 `THREE.NoColorSpace`。
- 所有平鋪貼圖應設定 `anisotropy = Math.min(renderer.capabilities.getMaxAnisotropy(), 8)`，避免低角度看月台或軌道時紋理模糊。

---

## 五、動態世界、多視角運鏡與純程式化音效

### 5.1 狀態機與動態生態
- **載具運行狀態機**：`APPROACHING` → `DECELERATING`（平方根平滑煞車曲線 $\sqrt{remain \cdot k}$）→ `OPENING` → `DOCKED` → `CLOSING` → `DEPARTING`，全程連動車輪轉速、車內吊環慣性擺動與海面 V 字尾跡。
- **跟隨相機的無限粒子框 (`particles.js`)**：細雨使用 `LineSegments` 搭配 Vertex Shader 進行邊界取模循環（`floor((uCam - w) / box + 0.5) * box`），只需 3,200 根線段即可在相機移動到任何位置時維持綿密均勻的雨幕。

### 5.2 多模式攝影與極簡 UI
- **視角模式矩陣**：Orbit 預設補間（主視覺 / 低角度 / 鳥瞰）、第一人稱邊界漫步（`WASD` + 拖曳環視 + `clamp` 限制於月台範圍）、載具跟拍（`localToWorld` 阻尼平滑追隨）、車廂內觀景、自動電影巡禮（多組 `SHOTS` 推軌平滑切換）。
- **壁紙拍攝**：`H` 鍵切換隱藏所有 UI，點擊拍攝按鈕執行 `canvas.toBlob(..., 'image/png')` 直接下載當幀無 UI 高清圖（注意要在主迴圈 `composer.render()` 完成當幀立刻呼叫）。

### 5.3 純 Web Audio 離線音景 (`src/core/audio.js`)
- **無縫循環粉紅雜訊緩衝**：生成 4 秒粉紅雜訊並在首尾 0.15 秒做線性交叉淡化，徹底消除 `loop = true` 的接縫爆音。
- **環境層分軌**：海浪（`lowpass` + `0.13 Hz` LFO 潮汐呼吸）、海風（`bandpass 920 Hz`）、細雨（`bandpass 2100 Hz` 隨 `rainIntensity` 調節）、載具破水聲（隨車速與相機距離衰減）。
- **風鈴與提示音**：使用 `D` 大調五聲音階搭配 `baseFreq * 2.756` 非整數倍正弦泛音模擬玻璃清脆共振。

---

## 六、實戰避坑與硬體 GPU 防護清單（關鍵經驗）

### 6.1 【必讀】MSAA 4x + `HalfFloatType` + `UnrealBloomPass` 下的 `NaN` 畫面遮蔽陷阱
**現象**：在軟體渲染（SwiftShader）完全正常，但在真實硬體 GPU（Direct3D11 / ANGLE）切換特定光影時，畫面右半邊或全螢幕突然變成純背景色（`RGBA(0,0,0,0)`）。
**根因**：當 `HalfFloatType` RenderTarget 開啟 `samples: 4` MSAA 時，三角形邊緣的多重採樣外插（Centroid/Edge Extrapolation）會讓某些 Varying（如 `vUv.y == 0`）短暫變成微小的負數，或讓 `normalize()` 的輸入變成零向量。一旦片段著色器算出 `NaN`（例如 `pow(負數, 小數)` 或 `0.0 / 0.0`），該 `NaN` 像素會被 `UnrealBloomPass` 的 5 層高斯模糊**擴散數百至上千像素**，導致大片畫面被 `OutputPass` 毀損遮蔽！

**GLSL Zero-NaN 防禦鐵律（所有專案著色器必檢）**：
1. **所有 `pow(base, exp)` 必須保護底數**：
   ```glsl
   pow(max(base, 1e-5), exp) // 即使看似 >= 0，MSAA 外插仍可能使其為負！
   ```
2. **所有 `normalize(v)` 在可能出現零向量的場合改用安全除法**：
   ```glsl
   vec3 safeNormalize(vec3 v) { return v / max(length(v), 1e-4); }
   ```
3. **避免 `atan(0.0, 0.0)`**：`atan(dir.x, -dir.z + 1e-5)`（特別是在 `PMREMGenerator` 渲染朝天/朝地 CubeMap 中心像素時）。
4. **所有 `sqrt(x)` 保護負值**：`sqrt(max(x, 0.0))`。
5. **非線性透明幾何邊緣軟化**：如光束錐體底端 `vUv.y = 0` 處，務必額外乘上 `smoothstep(0.0, 0.04, clamp(vUv.y, 0.0, 1.0))`。

### 6.2 Three.js 渲染與幾何常見陷阱
- **水下遠景島嶼出現方形海面色塊**：若以 `PlaneGeometry` 塑形遠處島嶼，外緣未下潛夠深時，水體折射深度檢查會揭露整張方形底面。應確保包絡函數外圍強力下潛（如 `- (1.0 - env) * 4.5`）至遠低於水深吸光極限。
- **ShaderMaterial 的 Tone Mapping 缺失**：獨立 `ShaderMaterial`（如天空與海洋）若未加上結尾兩行：
  ```glsl
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  ```
  色調將不會經過 `NeutralToneMapping` 與輸出色彩空間編碼，導致與場景物件亮度嚴重脫節（注意：在 `EffectComposer` 內這兩行會自動轉為線性傳遞並交由 `OutputPass` 統一結算）。
- **離屏渲染與 `autoUpdate`**：在每幀渲染 `refrRT` 與 `reflRT` 前才設 `renderer.shadowMap.needsUpdate = true` 一次，可避免同一幀跑三次 Shadow Map Pass。

### 6.3 雙軌視覺驗證標準
1. **概念圖基準驗證**：建立固定目標構圖後，以多視角自動化截圖逐張比對（構圖 → 光影 → 材質 → 細節），不以「程式無報錯」當作完成。
2. **軟體 + 硬體 GPU 雙軌測試**：不可只依賴 `--use-angle=swiftshader` 截圖，必須使用本機硬體 GPU 跑一遍所有氛圍/鏡頭切換與動態過渡，驗證 `blankPct === 0%` 與 `0 errors`。

---

## 七、新專案快速套用檢查表（Quick-Start Checklist）

- [ ] **專案建置**：初始化 `package.json`（`three` + `esbuild`），實作 `build.mjs` 並加入外部 URL 零依賴稽核。
- [ ] **色彩與後製定錨**：設定 `NeutralToneMapping`、`PCFShadowMap`、4x MSAA `HalfFloatType` `EffectComposer` 與 `bloomThreshold >= 0.85`。
- [ ] **全域二次元材質系統**：建立 `createSharedAnimeUniforms` 與 `enhanceAnimeMaterial`（含 `customProgramCacheKey`、`uAnimeShadowTint`、`uRimColor`、`uWetness`）。
- [ ] **天空與水體核心**：套用 `skyClouds.js`（方位角雲塔 + `PMREMGenerator` 環境烘焙）與雙通道 `ocean.js`（折射深度 + 平面反射 + 焦散）。
- [ ] **植物與建築細節**：樹冠全面採用**球面化法線 `InstancedMesh`** 搭配 `foliageSSS`；離線紋理區分 `SRGBColorSpace` 與 `NoColorSpace`。
- [ ] **GLSL Zero-NaN 掃描**：全域搜尋所有 `.js` 著色器中的 `pow(`、`normalize(`、`sqrt(`、`atan(`，確認皆已加上下限防護。
- [ ] **雙軌實機測試**：在硬體 GPU 瀏覽器下遍歷切換所有時段氛圍與鏡頭模式，確認無遮蔽、無穿模、無 Console Error。
