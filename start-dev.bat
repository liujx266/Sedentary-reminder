@echo off
echo 正在启动久坐提醒软件（开发模式）...
echo.

REM 检查是否已安装依赖
if not exist "node_modules" (
    echo 首次运行，正在安装依赖...
    npm install
    echo.
)

REM 启动开发模式
echo 启动开发模式...
npm run dev

pause