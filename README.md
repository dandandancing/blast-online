# 炸彈超人・洞穴寶庫版

[開啟公開遊戲](https://blast-online-cave.dandandancing.chatgpt.site)

單機可直接開啟 index.html，選擇起始關卡。方向鍵或 WASD 移動，空白鍵、Z 或 Enter 放彈，X / E 遙控，Shift / C 再傳送。

## 好友對戰

選「好友連線對戰」建立房間，複製邀請或分享六位房號，待朋友加入後選圖開戰。每局 180 秒，每人一條命，剩一人獲勝，時間到或同時出局平手。房主負責運算，請保持分頁在前景。房主離開會結束房間。網路延遲會影響操作，請與信任的朋友分享房號。

## 開發

- Node.js 22.13 以上直接執行 node server.js，預設連接埠 3000。區網玩家開啟主機的區網 IP 與連接埠。此版本使用 SSE 與 HTTP，不需安裝套件。
- 公開版使用 node build.mjs 將網頁和 transport.js 組合到 dist/server/index.js。Cloudflare Worker 需 D1 綁定 DB 與 drizzle/0000_rooms.sql。房間以最近一次狀態交換資料，逾 18 秒沒有更新的座位失效，下次建房或加入時清理。
- node test.mjs 使用記憶體 SQLite 驗證公開版的房間操作。GitHub 更新不會自動部署到 Sites。
