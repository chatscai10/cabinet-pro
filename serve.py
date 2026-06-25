#!/usr/bin/env python3
# 櫃子計算機 PRO 本機伺服器（強制禁止快取，避免看到舊版）
import http.server
import socketserver
import os

PORT = 8124
os.chdir(os.path.dirname(os.path.abspath(__file__)))


class NoCacheHandler(http.server.SimpleHTTPRequestHandler):
    def end_headers(self):
        self.send_header('Cache-Control', 'no-store, no-cache, must-revalidate, max-age=0')
        self.send_header('Pragma', 'no-cache')
        self.send_header('Expires', '0')
        super().end_headers()


if __name__ == '__main__':
    socketserver.TCPServer.allow_reuse_address = True
    with socketserver.TCPServer(('', PORT), NoCacheHandler) as httpd:
        print(f'櫃子計算機 PRO 已啟動： http://127.0.0.1:{PORT}/  （已關閉快取）')
        print('按 Ctrl+C 結束')
        try:
            httpd.serve_forever()
        except KeyboardInterrupt:
            pass
