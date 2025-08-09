@echo off
chcp 65001 >nul
cd /d "%~dp0"
title 久坐提醒软件启动器

echo.
echo ==========================================
echo          久坐提醒软件启动器
echo ==========================================
echo.

echo 检查Node.js环境...
where node >nul 2>&1
if errorlevel 1 (
    echo 错误：未找到Node.js，请先安装Node.js
    echo 下载地址: https://nodejs.org/
    echo.
    pause
    exit /b 1
)

node --version
echo Node.js环境检测通过
echo.

if not exist "node_modules" (
    echo 首次运行，正在安装依赖包...
    echo 这可能需要几分钟时间，请耐心等待...
    call npm install
    if errorlevel 1 (
        echo 错误：依赖安装失败，请检查网络连接
        pause
        exit /b 1
    )
    echo 依赖安装完成！
    echo.
)

echo 启动久坐提醒应用...
echo 提示：关闭此窗口将退出应用
echo.
call npm start

if errorlevel 1 (
    echo.
    echo 错误：应用启动失败
    pause
)