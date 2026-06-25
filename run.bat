@echo off
REM 啟動櫃子計算機 PRO（禁止快取的本機伺服器）
cd /d "%~dp0"
echo 啟動中... 開啟瀏覽器 http://127.0.0.1:8124
start "" "http://127.0.0.1:8124"
python serve.py
