const { ipcRenderer } = require('electron');

class SedentaryReminderUI {
    constructor() {
        this.timerInterval = null;
        this.autoCloseTimer = null;
        this.autoCloseCountdown = 30;
        this.progressCircumference = 565.48; // 2 * π * 90
        this.initializeElements();
        this.bindEvents();
        this.updateDisplay();
        this.updateStatistics();
        this.updateProgressRing(0);
        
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
        this.progressCircle = document.getElementById('progress-circle');
        this.progressRing = document.querySelector('.progress-ring-fill');
        
        // 按钮
        this.startBtn = document.getElementById('start-btn');
        this.stopBtn = document.getElementById('stop-btn');
        this.resetBtn = document.getElementById('reset-btn');
        this.applyBtn = document.getElementById('apply-settings');
        this.delayBtn = document.getElementById('delay-btn');
        this.activityBtn = document.getElementById('activity-btn');
        this.settingsBtn = document.getElementById('settings-btn');
        this.closeSidebarBtn = document.getElementById('close-sidebar');
        
        // 输入
        this.sitDurationInput = document.getElementById('sit-duration');
        
        // 面板
        this.mainPanel = document.getElementById('main-panel');
        this.reminderPanel = document.getElementById('reminder-panel');
        this.sidebar = document.getElementById('sidebar');
        this.autoCloseTimerEl = document.getElementById('auto-close-timer');
        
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
        
        // 界面控制按钮
        this.settingsBtn.addEventListener('click', () => this.toggleSidebar());
        this.closeSidebarBtn.addEventListener('click', () => this.closeSidebar());
        
        // 点击侧边栏外部关闭
        document.addEventListener('click', (e) => {
            if (this.sidebar.classList.contains('active') && 
                !this.sidebar.contains(e.target) && 
                !this.settingsBtn.contains(e.target)) {
                this.closeSidebar();
            }
        });
        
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
        this.progressRing.classList.add('running');
        this.statusText.textContent = '运行中';
        this.startBtn.innerHTML = '<span class="btn-icon">⏸️</span><span>暂停计时</span>';
    }

    onTimerStopped() {
        this.startBtn.disabled = false;
        this.stopBtn.disabled = true;
        this.progressRing.classList.remove('running', 'warning');
        this.statusText.textContent = '已暂停';
        this.startBtn.innerHTML = '<span class="btn-icon">▶️</span><span>开始计时</span>';
    }

    onTimerReset() {
        this.startBtn.disabled = false;
        this.stopBtn.disabled = true;
        this.progressRing.classList.remove('running', 'warning');
        this.statusText.textContent = '未开始';
        this.updateProgressRing(0);
        this.startBtn.innerHTML = '<span class="btn-icon">▶️</span><span>开始计时</span>';
    }

    toggleSidebar() {
        this.sidebar.classList.toggle('active');
    }

    closeSidebar() {
        this.sidebar.classList.remove('active');
    }

    updateProgressRing(progress) {
        // progress 是 0-1 之间的值
        const offset = this.progressCircumference - (progress * this.progressCircumference);
        this.progressRing.style.strokeDashoffset = offset;
        
        // 根据进度更改颜色
        if (progress > 0.8) {
            this.progressRing.classList.add('warning');
            this.progressRing.classList.remove('running');
        } else if (progress > 0.5) {
            this.progressRing.classList.add('running');
            this.progressRing.classList.remove('warning');
        } else {
            this.progressRing.classList.remove('running', 'warning');
        }
    }

    showReminderPanel() {
        this.reminderPanel.classList.remove('hidden');
        this.updateStatistics();
        this.startAutoCloseCountdown();
    }

    hideReminderPanel() {
        this.reminderPanel.classList.add('hidden');
        this.stopAutoCloseCountdown();
    }

    startAutoCloseCountdown() {
        this.autoCloseCountdown = 30;
        this.autoCloseTimerEl.textContent = this.autoCloseCountdown;
        
        this.autoCloseTimer = setInterval(() => {
            this.autoCloseCountdown--;
            this.autoCloseTimerEl.textContent = this.autoCloseCountdown;
            
            if (this.autoCloseCountdown <= 0) {
                this.stopAutoCloseCountdown();
                this.confirmActivity(); // 自动确认活动并重新开始计时
            }
        }, 1000);
    }

    stopAutoCloseCountdown() {
        if (this.autoCloseTimer) {
            clearInterval(this.autoCloseTimer);
            this.autoCloseTimer = null;
        }
    }

    async updateDisplay() {
        try {
            const status = await ipcRenderer.invoke('get-status');
            
            if (status.isRunning) {
                const elapsed = status.elapsed;
                const remaining = status.remaining;
                const progress = elapsed / status.sitDuration;
                
                if (remaining > 0) {
                    this.timerText.textContent = this.formatTime(remaining);
                    this.statusText.textContent = '运行中';
                    this.updateProgressRing(progress);
                } else {
                    this.timerText.textContent = '00:00';
                    this.statusText.textContent = '时间到！';
                    this.updateProgressRing(1);
                }
                
                if (!this.progressRing.classList.contains('running') && !this.progressRing.classList.contains('warning')) {
                    this.startBtn.disabled = true;
                    this.stopBtn.disabled = false;
                    this.startBtn.innerHTML = '<span class="btn-icon">⏸️</span><span>暂停计时</span>';
                }
            } else {
                if (this.progressRing.classList.contains('running') || this.progressRing.classList.contains('warning')) {
                    this.progressRing.classList.remove('running', 'warning');
                    this.startBtn.disabled = false;
                    this.stopBtn.disabled = true;
                    this.startBtn.innerHTML = '<span class="btn-icon">▶️</span><span>开始计时</span>';
                    
                    if (this.statusText.textContent !== '未开始' && this.statusText.textContent !== '已暂停') {
                        this.statusText.textContent = '已暂停';
                    }
                }
                
                // 如果不是运行状态，显示总时长
                if (!status.elapsed || status.elapsed === 0) {
                    const totalMinutes = Math.floor(status.sitDuration / 60000);
                    this.timerText.textContent = `${totalMinutes.toString().padStart(2, '0')}:00`;
                    this.updateProgressRing(0);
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