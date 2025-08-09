// 检查并导入 electron 模块
let app, BrowserWindow, ipcMain, Notification, Tray, Menu, nativeImage;

try {
  const electron = require('electron');
  ({ app, BrowserWindow, ipcMain, Notification, Tray, Menu, nativeImage } = electron);
  
  if (!app) {
    throw new Error('Electron app module not found');
  }
} catch (error) {
  console.log('错误：未找到 electron 模块或模块损坏');
  console.log('请重新运行：npm install');
  console.log('错误详情:', error.message);
  process.exit(1);
}

const path = require('path');

// 禁用硬件加速以避免GPU相关错误警告
app.disableHardwareAcceleration();

class SedentaryReminderApp {
  constructor() {
    this.mainWindow = null;
    this.tray = null;
    this.timer = null;
    this.startTime = null;
    this.isRunning = false;
    this.sitDuration = 50 * 60 * 1000; // 默认50分钟
    this.delayDuration = 10 * 60 * 1000; // 默认延迟10分钟
    this.statistics = {
      dailySitCount: 0,
      dailyActivityCount: 0,
      lastResetDate: new Date().toDateString()
    };
    
    this.initializeApp();
  }

  initializeApp() {
    app.whenReady().then(() => {
      this.createWindow();
      this.createTray();
      this.loadStatistics();
      this.checkDailyReset();
    });

    app.on('window-all-closed', () => {
      // 不退出应用，继续在后台运行
    });

    app.on('activate', () => {
      if (BrowserWindow.getAllWindows().length === 0) {
        this.createWindow();
      }
    });

    // IPC 事件处理
    this.setupIpcHandlers();
  }

  createWindow() {
    this.mainWindow = new BrowserWindow({
      width: 400,
      height: 500,
      webPreferences: {
        nodeIntegration: true,
        contextIsolation: false
      },
      icon: path.join(__dirname, 'assets', 'icon.png'),
      show: false
    });

    this.mainWindow.loadFile('index.html');
    
    this.mainWindow.on('close', (event) => {
      event.preventDefault();
      this.mainWindow.hide();
    });

    this.mainWindow.on('ready-to-show', () => {
      this.mainWindow.show();
    });
  }

  createTray() {
    // 创建系统托盘图标 (使用文本作为临时图标)
    const icon = nativeImage.createFromDataURL('data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==');
    
    this.tray = new Tray(icon);
    
    const contextMenu = Menu.buildFromTemplate([
      {
        label: '显示窗口',
        click: () => {
          this.mainWindow.show();
        }
      },
      {
        label: this.isRunning ? '停止计时' : '开始计时',
        click: () => {
          this.isRunning ? this.stopTimer() : this.startTimer();
        }
      },
      { type: 'separator' },
      {
        label: '退出',
        click: () => {
          app.quit();
        }
      }
    ]);
    
    this.tray.setContextMenu(contextMenu);
    this.tray.setToolTip('久坐提醒');
    
    this.tray.on('click', () => {
      this.mainWindow.isVisible() ? this.mainWindow.hide() : this.mainWindow.show();
    });
  }

  setupIpcHandlers() {
    ipcMain.handle('start-timer', () => this.startTimer());
    ipcMain.handle('stop-timer', () => this.stopTimer());
    ipcMain.handle('reset-timer', () => this.resetTimer());
    ipcMain.handle('get-status', () => this.getStatus());
    ipcMain.handle('set-sit-duration', (event, minutes) => this.setSitDuration(minutes));
    ipcMain.handle('delay-reminder', () => this.delayReminder());
    ipcMain.handle('confirm-activity', () => this.confirmActivity());
    ipcMain.handle('get-statistics', () => this.getStatistics());
  }

  startTimer() {
    if (this.isRunning) return;
    
    this.isRunning = true;
    this.startTime = Date.now();
    
    this.timer = setTimeout(() => {
      this.showReminder();
    }, this.sitDuration);
    
    this.updateTrayMenu();
    this.notifyRenderer('timer-started');
  }

