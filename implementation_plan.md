# 《海之終站 · THE OCEAN TERMINUS》技術與美術實作計畫

## 專案目標與核心美學定位

本專案旨在打造一個可直接離線開啟（`file://` 零外部依賴、無需伺服器與網路）的**單一完整 HTML 即時 3D 互動場景**，呈現「浸沒於寶石般清澈淺海中的鐵路、被櫻花與海風環繞的日式沿海小站，以及緩緩駛向海天盡頭的復古電車」。

視覺核心鎖定**高品質日式二次元開放世界遊戲與動畫電影環境美學**（融合新海誠式的通透大氣色彩、吉卜力海上鐵路的浪漫敘事，以及現代二次元開放世界遊戲的細膩風格化 PBR 光影）：
- **拒絕廉價幾何堆砌與塑膠感**：全面採用曲線放樣（Extrude / Lathe / Tube / Spline）、圓角倒角（Bevel）、法線球面化花冠（Spherized Normals）與高解析度 Canvas 程式化材質貼圖（木紋、瓦片、鑄鐵、金屬飾條、盲道磚、日英站牌與海報）。
- **拒絕死黑陰影與灰暗寫實**：所有受光材質皆注入**二次元冷暖雙色調光影（Warm Sun / Cool Sky Split-Toning）**、柔和半蘭伯特（Half-Lambert）漫射過渡與菲涅爾環境邊緣光（Rim Light）。
- **靈魂級雙通道海洋渲染**：透過離屏折射深度緩衝（Refraction & Depth FBO）與平面鏡像反射緩衝（Planar Reflection FBO），同時實現「近處如水晶寶石般清澈見底、水下鐵軌枕木與動態焦散清晰可見」與「遠處倒映巨雲櫻花並過渡至深邃蔚藍」的頂級海面表現。

---

## User Review Required

> [!IMPORTANT]
> **單一離線 HTML 打包與工作區交付形式**
> 為同時確保「程式碼架構高度模組化、易於精細打磨」與「最終交付單一完整、可離線運行的 HTML 檔案」，我們將在系統暫存區（`scratch/`）使用模組化架構搭配 `esbuild` 將 **Three.js (r186 WebGLRenderer + PostProcessing Addons)**、所有自訂 GLSL Shaders、程式化建模器、Canvas 紋理生成器與 Web Audio 音效合成器完整內嵌編譯，最終於您的專案目錄產出**單一零外部依賴檔案**：`THE_OCEAN_TERMINUS.html`。直接雙擊即可在任何現代瀏覽器離線運行。

---

## Open Questions

> [!NOTE]
> 在開始實作前，想請您確認以下 3 項設計偏好（若無特別指定，我們將依推薦預設執行）：
> 1. **工作區檔案保留方式**：您希望工作區最終**僅保留單一乾淨的成品檔案 `THE_OCEAN_TERMINUS.html`**（推薦），還是希望同時在工作區保留編譯前的 `src/` 模組原始碼資料夾？
> 2. **列車塗裝與車站命名**：預設採用**「翡翠綠 × 象牙白 × 香檳金飾條」**的雙節復古流線電車，站名牌題字為**「海の終駅 · THE OCEAN TERMINUS」**，是否符合您的期待？
> 3. **預設音效行為**：內建純 Web Audio 合成的海浪、海風、日式玻璃風鈴與列車涉水軌道聲，預設於使用者首次點擊畫面或開啟音效按鈕時柔和淡入，是否合適？

---

## 系統架構與渲染管線設計

