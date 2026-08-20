# 兒子運動記錄

離線可用嘅 PWA,記錄網球/籃球/Pickleball/游泳嘅上堂記錄、費用、續費提醒。
用 Supabase 做後端,兩部電話 + 電腦都可以同步入資料。

## 1. 開 Supabase project

1. 上 [supabase.com](https://supabase.com) 開一個新 project(免費 tier 夠用)。
2. 入 **SQL Editor**,貼上 `supabase-schema.sql` 全部內容,執行一次(建表)。
3. (可選) 想直接用返你依家嘅教練/方案資料,再貼上 `seed.sql` 執行 —
   Kelvin、Carson 果啲未知實際價錢嘅方案會入咗 `$0`,入 App 嘅「管理」
   頁自己補返個價錢就得。
4. 去 **Settings → API**,copy 低 `Project URL` 同 `anon public` key。

## 2. 填入 config

打開 `js/config.js`,將 `YOUR_SUPABASE_URL` / `YOUR_SUPABASE_ANON_KEY`
換成上面 copy 低嘅嘢:

```js
window.SUPABASE_URL = 'https://xxxxx.supabase.co';
window.SUPABASE_ANON_KEY = 'eyJxxxxxxxx...';
```

冇填之前,App 會用返部機自己嘅儲存(唔會同步),方便你試吓個介面先。

## 3. 本機試

隨便起個靜態 server 就得,例如:

```bash
cd sports-tracker
python3 -m http.server 8080
```

再開 `http://localhost:8080`。

## 4. 出到 GitHub Pages

```bash
git init
git add .
git commit -m "init sports tracker"
git branch -M main
git remote add origin https://github.com/<你嘅帳號>/<repo名>.git
git push -u origin main
```

去 repo 嘅 **Settings → Pages**,Source 揀 `main` branch、`/ (root)`,
Save 後幾分鐘就有個 `https://<你嘅帳號>.github.io/<repo名>/` 網址。
兩部電話同電腦入呢個網址,喺 Safari/Chrome 揀「加入主畫面」就變成 App icon。

> `js/config.js` 入面嘅 anon key 係公開冇問題嘅 —
> 佢淨係有 `supabase-schema.sql` 入面 RLS policy 俾嘅權限。

## 資料結構

- `sports` 運動(icon/顏色/排序,刪吓/加吓都得)
- `providers` 教練/機構,屬於一個運動,可以停用/恢復
- `plans` 收費方案,屬於一個教練/機構 —同一個教練可以有幾個方案並存
  (例如 Kelvin 1對1單堂 + 1對2 10堂包)。三種 mode:
  - `package` 儲值包堂(自動計返剩幾多堂)
  - `subscription` 月費/期費(登記續費會記低下次到期日,快到就有提醒)
  - `per_session` 單堂即場收費(按時長/人數揀價)
- `sessions` 每次上堂記錄 — 所有報表(月度支出、每運動時數、學咗幾耐)
  都係由呢張表計出嚟。狀態分 `completed` / `cancelled` / `refunded`。
- `payments` 續費紀錄(月費/期費用)

## 加/減運動或教練

- 加運動、加教練、加方案:「管理」頁入面隨時加,唔使改 code。
- 轉教練:舊教練喺「管理」入面按「停用」就得(舊記錄同報表唔會不見),
  再加一個新教練 + 佢嘅收費方案。
- 下年想加 dodgebee 呢類新運動:「管理」→「新增運動」揀個圖示同顏色就得,
  已經幫你預備咗 dodgebee 個 icon。
