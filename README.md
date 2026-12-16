# 海之終站 · THE OCEAN TERMINUS

日式二次元開放世界風格的即時 3D WebGL 海上鐵道與沿海車站互動場景。

![Concept Target](concepts/target_concept.jpg)

## 快速體驗

- **線上永久網址**：https://jasonwu8177818.github.io/THE-OCEAN-TERMINUS/ （由 GitHub Pages 自動部署）
- **離線單檔體驗**：直接以現代瀏覽器開啟根目錄下的 [THE_OCEAN_TERMINUS.html](THE_OCEAN_TERMINUS.html) 即可運行（單一完整離線檔，內嵌所有程式碼、著色器與 VRM 模型，無需本機伺服器或網路連線）。

## 本機開發與打包

```bash
npm install
node build.mjs
```

執行 `node build.mjs` 會將 `src/` 模組、`three`、`esbuild` 產物與 `3D_Models/` 內的壓縮 VRM 資源重新打包為單一離線檔案 `THE_OCEAN_TERMINUS.html`。

## 專案結構

- `src/`：Three.js 場景模組（海洋著色器、天空積雲、氛圍系統、復古海上電車、日式沿海車站、鐵道與海床、櫻花與遠景、粒子、音效、VRM 角色整合）
- `3D_Models/`：候車亭角色模型（`JASON.vrm`、`rita.vrm`）
- `concepts/`：視覺概念圖與電車多視圖設計參考
- `ANIME_3D_WEBGL_BLUEPRINT.md`：二次元 3D WebGL 渲染與技術美術設計藍圖
- `THE_OCEAN_TERMINUS.html`：最終單一離線交付檔案