```mermaid
flowchart TD
    subgraph OfflineHTML["單一離線檔案 THE_OCEAN_TERMINUS.html"]
        Core["內嵌 Three.js Core + EffectComposer + OrbitControls"]
        TexGen["Procedural Texture Atlas Generator (Canvas 2D -> Data Textures)"]
        Audio["Procedural Web Audio Soundscape (海浪 / 海風 / 玻璃風鈴 / 列車聲)"]
        State["Time-of-Day & Weather Engine (5 種氛圍平滑插值) + Train FSM"]
    end

    subgraph Modeling["精細程式化 3D 資產層"]
        Train["雙節復古海上電車 (圓潤車頭 / 轉向架車輪 / 滑動車門 / 集電弓 / 完整暖色內裝)"]
        Station["日式海岸車站 (入母屋瓦頂 / 鑄鐵雕花雨棚 / 雙面時鐘 / 發光站牌 / 咖啡窗 / 風鈴 / 長椅)"]
        Track["海中延伸鐵道 (工字鋼軌 / 枕木 / 碎石道床 / 架空接觸網與垂度電線)"]
        Nature["自然景觀 (分形彎曲櫻花樹 + 次表面感花冠 / 野花蘆葦 / 水下沙紋礁石 / 遠方燈塔與群島)"]
        Dynamic["動態粒子與生物 (3D 風場櫻花飄落 + 海面漂浮花瓣 / 列車涉水水花與尾跡 / 飛翔海鳥)"]
    end

    subgraph Pipeline["多通道電影級即時渲染管線 (WebGL 2)"]
        Pass1["Pass 1: Underwater Refraction & Depth FBO (渲染水下鐵軌、枕木、沙紋與深度圖)"]
        Pass2["Pass 2: Planar Mirror Reflection FBO (鏡像相機渲染天空巨雲、櫻花、車站與列車倒影)"]
        Pass3["Pass 3: Main HDR Scene Pass (雙通道寶石海洋 Shader + 動漫積雲天空穹頂 + 二次元風格化光影)"]
        Pass4["Pass 4: Post-Processing (MSAA -> UnrealBloom 柔光 -> Anime Filmic 調色與暗角 -> Output)"]
    end

    Core --> TexGen --> Modeling
    State --> Modeling
    State --> Pipeline
    Modeling --> Pass1 --> Pass2 --> Pass3 --> Pass4
```

---

## Proposed Changes

專案開發將透過 `scratch/build_src/` 進行高內聚模組開發並自動打包輸出至工作區最終交付檔案。

### 1. 交付目標與單檔建置系統

#### [NEW] [THE_OCEAN_TERMINUS.html](file:///c:/Users/Jason/Desktop/AI_Project/THE%20OCEAN%20TERMINUS/THE_OCEAN_TERMINUS.html)
- 最終交付於工作區的單一完整離線 HTML 檔案。
- 內嵌完整 CSS（極簡磨砂玻璃攝影 UI、優雅日英排版過渡動畫）、打包壓縮後的內嵌 JavaScript（含 Three.js 與全部場景系統）及所有 GLSL 著色器字串，不含任何外部 URL、`<link>` 或 CDN `<script>`。

---

### 2. 靈魂渲染層：雙通道寶石海洋、水下焦散與日式動畫積雲天空

#### 海洋自訂著色器（Ocean Custom GLSL Shader）
海洋是本作品的最高視覺重心，絕不使用單調半透明平面，而是結合多層物理與二次元美學特徵：
- **頂點與法線層**：結合 4 組方向性 Gerstner Waves（微幅海面起伏，確保不淹沒軌道結構的精緻比例）與雙層次流動 FBM 法線場，營造清澈平靜海灣的細膩微波。
- **水下折射與 Beer-Lambert 寶石色深吸收**：讀取 `uRefractionMap` 與 `uDepthMap` 計算真實水體光徑厚度，讓近處水下鋼軌、枕木與沙紋如水晶般清晰，並隨深度自然過渡至寶石青綠（Turquoise）與遠洋群青（Ultramarine）。
- **雙層動態水下焦散（Underwater Caustics）**：於水下道床、沙地與枕木投射隨波光干涉游移的明亮焦散光網，並隨水深自然衰減。
- **菲涅爾鏡像反射與碎鑽波光（Anime Sun Glints）**：依據視角掠射角混合 `uReflectionMap` 實時倒影；高頻微表面法線對齊太陽方向時觸發動畫電影特有的星芒碎鑽高光。
- **岸邊泡沫與列車動態尾跡（Kelvin Wake & Splash）**：根據水深差在礁石、月台橋墩與海岸邊緣生成呼吸感白色泡沫蕾絲，並傳入列車即時世界座標 `uTrainPos` 與速度 `uTrainSpeed`，在車輪前方與兩側海面動態繪製破水波紋與 V 型白色泡沫尾跡。

