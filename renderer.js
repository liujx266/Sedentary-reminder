const { ipcRenderer } = require('electron');

class SedentaryReminderUI {
    constructor() {
        this.timerInterval = null;
        this.initializeElements();
        this.bindEvents();
        this.updateDisplay();
        this.updateStatistics();
        
        // 定期更新显示
        setInterval(() => {
            this.updateDisplay();
        }, 1000);
        
        // 定期更新统计
        setInterval(() => {
            this.updateStatistics();
        }, 30000); // 每30秒更新一次
    }

    initializeElements() {
        // 主要元素
        this.timerText = document.getElementById('timer-text');
        this.statusText = document.getElementById('status-text');
        this.timeCircle = document.querySelector('.time-circle');
        
        // 按钮
        this.startBtn = document.getElementById('start-btn');
        this.stopBtn = document.getElementById('stop-btn');
        this.resetBtn = document.getElementById('reset-btn');
        this.applyBtn = document.getElementById('apply-settings');
        this.delayBtn = document.getElementById('delay-btn');
        this.activityBtn = document.getElementById('activity-btn');
        
        // 输入
        this.sitDurationInput = document.getElementById('sit-duration');
        
        // 面板
        this.mainPanel = document.getElementById('main-panel');
        this.reminderPanel = document.getElementById('reminder-panel');
        
        // 统计
        this.sitCountEl = document.getElementById('sit-count');
        this.activityCountEl = document.getElementById('activity-count');
    }

    bindEvents() {
        // 主控制按钮
        this.startBtn.addEventListener('click', () => this.startTimer());
        this.stopBtn.addEventListener('click', () => this.stopTimer());
        this.resetBtn.addEventListener('click', () => this.resetTimer());
        this.applyBtn.addEventListener('click', () => this.applySitDuration());
        
        // 提醒按钮
        this.delayBtn.addEventListener('click', () => this.delayReminder());
        this.activityBtn.addEventListener('click', () => this.confirmActivity());
        
        // IPC 事件监听
        ipcRenderer.on('timer-started', () => this.onTimerStarted());
        ipcRenderer.on('timer-stopped', () => this.onTimerStopped());
        ipcRenderer.on('timer-reset', () => this.onTimerReset());
        ipcRenderer.on('show-reminder', () => this.showReminderPanel());
        ipcRenderer.on('reminder-delayed', () => this.hideReminderPanel());
        ipcRenderer.on('activity-confirmed', () => this.hideReminderPanel());
    }

    async startTimer() {
        await ipcRenderer.invoke('start-timer');
    }

    async stopTimer() {
        await ipcRenderer.invoke('stop-timer');
    }

    async resetTimer() {
        await ipcRenderer.invoke('reset-timer');
    }

    async applySitDuration() {
        const minutes = parseInt(this.sitDurationInput.value);
        if (minutes > 0) {
            await ipcRenderer.invoke('set-sit-duration', minutes);
            this.showToast('设置已应用');
        }
    }

    async delayReminder() {
        await ipcRenderer.invoke('delay-reminder');
        this.hideReminderPanel();
        this.showToast('已推迟10分钟');
    }

    async confirmActivity() {
        await ipcRenderer.invoke('confirm-activity');
        this.hideReminderPanel();
        this.showToast('已记录活动');
        this.updateStatistics();
    }

    onTimerStarted() {
        this.startBtn.disabled = true;
        this.stopBtn.disabled = false;
        this.timeCircle.classList.add('running');
        this.statusText.textContent = '运行中';
    }

    onTimerStopped() {
        this.startBtn.disabled = false;
        this.stopBtn.disabled = true;
        this.timeCircle.classList.remove('running');
        this.statusText.textContent = '已停止';
    }

    onTimerReset() {
        this.startBtn.disabled = false;
        this.stopBtn.disabled = true;
        this.timeCircle.classList.remove('running');
        this.statusText.textContent = '未开始';
        this.timerText.textContent = '00:00';
    }

    showReminderPanel() {
        this.mainPanel.classList.add('hidden');
        this.reminderPanel.classList.remove('hidden');
        this.updateStatistics();
    }

    hideReminderPanel() {
        this.mainPanel.classList.remove('hidden');
        this.reminderPanel.classList.add('hidden');
    }

    async updateDisplay() {
        try {
            const status = await ipcRenderer.invoke('get-status');
            
            if (status.isRunning) {
                const elapsed = status.elapsed;
                const remaining = status.remaining;
                
                if (remaining > 0) {
                    this.timerText.textContent = this.formatTime(remaining);
                    this.statusText.textContent = '运行中';
                } else {
                    this.timerText.textContent = '00:00';
                    this.statusText.textContent = '时间到！';
                }
                
                if (!this.timeCircle.classList.contains('running')) {
                    this.timeCircle.classList.add('running');
                    this.startBtn.disabled = true;
                    this.stopBtn.disabled = false;
                }
            } else {
                if (this.timeCircle.classList.contains('running')) {
                    this.timeCircle.classList.remove('running');
                    this.startBtn.disabled = false;
                    this.stopBtn.disabled = true;
                    
                    if (this.statusText.textContent !== '未开始' && this.statusText.textContent !== '已停止') {
                        this.statusText.textContent = '已停止';
                    }
                }
            }
        } catch (error) {
            console.error('更新显示失败:', error);
        }
    }

    async updateStatistics() {
        try {
            const stats = await ipcRenderer.invoke('get-statistics');
            this.sitCountEl.textContent = stats.dailySitCount;
            this.activityCountEl.textContent = stats.dailyActivityCount;
        } catch (error) {
            console.error('更新统计失败:', error);
        }
    }

    formatTime(milliseconds) {
        const totalSeconds = Math.floor(milliseconds / 1000);
        const minutes = Math.floor(totalSeconds / 60);
        const seconds = totalSeconds % 60;
        
        return `${minutes.toString().padStart(2, '0')}:${seconds.toString().padStart(2, '0')}`;
    }

    showToast(message) {
        // 简单的提示消息实现
        const toast = document.createElement('div');
        toast.textContent = message;
        toast.style.cssText = `
            position: fixed;
            top: 20px;
            right: 20px;
            background: #4CAF50;
            color: white;
            padding: 10px 20px;
            border-radius: 5px;
            z-index: 1000;
            font-size: 14px;
            box-shadow: 0 2px 10px rgba(0,0,0,0.2);
        `;
        
        document.body.appendChild(toast);
        
        setTimeout(() => {
            toast.style.opacity = '0';
            toast.style.transition = 'opacity 0.3s ease';
            setTimeout(() => {
                if (toast.parentNode) {
                    document.body.removeChild(toast);
                }
            }, 300);
        }, 2000);
    }
}

// 初始化应用
document.addEventListener('DOMContentLoaded', () => {
    new SedentaryReminderUI();
});