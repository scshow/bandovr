# 府城辦桌・360° VR 囍宴互動網站

這是一個可部署至 GitHub Pages 的獨立網頁 VR 範例，包含：
- 360° 全景背景
- 四個 GIF 料理動畫
- 凝視準星約 2 秒觸發
- 料理動畫以懸浮展示牌呈現在全景空間
- 手機陀螺儀觀看
- 左右眼分割 Cardboard 顯示模式
- 滑鼠拖曳與點擊備援操作

## 專案檔案
- `index.html`：網站結構
- `style.css`：介面樣式
- `app.js`：Three.js 場景、凝視互動、GIF 動畫貼圖、手機感應及雙眼顯示
- `assets/banquet-panorama.jpg`：囍宴背景
- `assets/food-1.gif` ~ `food-4.gif`：四個料理 GIF

## 本機測試
不要直接雙擊 `index.html`。請在專案資料夾啟動本機 HTTP 伺服器，例如：
```bash
python -m http.server 8000
```
然後開啟 `http://localhost:8000`。

## 部署到 GitHub Pages
1. 將本資料夾內的所有檔案與 `assets` 資料夾上傳至 Repository 根目錄。
2. GitHub 專案 → Settings → Pages。
3. Build and deployment 選 `Deploy from a branch`。
4. Branch 選 `main`，資料夾選 `/ (root)`，儲存。
5. 等待 Actions / Pages 部署完成，再開啟：
   `https://你的帳號.github.io/你的Repository/`

## 手機 VR 使用
1. 先用手機瀏覽器開啟 HTTPS 的 GitHub Pages 網址。
2. 點「進入囍宴」，系統會自動切換成左右眼 VR 分割畫面。
3. 點「啟用手機感應」，允許動作與方向權限。
4. 將手機橫向放入 Cardboard 類型眼鏡；若要返回一般觀看模式，可雙擊畫面或按 Esc。
5. 凝視金色料理圖示約 2 秒，GIF 會在場景中出現。
6. 凝視展示牌右上角的「關閉」按鈕，或使用畫面關閉按鈕返回。

## 相容性與重要限制
- 感應器權限需要 HTTPS；iPhone 通常需在 Safari 中由使用者點擊後授權。
- 左右眼模式是網頁端 Cardboard 式分屏顯示，不等同於經過所有手機、眼鏡校準的原生 VR SDK。不同手機的鏡片間距、畸變校正及感應器方向可能不同。
- GIF 動畫貼圖透過 gifler CDN 解碼；需連線至 CDN。若 CDN 無法載入，會退回顯示 GIF 第一幀。
- 目前背景是 2:1 橫幅構圖圖像，不是實際 360 相機拍攝的完整球面全景。它可作為球面背景測試互動，但畫面左右接縫、上下極點與透視會有變形；若要正式 360° 沉浸品質，建議改用真正的 360° 等距柱狀全景（2:1）。
- 本專案是獨立網頁 VR，不是可匯入 MAKAR 編輯器的原生專案檔。
\n\n## 手機顯示修正\n- 已修正 CSS 中不正確的換行字元，避免 VR 樣式在手機瀏覽器解析失敗。\n- 直向手機不會強制壓成左右窄畫面；旋轉為橫向後才切換左右眼分割。\n- VR 模式保留手機感應按鈕，避免介面隱藏後無法啟用陀螺儀。\n- 調整行動裝置畫布尺寸、像素比與重新繪製流程。\n