```glsl
// 海洋 Fragment Shader 核心光學合成示意
float sceneZ = perspectiveDepthToViewZ(texture(uDepthMap, refractedUv).r, uNear, uFar);
float waterZ = perspectiveDepthToViewZ(gl_FragCoord.z, uNear, uFar);
float opticalDepth = max(0.0, waterZ - sceneZ);

// 二次元理想化寶石海水吸收曲線：近處澄澈透明 -> 淺青翡翠 -> 遠洋深蔚藍
vec3 transmittance = exp(-opticalDepth * uAbsorptionCoeffs); // R 吸收快、G/B 通透
vec3 underwaterCol = texture(uRefractionMap, refractedUv).rgb;
vec3 shallowTint = mix(uDeepOceanColor, uGemTurquoiseColor, exp(-opticalDepth * 0.35));
vec3 refractedResult = mix(shallowTint, underwaterCol, clamp(transmittance, 0.0, 1.0));

// 菲涅爾反射、太陽細碎波光、岸邊泡沫與列車尾跡合成
float fresnel = mix(0.03, 0.96, pow(1.0 - max(dot(N, V), 0.0), 4.2));
vec3 waterColor = mix(refractedResult, reflectionCol, fresnel);
waterColor += sunSparkle * uSunColor * 2.4;
waterColor = mix(waterColor, uFoamColor, clamp(shoreFoam + trainWakeFoam, 0.0, 1.0));
```

#### 日式動畫天空與立體巨大積雲（Anime Sky & Volumetric-Feel Cumulonimbus）
- **大氣漸層穹頂**：天頂清透鈷藍、中層明亮天青、海平線柔和乳白水氣散射（Horizon Haze）與太陽方向溫暖光暈（Mie Scattering Halo）。
- **多層次立體積雲著色器與遠景雲牆**：透過多頻 Worley + Perlin FBM 密度場與太陽方向步進採樣（Ray-marched / Layered Billowing Cloud Dome），呈現日式動畫標誌性的**蓬鬆花椰菜狀巨大積雨雲**：具備耀眼金白鑲邊（Silver Lining）、柔和奶油白亮面、通透天藍散射中間調與淡藍紫雲底立體陰影，隨時間緩慢湧動飄移。

---

### 3. 精細程式化建模與環境敘事細節

所有關鍵建築與載具均由多層次零件組合而成，並搭配 Canvas 2D 動態生成的 PBR 貼圖（Albedo / Roughness / Bump / Emissive），確保近距離「月台漫步」與「列車特寫」皆精緻耐看：