  stopTimer() {
    if (!this.isRunning) return;
    
    this.isRunning = false;
    
    if (this.timer) {
      clearTimeout(this.timer);
      this.timer = null;
    }
    
    this.updateTrayMenu();
    this.notifyRenderer('timer-stopped');
  }

  resetTimer() {
    this.stopTimer();
    this.startTime = null;
    this.notifyRenderer('timer-reset');
  }

  setSitDuration(minutes) {
    this.sitDuration = minutes * 60 * 1000;
    if (this.isRunning) {
      this.resetTimer();
      this.startTimer();
    }
  }

  showReminder() {
    this.statistics.dailySitCount++;
    this.saveStatistics();
    
    // 显示桌面通知
    new Notification({
      title: '久坐提醒',
      body: `您已经坐了${this.sitDuration / 60000}分钟，该起来活动一下了！`,
      silent: false,
      urgency: 'normal'
    }).show();

    // 显示主窗口提醒界面
    this.mainWindow.webContents.send('show-reminder');
    this.mainWindow.show();
    this.mainWindow.focus();
    
    this.isRunning = false;
    this.updateTrayMenu();
  }

  delayReminder() {
    this.startTime = Date.now();
    this.isRunning = true;
    
    this.timer = setTimeout(() => {
      this.showReminder();
    }, this.delayDuration);
    
    this.updateTrayMenu();
    this.notifyRenderer('reminder-delayed');
  }

  confirmActivity() {
    this.statistics.dailyActivityCount++;
    this.saveStatistics();
    this.resetTimer();
    this.notifyRenderer('activity-confirmed');
  }

  getStatus() {
    const now = Date.now();
    const elapsed = this.startTime ? now - this.startTime : 0;
    
    return {
      isRunning: this.isRunning,
      elapsed: elapsed,
      sitDuration: this.sitDuration,
      remaining: this.isRunning ? Math.max(0, this.sitDuration - elapsed) : 0
    };
  }

  getStatistics() {
    this.checkDailyReset();
    return this.statistics;
  }

  checkDailyReset() {
    const today = new Date().toDateString();
    if (this.statistics.lastResetDate !== today) {
      this.statistics.dailySitCount = 0;
      this.statistics.dailyActivityCount = 0;
      this.statistics.lastResetDate = today;
      this.saveStatistics();
    }
  }

  loadStatistics() {
    try {
      const fs = require('fs');
      const statsPath = path.join(__dirname, 'statistics.json');
      if (fs.existsSync(statsPath)) {
        const data = fs.readFileSync(statsPath, 'utf8');
        this.statistics = { ...this.statistics, ...JSON.parse(data) };
      }
    } catch (error) {
      console.log('无法加载统计数据，使用默认值');
    }
  }

  saveStatistics() {
    try {
      const fs = require('fs');
      const statsPath = path.join(__dirname, 'statistics.json');
      fs.writeFileSync(statsPath, JSON.stringify(this.statistics, null, 2));
    } catch (error) {
      console.log('保存统计数据失败');
    }
  }

  updateTrayMenu() {
    const contextMenu = Menu.buildFromTemplate([
      {
        label: '显示窗口',
        click: () => {
          this.mainWindow.show();
        }
      },
      {
        label: this.isRunning ? '停止计时' : '开始计时',
        click: () => {
          this.isRunning ? this.stopTimer() : this.startTimer();
        }
      },
      { type: 'separator' },
      {
        label: '退出',
        click: () => {
          app.quit();
        }
      }
    ]);
    
    this.tray.setContextMenu(contextMenu);
  }

  notifyRenderer(event, data = null) {
    if (this.mainWindow && this.mainWindow.webContents) {
      this.mainWindow.webContents.send(event, data);
    }
  }
}

// 启动应用
new SedentaryReminderApp();