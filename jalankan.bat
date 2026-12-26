@echo off
title Visualisasi BFS ^& DFS
cd /d "%~dp0"
echo ==================================================
echo   Visualisasi BFS ^& DFS - OpenStreetMap
echo   Pastikan MySQL (Laragon) sudah di-START.
echo ==================================================
where node >nul 2>nul
if errorlevel 1 (
    echo.
    echo [GAGAL] Node.js belum terpasang.
    echo Pasang versi LTS dari https://nodejs.org lalu jalankan file ini lagi.
    pause
    exit /b 1
)
if not exist .env (
    echo Membuat file .env dari .env.example ...
    copy /y .env.example .env >nul
)
if not exist node_modules (
    echo Memasang dependensi pertama kali, tunggu beberapa menit...
    call npm install
    if errorlevel 1 (
        echo [GAGAL] npm install error. Cek koneksi internet lalu coba lagi.
        pause
        exit /b 1
    )
)
call npm run dev
pause