| 資產模組 | 建模工法與結構細節 | 材質與二次元光影表現 |
| :--- | :--- | :--- |
| **復古海上電車**<br>（2 節編組） | • **流線圓潤車頭**：`Shape` + 多段 `ExtrudeGeometry` 圓角倒角與弧形擋風玻璃框、排障器、連結器、雨刷、銅框頭尾燈。<br>• **車身與滑動門**：凹槽雙扇自動滑門（獨立可動節點）、鉚釘腰線、拱形大觀景窗、目的地顯示牌。<br>• **車頂與底盤**：精緻菱形集電弓（Pantograph 連桿結構）、散熱格柵、雙轉向架（Bogies）、避震彈簧與隨車速同步旋轉的鋼製車輪。<br>• **溫馨車廂內裝**：暖紅天鵝絨雙人對坐長椅、木質地板與窗台、皮革吊環扶手、暖黃復古壁燈。 | 翡翠綠烤漆（高光清漆感 Clearcoat）、象牙白上半車身、香檳金金屬飾條；車窗具真實透明折射感與菲涅爾天空倒影；黃昏與夜間車廂內裝散發溫暖橘黃透光。 |
| **日式沿海小站**<br>「海の終駅」 | • **月台基座**：浸於淺海中的石砌拱形橋墩與防波石堤、溫潤石板與木棧道月台鋪面、黃色導盲磚與白線安全標記。<br>• **木造候車亭與雨棚**：日式傳統切妻瓦頂（立體波浪屋瓦行列 + 鬼瓦收邊）、復古墨綠鑄鐵雕花立柱與桁架雨棚、木格柵窗。<br>• **車站設施與生活感道具**：雙面復古羅馬數字車站大鐘（指針即時走動）、日英雙語發光站牌、木製候車長椅、隨風擺動的透明玻璃風鈴與短冊、懸掛矮牽牛花籃、復古旅行海報欄、旅人遺留的皮革舊行李箱、透出暖光的車站咖啡小賣部窗口。 | 注入自訂 `onBeforeCompile` 二次元環境光影：陰影面自動帶入天空清涼青藍色調，屋簷與柱腳具備柔和接觸陰影（Contact AO），夜晚路燈與站牌自動點亮暖光。 |
| **浸沒鐵道與架空線** | • **水下至遠洋軌道**：標準工字斷面雙鋼軌（`ExtrudeGeometry`）、做舊混凝土與木質枕木（`InstancedMesh` 延伸數百公尺至海平線消逝點）、水下碎石道床隆起。<br>• **架空接觸網**：沿鐵道單側排列的復古木/鐵線桿、三角懸臂橫樑、陶瓷絕緣子，以及遵循雙曲餘弦懸鏈線（Catenary Curve）的承力索與接觸電線。 | 鋼軌踏面具備細長高光反射太陽與天空；水下部分受水體焦散與青綠吸收影響，呈現夢幻水下軌道奇觀。 |
| **繁茂櫻花樹與海岸景觀** | • **自然彎曲櫻花樹**：3D 樣條曲線遞迴生成自然傾斜向海面伸展的主幹、次枝與細枝；樹冠採用數千簇**球面化法線（Spherized Cluster Normals）**的多層次五瓣櫻花簇 `InstancedMesh`。<br>• **海岸與遠景**：月台後方翠綠緩坡、海濱野花叢與搖曳蘆葦、淺灘礁石群、遠方孤島上的紅白海岸燈塔（含夜間旋轉光束）與多層空氣透視淡藍遠山。 | 櫻花花冠採用**二次元半透明次表面散射著色（Foliage SSS + Rim Tint）**，逆光時花瓣邊緣透出柔和粉白金光，暗部呈溫潤櫻桃粉紫而非髒灰。 |

---

### 4. 動態世界、五種環境氛圍與互動體驗

#### 列車動態循環與涉水物理連動
- **完整進離站循環**：遠方海面駛近 → 減速滑入月台（車輪減速、水花漸收）→ 對位停妥並滑開雙扇車門（駐留賞景）→ 發車提示音與關門 → 緩緩加速破水駛向海天盡頭。
- 提供 UI 快捷控制：**「自然運行 / 立即進站 / 月台駐留定格」**，讓使用者隨時能捕捉列車停靠或破水行駛的最美瞬間。

#### 五種電影級時間與天氣氛圍（平滑過渡）
1. **晴朗午後（Clear Afternoon）**：澄澈夏空、耀眼白雲、寶石透明青綠淺海、金白陽光與紛飛櫻花。
2. **浪漫黃昏（Golden Sunset）**：橘粉霞光染紅巨雲、海面碎金夕陽長路、溫暖逆光剪影與車窗微光。
3. **藍調時分（Twilight Blue Hour）**：新海誠式暮光深藍與紫粉天際、車站月台暖黃路燈與列車車廂燈火通明，極致冷暖對比。
4. **繁星夏夜（Starry Night）**：銀河星空倒映海面、遠方燈塔溫暖旋轉光束、列車頭燈照亮前方淺海軌道與晶瑩水花。
5. **微雨海岸（Gentle Rain）**：煙雨薄霧遠山、細密斜雨粒子、海面動態擴散的雨滴漣漪圈、雨棚下溫暖濕潤反射的木石月台。

