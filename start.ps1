# 久坐提醒软件启动脚本 (PowerShell版本)

Write-Host "==========================================" -ForegroundColor Cyan
Write-Host "         久坐提醒软件启动器" -ForegroundColor Cyan  
Write-Host "==========================================" -ForegroundColor Cyan
Write-Host

# 切换到脚本所在目录
Set-Location -Path $PSScriptRoot

# 检查Node.js是否安装
Write-Host "检查Node.js环境..." -ForegroundColor Yellow
try {
    $nodeVersion = node --version
    Write-Host "Node.js版本: $nodeVersion" -ForegroundColor Green
} catch {
    Write-Host "[错误] 未检测到Node.js，请先安装Node.js" -ForegroundColor Red
    Write-Host "下载地址: https://nodejs.org/" -ForegroundColor White
    Read-Host "按回车键退出"
    exit 1
}

Write-Host

# 检查是否已安装依赖
if (-not (Test-Path "node_modules")) {
    Write-Host "首次运行，正在安装依赖包..." -ForegroundColor Yellow
    Write-Host "这可能需要几分钟时间，请耐心等待..." -ForegroundColor White
    
    try {
        npm install
        Write-Host "依赖安装完成！" -ForegroundColor Green
    } catch {
        Write-Host "[错误] 依赖安装失败，请检查网络连接" -ForegroundColor Red
        Read-Host "按回车键退出"
        exit 1
    }
    Write-Host
}

# 启动应用
Write-Host "启动久坐提醒应用..." -ForegroundColor Green
Write-Host "提示：关闭此窗口将退出应用" -ForegroundColor White
Write-Host

try {
    npm start
} catch {
    Write-Host ""
    Write-Host "[错误] 应用启动失败" -ForegroundColor Red
    Read-Host "按回车键退出"
}