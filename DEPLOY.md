# 免費上傳 / 部署指南

本工具是**純靜態網站**（HTML + CSS + JS，函式庫走 CDN，免建置、免後端），
所以任何免費靜態主機都能直接上線。進入點是 `index.html`。

---

## 方案比較（都免費）

| 方案 | 難度 | 帳號 | 網址 | 更新方式 | 適合 |
|---|---|---|---|---|---|
| **Netlify Drop** | ★ 最簡單 | 免註冊即可試 | `xxx.netlify.app` | 重新拖一次 | 想馬上看到網址 |
| **Cloudflare Pages** | ★★ | Cloudflare | `xxx.pages.dev` | 連 GitHub 自動 | 速度最快、可綁網域 |
| **GitHub Pages** | ★★ | GitHub | `帳號.github.io/repo` | git push | 已有 GitHub |
| **Vercel** | ★★ | Vercel | `xxx.vercel.app` | 連 GitHub 自動 | 已用 Vercel |

> 推薦：想**馬上有網址** → Netlify Drop；想**長期可更新** → GitHub Pages 或 Cloudflare Pages。

---

## 方案 A：Netlify Drop（最快，3 分鐘）

1. 開 <https://app.netlify.com/drop>
2. 把整個 **`cabinet-pro` 資料夾**直接拖進網頁
3. 等幾秒 → 得到一個 `https://隨機名.netlify.app` 網址，立刻可分享
4. （可選）註冊登入後可改自訂名稱、綁定網域

不需要 git、不需要指令。

---

## 方案 B：GitHub Pages（已建好 git）

本資料夾已 `git init` 並完成第一次 commit，只差推到 GitHub：

```bash
cd cabinet-pro
# 1) 在 GitHub 建一個新的空 repo（例如 cabinet-pro），不要勾 README
# 2) 接上遠端並推送（把 <你的帳號> 換掉）
git remote add origin https://github.com/<你的帳號>/cabinet-pro.git
git branch -M main
git push -u origin main
```

接著在 GitHub repo → **Settings → Pages → Source 選 `main` / root → Save**，
約 1 分鐘後網址為 `https://<你的帳號>.github.io/cabinet-pro/`。

（已附 `.nojekyll`，避免 Pages 忽略某些檔案。）

---

## 方案 C：Cloudflare Pages（最快 CDN）

1. 先照方案 B 把 repo 推到 GitHub
2. 登入 Cloudflare → **Pages → Create → Connect to Git → 選 cabinet-pro repo**
3. Build command 留空、Build output directory 填 `/`（純靜態，不用 build）
4. Deploy → 得到 `https://cabinet-pro.pages.dev`

---

## 方案 D：Vercel

```bash
cd cabinet-pro
npx vercel            # 第一次會要求登入；之後照提示一路 Enter
npx vercel --prod     # 推上正式網址
```
或在 Vercel 網站 **Add New → Project → Import Git Repository** 選 repo，
Framework Preset 選 **Other**，直接 Deploy。

---

## 上線後注意

- 進入點是 `index.html`；`開啟我-v12.html` 只是本地破快取用的副本，已被 `.gitignore` 排除，不會上傳。
- 之後改了內容，記得把 `index.html` 裡的 `?v=12` 版本號 +1（破瀏覽器快取）。
- （可選優化）目前 Tailwind 走開發版 CDN，會在 console 出現一行 production 提醒；
  純功能無影響。若要更乾淨可改用 Tailwind CLI 編譯成單一 css，但非必要。

---

## 實際部署紀錄（已執行 — 下次照抄即可）

**已上線網址：** <https://chatscai10.github.io/cabinet-pro/>
**Repo：** <https://github.com/chatscai10/cabinet-pro>（public，gh 帳號 `chatscai10`）

當初是用本機已登入的 `gh` CLI 全自動完成，指令如下（PowerShell，`$repo` = 專案資料夾）：

```powershell
# 0) 前置：gh 已登入（gh auth status 顯示 chatscai10 active，含 repo + workflow 權限）
$repo = "D:\網頁\cabinet-pro"

# 1) 本機 git（首次）
git -C $repo init
git -C $repo add -A
git -C $repo commit -m "init"
git -C $repo branch -M main

# 2) 建 GitHub repo 並推送（一行搞定）
gh repo create chatscai10/cabinet-pro --public --source="$repo" --remote=origin --push

# 3) 開啟 GitHub Pages（main / root）— 用 -f 巢狀欄位，別用管線傳 JSON（會被編碼弄壞）
gh api -X POST "/repos/chatscai10/cabinet-pro/pages" -f "source[branch]=main" -f "source[path]=/"

# 4) 查 build 狀態（等到 status=built，約 1~2 分鐘）
gh api "/repos/chatscai10/cabinet-pro/pages"      # 看 status 與 html_url

# 5) 驗證上線（有外網的 PowerShell）
Invoke-WebRequest "https://chatscai10.github.io/cabinet-pro/" -UseBasicParsing | Select StatusCode
```

**之後每次更新（最常用）：**
```powershell
# 改完檔案後：把 index.html 的 ?v=NN 版本號 +1（破瀏覽器快取）
git -C "D:\網頁\cabinet-pro" add -A
git -C "D:\網頁\cabinet-pro" commit -m "更新說明"
git -C "D:\網頁\cabinet-pro" push
# GitHub Pages 自動重建，約 1 分鐘後生效
```

**踩過的雷（避免重犯）：**
- Bash 工具在這環境連外 HTTPS 會 SSL 失敗（exit 35）→ 連網的 git/gh/驗證一律用 **PowerShell** 跑。
- `gh api --input -` 用 PowerShell 管線傳 JSON 會 HTTP 400（編碼）→ 改用 `-f "source[branch]=main" -f "source[path]=/"`。
- GitHub Pages 免費版需 **public** repo；本 app 純靜態無金鑰，公開安全。
- 另有 `fried-eat-g` 帳號可選；目前用 active 的 `chatscai10`。

## SEO（已加，讓搜尋找得到）
- `index.html` 已含：keyword-rich `<title>` / `description` / `keywords`、Open Graph、Twitter Card、JSON-LD(WebApplication)、canonical、`<footer>` 關鍵字說明。
- 附 `robots.txt`、`sitemap.xml`、`favicon.svg`、`og-image.svg`。
- （可選）到 Google Search Console 驗證網站並提交 `sitemap.xml` 可加速被索引。