#### 鏡頭模式與極簡遊戲攝影 UI
- **6 種精心構圖視角**：
  1. `主視覺畫卷`（預設黃金分割電影構圖，一鍵即桌面壁紙）
  2. `月台漫步`（第一人稱高度，支援 `WASD` / 方向鍵在月台自由走動與滑鼠環視）
  3. `破水跟拍`（低角度貼海飛行，特寫列車車輪涉水水花與車身倒影）
  4. `車廂觀景`（置身復古車廂木窗座位內，欣賞窗外流動的海天與櫻花月台）
  5. `海天鳥瞰`（高空全景俯瞰延伸向無盡海平線的水中鐵道）
  6. `自動電影巡禮`（無縫切換多組緩慢推軌 Dolly / 搖臂運鏡，如同持續播放的動畫電影）
- **極簡毛玻璃攝影 UI**：支援自由 Orbit 旋轉縮放平移、一鍵切換時段天氣、時間流速/定格、FOV 焦段與柔焦調整、`H` 鍵一鍵隱藏所有介面，以及**「拍攝高清壁紙（匯出無 UI PNG）」**功能。

---

## Verification Plan

我們絕不在完成基礎程式碼後即結束開發，將嚴格執行實機渲染檢視與多輪美術精修：

### 1. 自動化建置與離線完整性驗證
- 透過 Node 驗證腳本確認生成的 `THE_OCEAN_TERMINUS.html`：
  - 檔案內無任何外部 HTTP/HTTPS 資源請求（`fetch`、外部 `<script src>`、外部圖片或字型 URL 為 0）。
  - 於瀏覽器直接以 `file:///c:/Users/Jason/Desktop/AI_Project/THE%20OCEAN%20TERMINUS/THE_OCEAN_TERMINUS.html` 開啟時，Console `0 errors`、WebGL Shader `0 compile warnings`，幀率穩定流暢。

### 2. 實機渲染截圖審核與多輪美術迭代（Browser Subagent Visual Gate）
- 啟動內建 `browser` subagent 直接載入離線 HTML，針對以下矩陣進行實機高清截圖並逐張親自檢視（`read_file` 檢視實際像素畫面）：
  1. **構圖與透視檢查**：主視覺鏡頭是否具備前景（水下鐵軌礁石花瓣）、中景（櫻花車站與翡翠列車）、遠景（燈塔巨雲遠山）的清晰層次與留白美感。
  2. **海洋靈魂品質檢查**：近處水下鋼軌、枕木、沙紋與動態焦散是否清晰通透如寶石？遠處是否自然過渡為深蔚藍並正確倒映積雲與列車？列車行駛時是否有協調的水花與尾跡？
  3. **近距離建模精細度檢查**：切換至「月台漫步」與「車廂觀景」特寫截圖，檢查是否有任何穿模、浮空幾何、粗糙塑膠感、過曝白塊或死黑陰影。
  4. **五種時間氛圍檢查**：逐一截圖檢視午後、黃昏、藍調、星夜、微雨五種氛圍的色彩協調度與燈光亮起效果。
- **迭代精修承諾**：依據第一輪實機截圖列出具體視覺缺陷清單（色彩飽和度、光影對比、水面折射強度、櫻花蓬鬆度、細節豐富度），進行至少 **2 輪針對性調校與重截圖比對**，直至每個預設鏡頭皆達到高清桌面壁紙水準，最後產出附帶多張實機渲染截圖的 `walkthrough.md`。

### 3. 使用者手動體驗方式
- 直接在檔案總管雙擊開啟 `THE_OCEAN_TERMINUS.html`，無需啟動任何伺服器即可全螢幕體驗所有鏡頭、月台漫步、五種天氣時段與壁紙拍攝功能。
