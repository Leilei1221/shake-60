# 搖晃 60 秒（Quest 3 試作）

旅館房間地震的短篇防災遊戲，網頁版 WebXR，沒有建置步驟。

- 電腦預覽：在這個資料夾執行 `python3 -m http.server 8791`，打開 http://localhost:8791 ，按「在螢幕上預覽」。
- Quest 3：需要 https 網址，用眼鏡的瀏覽器打開後按「戴眼鏡開始」。
- 題目與解說在 `js/content.js`，依老師審過的草稿 v0.1，加上 2026-12-23 另外審過的「門燙／門縫有煙」；要改文字請先經老師審核。
- 流程 `js/main.js`、場景 `js/room.js`、說明板 `js/panel.js`。
- 原圖轉檔：`tools/import_art.py`（需要 pillow）。
- 測試：先開上面的伺服器，再執行 `tools/run_all.sh`（六段同時跑，需要 Python 版 Playwright）。網址加 `#debug` 才有測試用的入口。

自動測試用的是模擬的 Quest 3，不能代替實機試戴。
