if (typeof window === 'undefined') {
    // Node.js environment: initialize a Postgres pool and export it.
    const { Pool } = require('pg');
    require('dotenv').config();

    const pool = new Pool({
        connectionString: process.env.DATABASE_URL,
    });

    module.exports = {
        query: (text, params) => pool.query(text, params),
        pool,
    };
}
// ========================================
// EmailJS Configuration
// ========================================
// IMPORTANT: Replace these with your actual EmailJS credentials
const EMAILJS_CONFIG = {
    serviceId: 'service_enit0bc',      // Get from EmailJS dashboard
    templateId: 'template_19sm3bf',    // Get from EmailJS dashboard
    publicKey: '8zOSaDu1kiPsR73ln'       // Get from EmailJS dashboard
};

// Initialize EmailJS
(function() {
    if (typeof emailjs !== 'undefined' && EMAILJS_CONFIG.publicKey !== '8zOSaDu1kiPsR73ln') {
        emailjs.init(EMAILJS_CONFIG.publicKey);
    }
})();

// ========================================
// State Management
// ========================================
const APP_STORAGE_KEY = 'homehub_data';

const defaultState = {
    currentUser: null,
    users: [], // Start with empty users array - no default user
    tasks: [],
    expenses: [],
    settlements: [],
    rewards: [
        { id: 'reward_1', name: 'Movie Night', description: 'Choose the movie for family movie night', icon: '🎬', cost: 50 },
        { id: 'reward_2', name: 'Sleep In', description: 'Skip morning chores and sleep in', icon: '😴', cost: 75 },
        { id: 'reward_3', name: 'Favorite Dinner', description: 'Choose dinner menu for the night', icon: '🍕', cost: 100 },
        { id: 'reward_4', name: 'Day Off', description: 'Complete day off from all chores', icon: '🏖️', cost: 150 },
        { id: 'reward_5', name: 'Game Time', description: '2 hours of uninterrupted gaming', icon: '🎮', cost: 60 },
        { id: 'reward_6', name: 'Treat Yourself', description: '$10 for any treat you want', icon: '🍦', cost: 120 }
    ],
    redemptions: [],
    achievements: [
        { id: 'ach_1', name: 'First Steps', description: 'Complete your first task', icon: '👶', requirement: 1, type: 'tasks' },
        { id: 'ach_2', name: 'Getting Started', description: 'Complete 5 tasks', icon: '🌱', requirement: 5, type: 'tasks' },
        { id: 'ach_3', name: 'Task Master', description: 'Complete 10 tasks', icon: '⭐', requirement: 10, type: 'tasks' },
        { id: 'ach_4', name: 'Productivity Pro', description: 'Complete 25 tasks', icon: '🚀', requirement: 25, type: 'tasks' },
        { id: 'ach_5', name: 'Task Legend', description: 'Complete 50 tasks', icon: '👑', requirement: 50, type: 'tasks' },
        { id: 'ach_6', name: 'Century Club', description: 'Complete 100 tasks', icon: '💯', requirement: 100, type: 'tasks' },
        { id: 'ach_7', name: 'Point Collector', description: 'Earn 100 points', icon: '💰', requirement: 100, type: 'points' },
        { id: 'ach_8', name: 'Point Hoarder', description: 'Earn 500 points', icon: '💎', requirement: 500, type: 'points' },
        { id: 'ach_9', name: 'Big Spender', description: 'Redeem your first reward', icon: '🎁', requirement: 1, type: 'redemptions' },
        { id: 'ach_10', name: 'Team Player', description: 'Add 5 expenses', icon: '🤝', requirement: 5, type: 'expenses' }
    ],
    notifications: [],
    activities: [],
    pendingResetCodes: {},
    settings: {
        theme: 'light',
        soundEnabled: true,
        confettiEnabled: true
    }
};

let state = loadState();

// ========================================
// Storage Functions
// ========================================
function loadState() {
    try {
        const saved = localStorage.getItem(APP_STORAGE_KEY);
        if (saved) {
            const parsed = JSON.parse(saved);
            // Merge with default state to ensure all properties exist
            const mergedState = { ...defaultState, ...parsed };
            
            // Migrate old users without email
            mergedState.users = migrateUsers(mergedState.users || []);
            
            return mergedState;
        }
    } catch (e) {
        console.error('Error loading state:', e);
    }
    return { ...defaultState };
}

// Migrate users that don't have email field
function migrateUsers(users) {
    if (!Array.isArray(users)) return [];
    
    return users.filter(user => {
        // Remove users without email (old format)
        if (!user || !user.email) {
            console.log('Removing user without email:', user);
            return false;
        }
        return true;
    }).map(user => ({
        ...user,
        // Ensure all required fields exist
        email: user.email || '',
        password: user.password || '',
        emailNotifications: user.emailNotifications !== false,
        notificationPreferences: user.notificationPreferences || {
            taskAssignments: true,
            expenseUpdates: true,
            debtSettlements: true,
            weeklySummary: false
        }
    }));
}

function saveState() {
    try {
        localStorage.setItem(APP_STORAGE_KEY, JSON.stringify(state));
    } catch (e) {
        console.error('Error saving state:', e);
    }
}

// Clear all data and start fresh
function clearAllData() {
    localStorage.removeItem(APP_STORAGE_KEY);
    state = { ...defaultState };
    saveState();
}

// ========================================
// Password Hashing
// ========================================
async function hashPassword(password) {
    const encoder = new TextEncoder();
    const data = encoder.encode(password + 'homehub_salt_2024');

    // Use Web Crypto if available. In some contexts (older browsers or
    // insecure origins) `crypto.subtle` may be undefined which causes
    // the generic "cannot read properties of undefined (reading 'digest')"
    // error. Detect and surface a clearer message.
    const subtle = (typeof crypto !== 'undefined' && crypto.subtle) ? crypto.subtle :
                  (typeof window !== 'undefined' && window.msCrypto && window.msCrypto.subtle) ? window.msCrypto.subtle : null;

    if (subtle && typeof subtle.digest === 'function') {
        const hashBuffer = await subtle.digest('SHA-256', data);
        const hashArray = Array.from(new Uint8Array(hashBuffer));
        return hashArray.map(b => b.toString(16).padStart(2, '0')).join('');
    }

    // Fallback: use CryptoJS (included via CDN in index.html) if available
    if (typeof CryptoJS !== 'undefined' && CryptoJS.SHA256) {
        try {
            const salted = password + 'homehub_salt_2024';
            const hash = CryptoJS.SHA256(CryptoJS.enc.Utf8.parse(salted)).toString(CryptoJS.enc.Hex);
            return hash;
        } catch (e) {
            // Fall through to the error below
        }
    }

    throw new Error('Web Crypto API not available. Please open this app over http://localhost or use a modern browser that supports window.crypto.subtle.');
}

async function verifyPassword(password, hash) {
    const passwordHash = await hashPassword(password);
    return passwordHash === hash;
}

// ========================================
// Utility Functions
// ========================================
function generateId(prefix = 'id') {
    return `${prefix}_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
}

function generateResetCode() {
    return Math.floor(100000 + Math.random() * 900000).toString();
}

function formatDate(dateString) {
    if (!dateString) return '';
    const date = new Date(dateString);
    return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
}

function formatTime(dateString) {
    if (!dateString) return '';
    const date = new Date(dateString);
    const now = new Date();
    const diff = now - date;
    
    if (diff < 60000) return 'Just now';
    if (diff < 3600000) return `${Math.floor(diff / 60000)}m ago`;
    if (diff < 86400000) return `${Math.floor(diff / 3600000)}h ago`;
    if (diff < 604800000) return `${Math.floor(diff / 86400000)}d ago`;
    return formatDate(dateString);
}

function formatCurrency(amount) {
    if (typeof amount !== 'number' || isNaN(amount)) return '$0.00';
    return new Intl.NumberFormat('en-US', {
        style: 'currency',
        currency: 'USD'
    }).format(amount);
}

function getInitials(name) {
    if (!name) return '?';
    return name.split(' ').map(n => n[0]).join('').toUpperCase().slice(0, 2);
}

function getCurrentUser() {
    if (!state.currentUser) return null;
    return state.users.find(u => u.id === state.currentUser) || null;
}

function isAdmin() {
    const user = getCurrentUser();
    return user && user.role === 'admin';
}

function validateEmail(email) {
    if (!email) return false;
    const re = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    return re.test(email);
}

function checkPasswordStrength(password) {
    if (!password) return 'weak';
    let strength = 0;
    if (password.length >= 6) strength++;
    if (password.length >= 8) strength++;
    if (/[A-Z]/.test(password)) strength++;
    if (/[0-9]/.test(password)) strength++;
    if (/[^A-Za-z0-9]/.test(password)) strength++;
    
    if (strength <= 2) return 'weak';
    if (strength <= 4) return 'medium';
    return 'strong';
}

// ========================================
// Email Service
// ========================================
async function sendEmail(toEmail, toName, subject, message) {
    // Check if EmailJS is configured
    if (!EMAILJS_CONFIG.serviceId || EMAILJS_CONFIG.serviceId === 'YOUR_SERVICE_ID') {
        console.log('📧 EmailJS not configured. Email would be sent:');
        console.log('To:', toEmail);
        console.log('Subject:', subject);
        console.log('Message:', message);
        return { success: true, simulated: true };
    }
    
    try {
        const response = await emailjs.send(
            EMAILJS_CONFIG.serviceId,
            EMAILJS_CONFIG.templateId,
            {
                to_email: toEmail,
                to_name: toName || 'User',
                subject: subject,
                message: message
            }
        );
        console.log('Email sent successfully:', response);
        return { success: true };
    } catch (error) {
        console.error('Email failed:', error);
        return { success: false, error };
    }
}

// Email notification types
const EmailTemplates = {
    welcome: (name) => ({
        subject: 'Welcome to HomeHub! 🏠',
        message: `Hi ${name || 'there'},\n\nWelcome to HomeHub - your smart household management system!\n\nYou can now:\n• Create and manage tasks\n• Track shared expenses\n• Earn points and rewards\n• Collaborate with your household members\n\nGet started by logging in and exploring the dashboard.\n\nBest regards,\nThe HomeHub Team`
    }),
    
    passwordReset: (name, code) => ({
        subject: 'Password Reset Code - HomeHub',
        message: `Hi ${name || 'there'},\n\nYou requested a password reset for your HomeHub account.\n\nYour reset code is: ${code}\n\nThis code will expire in 15 minutes.\n\nIf you didn't request this, please ignore this email.\n\nBest regards,\nThe HomeHub Team`
    }),
    
    taskAssigned: (name, taskTitle, assignedBy, points) => ({
        subject: `New Task Assigned: ${taskTitle} 📋`,
        message: `Hi ${name || 'there'},\n\nYou have been assigned a new task in HomeHub!\n\nTask: ${taskTitle}\nAssigned by: ${assignedBy || 'Someone'}\nPoints: ${points || 0}\n\nLog in to HomeHub to view details and get started.\n\nBest regards,\nThe HomeHub Team`
    }),
    
    taskCompleted: (name, taskTitle, completedBy, points) => ({
        subject: `Task Completed: ${taskTitle} ✅`,
        message: `Hi ${name || 'there'},\n\n${completedBy || 'Someone'} has completed a task!\n\nTask: ${taskTitle}\nPoints earned: ${points || 0}\n\nLog in to HomeHub to see the updated progress.\n\nBest regards,\nThe HomeHub Team`
    }),
    
    newExpense: (name, description, amount, paidBy, yourShare) => ({
        subject: `New Expense Added: ${description} 💰`,
        message: `Hi ${name || 'there'},\n\nA new expense has been added in HomeHub.\n\nDescription: ${description}\nTotal Amount: $${(amount || 0).toFixed(2)}\nPaid by: ${paidBy || 'Someone'}\nYour share: $${(yourShare || 0).toFixed(2)}\n\nLog in to HomeHub to view details and settle up.\n\nBest regards,\nThe HomeHub Team`
    }),
    
    debtSettled: (name, settledBy, amount) => ({
        subject: `Debt Settled: $${(amount || 0).toFixed(2)} 🤝`,
        message: `Hi ${name || 'there'},\n\n${settledBy || 'Someone'} has settled a debt with you!\n\nAmount: $${(amount || 0).toFixed(2)}\n\nLog in to HomeHub to view your updated balance.\n\nBest regards,\nThe HomeHub Team`
    }),
    
    invitation: (fromName, householdName, personalMessage) => ({
        subject: `${fromName || 'Someone'} invited you to join HomeHub! 🏠`,
        message: `Hi there!\n\n${fromName || 'Someone'} has invited you to join their household on HomeHub - a smart household management system.\n\n${personalMessage ? `Personal message: "${personalMessage}"\n\n` : ''}HomeHub helps you:\n• Manage household tasks together\n• Split and track shared expenses\n• Earn points and rewards for completing chores\n\nCreate your account at HomeHub to get started!\n\nBest regards,\nThe HomeHub Team`
    })
};

// Send notification email
async function sendNotificationEmail(userId, type, data = {}) {
    if (!userId) return;
    
    const user = state.users.find(u => u.id === userId);
    if (!user || !user.email) return;
    
    // Check user's notification preferences
    if (!user.emailNotifications) return;
    
    const preferences = user.notificationPreferences || {};
    
    // Check specific notification type preference
    const typeMap = {
        taskAssigned: 'taskAssignments',
        taskCompleted: 'taskAssignments',
        newExpense: 'expenseUpdates',
        debtSettled: 'debtSettlements'
    };
    
    if (typeMap[type] && preferences[typeMap[type]] === false) return;
    
    let emailContent;
    
    switch (type) {
        case 'welcome':
            emailContent = EmailTemplates.welcome(user.name);
            break;
        case 'passwordReset':
            emailContent = EmailTemplates.passwordReset(user.name, data.code);
            break;
        case 'taskAssigned':
            emailContent = EmailTemplates.taskAssigned(user.name, data.taskTitle, data.assignedBy, data.points);
            break;
        case 'taskCompleted':
            emailContent = EmailTemplates.taskCompleted(user.name, data.taskTitle, data.completedBy, data.points);
            break;
        case 'newExpense':
            emailContent = EmailTemplates.newExpense(user.name, data.description, data.amount, data.paidBy, data.yourShare);
            break;
        case 'debtSettled':
            emailContent = EmailTemplates.debtSettled(user.name, data.settledBy, data.amount);
            break;
        case 'invitation':
            emailContent = EmailTemplates.invitation(data.fromName, data.householdName, data.personalMessage);
            break;
        default:
            return;
    }
    
    if (emailContent) {
        await sendEmail(user.email, user.name, emailContent.subject, emailContent.message);
    }
}

// ========================================
// Loading Overlay
// ========================================
function showLoading() {
    const overlay = document.getElementById('loading-overlay');
    if (overlay) overlay.classList.remove('hidden');
}

function hideLoading() {
    const overlay = document.getElementById('loading-overlay');
    if (overlay) overlay.classList.add('hidden');
}

// ========================================
// Toast Notifications
// ========================================
function showToast(title, message, type = 'info') {
    const container = document.getElementById('toast-container');
    if (!container) {
        console.log(`Toast [${type}]: ${title} - ${message}`);
        return;
    }
    
    const toast = document.createElement('div');
    toast.className = `toast ${type}`;
    
    const icons = {
        success: 'fa-check',
        error: 'fa-times',
        warning: 'fa-exclamation',
        info: 'fa-info'
    };
    
    toast.innerHTML = `
        <div class="toast-icon">
            <i class="fas ${icons[type] || 'fa-info'}"></i>
        </div>
        <div class="toast-content">
            <div class="toast-title">${title}</div>
            <div class="toast-message">${message}</div>
        </div>
        <button class="toast-close">
            <i class="fas fa-times"></i>
        </button>
    `;
    
    container.appendChild(toast);
    
    const closeBtn = toast.querySelector('.toast-close');
    if (closeBtn) {
        closeBtn.addEventListener('click', () => removeToast(toast));
    }
    
    setTimeout(() => removeToast(toast), 5000);
}

function removeToast(toast) {
    if (!toast) return;
    toast.classList.add('toast-exit');
    setTimeout(() => {
        if (toast.parentNode) {
            toast.remove();
        }
    }, 300);
}

// ========================================
// Sound & Effects
// ========================================
function playSound(type) {
    if (!state.settings.soundEnabled) return;
    
    const sounds = {
        complete: [523.25, 659.25, 783.99],
        reward: [783.99, 987.77, 1174.66],
        notification: [440, 554.37]
    };
    
    const frequencies = sounds[type] || sounds.notification;
    
    try {
        const audioContext = new (window.AudioContext || window.webkitAudioContext)();
        
        frequencies.forEach((freq, i) => {
            const oscillator = audioContext.createOscillator();
            const gainNode = audioContext.createGain();
            
            oscillator.connect(gainNode);
            gainNode.connect(audioContext.destination);
            
            oscillator.frequency.value = freq;
            oscillator.type = 'sine';
            
            gainNode.gain.setValueAtTime(0.3, audioContext.currentTime + i * 0.1);
            gainNode.gain.exponentialRampToValueAtTime(0.01, audioContext.currentTime + i * 0.1 + 0.3);
            
            oscillator.start(audioContext.currentTime + i * 0.1);
            oscillator.stop(audioContext.currentTime + i * 0.1 + 0.3);
        });
    } catch (e) {
        console.log('Audio not supported');
    }
}

function triggerConfetti() {
    if (!state.settings.confettiEnabled) return;
    
    const container = document.getElementById('confetti-container');
    if (!container) return;
    
    const colors = ['#6366f1', '#ec4899', '#10b981', '#f59e0b', '#ef4444', '#8b5cf6'];
    
    for (let i = 0; i < 100; i++) {
        const confetti = document.createElement('div');
        confetti.className = 'confetti';
        confetti.style.left = Math.random() * 100 + 'vw';
        confetti.style.backgroundColor = colors[Math.floor(Math.random() * colors.length)];
        confetti.style.animationDelay = Math.random() * 0.5 + 's';
        confetti.style.animationDuration = (Math.random() * 2 + 2) + 's';
        
        const shapes = ['50%', '0', '50% 0 50% 50%'];
        confetti.style.borderRadius = shapes[Math.floor(Math.random() * shapes.length)];
        
        container.appendChild(confetti);
        
        setTimeout(() => {
            if (confetti.parentNode) {
                confetti.remove();
            }
        }, 5000);
    }
}

// ========================================
// Authentication Functions - FIXED
// ========================================
async function registerUser(name, email, password, color, emailNotifications = true) {
    // Validate inputs
    if (!name || !name.trim()) {
        throw new Error('Name is required');
    }
    
    if (!email || !email.trim()) {
        throw new Error('Email is required');
    }
    
    if (!password) {
        throw new Error('Password is required');
    }
    
    const trimmedEmail = email.trim().toLowerCase();
    const trimmedName = name.trim();
    
    // Check if email already exists (with null safety)
    const emailExists = state.users.some(u => {
        return u && u.email && u.email.toLowerCase() === trimmedEmail;
    });
    
    if (emailExists) {
        throw new Error('An account with this email already exists');
    }
    
    const hashedPassword = await hashPassword(password);
    const isFirstUser = state.users.length === 0;
    
    const user = {
        id: generateId('user'),
        name: trimmedName,
        email: trimmedEmail,
        password: hashedPassword,
        role: isFirstUser ? 'admin' : 'member',
        color: color || '#6366f1',
        points: 0,
        tasksCompleted: 0,
        totalPointsEarned: 0,
        emailNotifications: emailNotifications,
        notificationPreferences: {
            taskAssignments: true,
            expenseUpdates: true,
            debtSettlements: true,
            weeklySummary: false
        },
        emailVerified: false,
        createdAt: new Date().toISOString()
    };
    
    state.users.push(user);
    saveState();
    
    // Send welcome email (async, don't wait)
    sendNotificationEmail(user.id, 'welcome').catch(err => {
        console.log('Welcome email failed:', err);
    });
    
    return user;
}

async function loginUser(email, password) {
    if (!email || !email.trim()) {
        throw new Error('Email is required');
    }
    
    if (!password) {
        throw new Error('Password is required');
    }
    
    const trimmedEmail = email.trim().toLowerCase();
    
    // Find user with null safety
    const user = state.users.find(u => {
        return u && u.email && u.email.toLowerCase() === trimmedEmail;
    });
    
    if (!user) {
        throw new Error('No account found with this email');
    }
    
    if (!user.password) {
        throw new Error('Account has no password set. Please reset your password.');
    }
    
    const isValid = await verifyPassword(password, user.password);
    
    if (!isValid) {
        throw new Error('Incorrect password');
    }
    
    state.currentUser = user.id;
    saveState();
    
    return user;
}

function logout() {
    state.currentUser = null;
    saveState();
    
    const app = document.getElementById('app');
    const loginScreen = document.getElementById('login-screen');
    
    if (app) app.classList.add('hidden');
    if (loginScreen) loginScreen.classList.remove('hidden');
    
    document.body.classList.remove('is-admin');
    
    // Reset to login tab
    switchAuthTab('login');
}

async function requestPasswordReset(email) {
    if (!email || !email.trim()) {
        throw new Error('Email is required');
    }
    
    const trimmedEmail = email.trim().toLowerCase();
    
    const user = state.users.find(u => {
        return u && u.email && u.email.toLowerCase() === trimmedEmail;
    });
    
    if (!user) {
        throw new Error('No account found with this email');
    }
    
    const code = generateResetCode();
    const expiry = Date.now() + 15 * 60 * 1000; // 15 minutes
    
    if (!state.pendingResetCodes) {
        state.pendingResetCodes = {};
    }
    
    state.pendingResetCodes[trimmedEmail] = { code, expiry, userId: user.id };
    saveState();
    
    // Send reset code via email
    await sendNotificationEmail(user.id, 'passwordReset', { code });
    
    // For demo purposes, also log the code
    console.log('🔐 Password reset code for', trimmedEmail, ':', code);
    
    return true;
}

async function resetPassword(email, code, newPassword) {
    if (!email || !email.trim()) {
        throw new Error('Email is required');
    }
    
    const trimmedEmail = email.trim().toLowerCase();
    const resetData = state.pendingResetCodes?.[trimmedEmail];
    
    if (!resetData) {
        throw new Error('No password reset was requested for this email');
    }
    
    if (Date.now() > resetData.expiry) {
        delete state.pendingResetCodes[trimmedEmail];
        saveState();
        throw new Error('Reset code has expired. Please request a new one.');
    }
    
    if (resetData.code !== code) {
        throw new Error('Invalid reset code');
    }
    
    const user = state.users.find(u => u.id === resetData.userId);
    if (!user) {
        throw new Error('User not found');
    }
    
    user.password = await hashPassword(newPassword);
    delete state.pendingResetCodes[trimmedEmail];
    saveState();
    
    return true;
}

async function changePassword(currentPassword, newPassword) {
    const user = getCurrentUser();
    if (!user) throw new Error('Not logged in');
    
    const isValid = await verifyPassword(currentPassword, user.password);
    if (!isValid) {
        throw new Error('Current password is incorrect');
    }
    
    user.password = await hashPassword(newPassword);
    saveState();
    
    return true;
}

// ========================================
// Task Management
// ========================================
function createTask(taskData, sendEmailNotification = true) {
    const task = {
        id: generateId('task'),
        ...taskData,
        status: 'pending',
        createdBy: state.currentUser,
        createdAt: new Date().toISOString()
    };
    
    state.tasks.push(task);
    saveState();
    renderTasks();
    
    const assignee = state.users.find(u => u.id === task.assignee);
    const creator = getCurrentUser();
    
    addActivity(`New task "${task.title}" assigned to ${assignee?.name || 'Unknown'}`, 'task');
    addNotification(`New task: ${task.title}`, 'task');
    
    // Send email notification
    if (sendEmailNotification && assignee && assignee.id !== state.currentUser) {
        sendNotificationEmail(assignee.id, 'taskAssigned', {
            taskTitle: task.title,
            assignedBy: creator?.name || 'Someone',
            points: task.points
        });
    }
    
    showToast('Task Created', task.title, 'success');
}

function updateTask(taskId, updates) {
    const taskIndex = state.tasks.findIndex(t => t.id === taskId);
    if (taskIndex === -1) return;
    
    const task = state.tasks[taskIndex];
    const oldStatus = task.status;
    
    state.tasks[taskIndex] = { ...task, ...updates };
    
    if (updates.status === 'done' && oldStatus !== 'done') {
        completeTask(taskId);
    }
    
    saveState();
    renderTasks();
    updateDashboard();
}

function completeTask(taskId) {
    const task = state.tasks.find(t => t.id === taskId);
    if (!task) return;
    
    const assignee = state.users.find(u => u.id === task.assignee);
    if (assignee) {
        assignee.points += task.points;
        assignee.tasksCompleted = (assignee.tasksCompleted || 0) + 1;
        assignee.totalPointsEarned = (assignee.totalPointsEarned || 0) + task.points;
    }
    
    saveState();
    
    triggerConfetti();
    playSound('complete');
    
    addActivity(`${assignee?.name || 'Someone'} completed "${task.title}" and earned ${task.points} points!`, 'task');
    addNotification(`Task completed: ${task.title} (+${task.points} points)`, 'task');
    
    showToast('Task Completed! 🎉', `+${task.points} points earned`, 'success');
    
    // Notify all household members about task completion
    state.users.forEach(user => {
        if (user.id !== assignee?.id) {
            sendNotificationEmail(user.id, 'taskCompleted', {
                taskTitle: task.title,
                completedBy: assignee?.name || 'Someone',
                points: task.points
            });
        }
    });
    
    checkAchievements(assignee);
    updateDashboard();
    updateHeader();
}

function deleteTask(taskId) {
    const task = state.tasks.find(t => t.id === taskId);
    if (!task) return;
    
    const currentUser = getCurrentUser();
    const canDelete = isAdmin() || task.createdBy === currentUser.id || task.assignee === currentUser.id;
    
    if (!canDelete) {
        showToast('Permission Denied', 'You can only delete tasks you created or are assigned to', 'error');
        return;
    }
    
    state.tasks = state.tasks.filter(t => t.id !== taskId);
    saveState();
    renderTasks();
    
    showToast('Task Deleted', task.title, 'info');
}

function renderTasks() {
    const statuses = ['pending', 'in-progress', 'done'];
    
    statuses.forEach(status => {
        const container = document.getElementById(`${status}-tasks`);
        const countEl = document.getElementById(`${status.replace('-', '-')}-count`);
        
        if (!container || !countEl) return;
        
        const tasks = state.tasks.filter(t => t.status === status);
        
        countEl.textContent = tasks.length;
        
        if (tasks.length === 0) {
            container.innerHTML = '<div class="empty-state"><p>No tasks</p></div>';
            return;
        }
        
        container.innerHTML = tasks.map(task => {
            const assignee = state.users.find(u => u.id === task.assignee);
            const priorityClass = `priority-${task.priority}`;
            
            let dueBadge = '';
            if (task.dueDate) {
                const due = new Date(task.dueDate);
                const now = new Date();
                const daysUntil = Math.ceil((due - now) / (1000 * 60 * 60 * 24));
                if (daysUntil <= 1 && daysUntil >= 0) {
                    dueBadge = '<span class="task-badge due-soon">Due Soon</span>';
                }
            }
            
            return `
                <div class="task-card" draggable="true" data-task-id="${task.id}">
                    <div class="task-header">
                        <span class="task-title">${task.title}</span>
                        <div class="task-actions">
                            <button class="task-action-btn edit" title="Edit">
                                <i class="fas fa-edit"></i>
                            </button>
                            <button class="task-action-btn delete" title="Delete">
                                <i class="fas fa-trash"></i>
                            </button>
                        </div>
                    </div>
                    ${task.description ? `<p class="task-description">${task.description}</p>` : ''}
                    <div class="task-meta">
                        <div class="task-assignee">
                            <div class="task-assignee-avatar" style="background-color: ${assignee?.color || '#64748b'}">
                                ${getInitials(assignee?.name || '?')}
                            </div>
                            <span>${assignee?.name || 'Unassigned'}</span>
                        </div>
                        <div class="task-badges">
                            <span class="task-badge points"><i class="fas fa-coins"></i> ${task.points}</span>
                            <span class="task-badge ${priorityClass}">${task.priority}</span>
                            ${dueBadge}
                        </div>
                    </div>
                </div>
            `;
        }).join('');
        
        container.querySelectorAll('.task-card').forEach(card => {
            const taskId = card.dataset.taskId;
            
            card.querySelector('.edit').addEventListener('click', (e) => {
                e.stopPropagation();
                openEditTaskModal(taskId);
            });
            
            card.querySelector('.delete').addEventListener('click', (e) => {
                e.stopPropagation();
                if (confirm('Delete this task?')) {
                    deleteTask(taskId);
                }
            });
            
            card.addEventListener('dragstart', handleDragStart);
            card.addEventListener('dragend', handleDragEnd);
        });
    });
    
    document.querySelectorAll('.task-list').forEach(list => {
        list.addEventListener('dragover', handleDragOver);
        list.addEventListener('dragleave', handleDragLeave);
        list.addEventListener('drop', handleDrop);
    });
}

// Drag and Drop
let draggedTask = null;

function handleDragStart(e) {
    draggedTask = e.target;
    e.target.classList.add('dragging');
    e.dataTransfer.effectAllowed = 'move';
}

function handleDragEnd(e) {
    e.target.classList.remove('dragging');
    document.querySelectorAll('.task-list').forEach(list => {
        list.classList.remove('drag-over');
    });
}

function handleDragOver(e) {
    e.preventDefault();
    e.currentTarget.classList.add('drag-over');
}

function handleDragLeave(e) {
    e.currentTarget.classList.remove('drag-over');
}

function handleDrop(e) {
    e.preventDefault();
    e.currentTarget.classList.remove('drag-over');
    
    if (draggedTask) {
        const taskId = draggedTask.dataset.taskId;
        const newStatus = e.currentTarget.dataset.status;
        updateTask(taskId, { status: newStatus });
    }
}

function openEditTaskModal(taskId) {
    const task = state.tasks.find(t => t.id === taskId);
    if (!task) return;
    
    document.getElementById('task-modal-title').textContent = 'Edit Task';
    document.getElementById('task-id').value = task.id;
    document.getElementById('task-title').value = task.title;
    document.getElementById('task-description').value = task.description || '';
    document.getElementById('task-assignee').value = task.assignee;
    document.getElementById('task-points').value = task.points;
    document.getElementById('task-priority').value = task.priority;
    document.getElementById('task-due-date').value = task.dueDate || '';
    
    openModal('task-modal');
}

// ========================================
// Expense Management
// ========================================
function addExpense(expenseData, sendEmailNotification = true) {
    const expense = {
        id: generateId('expense'),
        ...expenseData,
        createdBy: state.currentUser,
        createdAt: new Date().toISOString()
    };
    
    state.expenses.push(expense);
    saveState();
    
    const payer = state.users.find(u => u.id === expense.paidBy);
    addActivity(`${payer?.name} added expense: ${expense.description} (${formatCurrency(expense.amount)})`, 'expense');
    addNotification(`New expense: ${expense.description} - ${formatCurrency(expense.amount)}`, 'expense');
    
    showToast('Expense Added', `${expense.description} - ${formatCurrency(expense.amount)}`, 'success');
    
    // Send email notifications to involved members
    if (sendEmailNotification) {
        expense.splits.forEach(split => {
            if (split.userId !== expense.paidBy) {
                sendNotificationEmail(split.userId, 'newExpense', {
                    description: expense.description,
                    amount: expense.amount,
                    paidBy: payer?.name || 'Someone',
                    yourShare: split.amount
                });
            }
        });
    }
    
    renderExpenses();
    updateDashboard();
    checkAchievements(getCurrentUser());
}

function calculateBalances() {
    const balances = {};
    
    state.users.forEach(user => {
        balances[user.id] = 0;
    });
    
    state.expenses.forEach(expense => {
        const payerId = expense.paidBy;
        const splits = expense.splits;
        const amount = expense.amount;
        
        balances[payerId] += amount;
        
        splits.forEach(split => {
            balances[split.userId] -= split.amount;
        });
    });
    
    state.settlements.forEach(settlement => {
        balances[settlement.from] += settlement.amount;
        balances[settlement.to] -= settlement.amount;
    });
    
    return balances;
}

function getSimplifiedDebts() {
    const balances = calculateBalances();
    const debts = [];
    
    const debtors = [];
    const creditors = [];
    
    Object.entries(balances).forEach(([userId, balance]) => {
        if (balance < -0.01) {
            debtors.push({ userId, amount: -balance });
        } else if (balance > 0.01) {
            creditors.push({ userId, amount: balance });
        }
    });
    
    debtors.sort((a, b) => b.amount - a.amount);
    creditors.sort((a, b) => b.amount - a.amount);
    
    let i = 0, j = 0;
    while (i < debtors.length && j < creditors.length) {
        const debtor = debtors[i];
        const creditor = creditors[j];
        const amount = Math.min(debtor.amount, creditor.amount);
        
        if (amount > 0.01) {
            debts.push({
                from: debtor.userId,
                to: creditor.userId,
                amount: Math.round(amount * 100) / 100
            });
        }
        
        debtor.amount -= amount;
        creditor.amount -= amount;
        
        if (debtor.amount < 0.01) i++;
        if (creditor.amount < 0.01) j++;
    }
    
    return debts;
}

function settleDebt(fromId, toId, amount, sendEmailNotification = true) {
    const currentUser = getCurrentUser();
    
    if (fromId !== currentUser.id && !isAdmin()) {
        showToast('Permission Denied', 'You can only settle your own debts', 'error');
        return;
    }
    
    const settlement = {
        id: generateId('settle'),
        from: fromId,
        to: toId,
        amount,
        settledBy: state.currentUser,
        createdAt: new Date().toISOString()
    };
    
    state.settlements.push(settlement);
    saveState();
    
    const fromUser = state.users.find(u => u.id === fromId);
    const toUser = state.users.find(u => u.id === toId);
    
    addActivity(`${fromUser?.name} settled ${formatCurrency(amount)} with ${toUser?.name}`, 'settlement');
    addNotification(`Debt settled: ${fromUser?.name} paid ${toUser?.name} ${formatCurrency(amount)}`, 'settlement');
    
    playSound('complete');
    showToast('Debt Settled! ✓', `${formatCurrency(amount)} has been settled`, 'success');
    
    // Send email notification
    if (sendEmailNotification) {
        sendNotificationEmail(toId, 'debtSettled', {
            settledBy: fromUser?.name || 'Someone',
            amount
        });
    }
    
    renderExpenses();
    updateDashboard();
}

function settleAllDebts() {
    if (!isAdmin()) {
        showToast('Permission Denied', 'Only admin can settle all debts', 'error');
        return;
    }
    
    const debts = getSimplifiedDebts();
    debts.forEach(debt => {
        const settlement = {
            id: generateId('settle'),
            from: debt.from,
            to: debt.to,
            amount: debt.amount,
            settledBy: state.currentUser,
            createdAt: new Date().toISOString()
        };
        state.settlements.push(settlement);
    });
    
    saveState();
    
    addActivity('All debts have been settled by admin', 'settlement');
    addNotification('All household debts have been settled!', 'settlement');
    
    triggerConfetti();
    playSound('complete');
    showToast('All Debts Settled! 🎉', 'Everyone is now square', 'success');
    
    // Notify all users
    state.users.forEach(user => {
        sendNotificationEmail(user.id, 'debtSettled', {
            settledBy: 'Admin',
            amount: 0 // All debts
        });
    });
    
    renderExpenses();
    updateDashboard();
}

function renderExpenses() {
    const currentUser = getCurrentUser();
    if (!currentUser) return;
    
    const balances = calculateBalances();
    const debts = getSimplifiedDebts();
    
    let youOwe = 0;
    let youGet = 0;
    
    debts.forEach(debt => {
        if (debt.from === currentUser.id) youOwe += debt.amount;
        if (debt.to === currentUser.id) youGet += debt.amount;
    });
    
    const youOweEl = document.getElementById('you-owe');
    const youGetEl = document.getElementById('you-get');
    const netBalanceEl = document.getElementById('net-balance');
    
    if (youOweEl) youOweEl.textContent = formatCurrency(youOwe);
    if (youGetEl) youGetEl.textContent = formatCurrency(youGet);
    
    const netBalance = youGet - youOwe;
    if (netBalanceEl) {
        netBalanceEl.textContent = formatCurrency(Math.abs(netBalance));
        netBalanceEl.className = 'balance-amount ' + (netBalance >= 0 ? 'positive' : 'negative');
    }
    
    renderDebtsList(debts);
    renderExpenseHistory();
    renderExpenseChart();
}

function renderDebtsList(debts) {
    const container = document.getElementById('debts-list');
    if (!container) return;
    
    const currentUser = getCurrentUser();
    
    if (debts.length === 0) {
        container.innerHTML = `
            <div class="empty-state">
                <i class="fas fa-check-circle"></i>
                <h3>All Settled!</h3>
                <p>No outstanding debts</p>
            </div>
        `;
        return;
    }
    
    container.innerHTML = debts.map(debt => {
        const fromUser = state.users.find(u => u.id === debt.from);
        const toUser = state.users.find(u => u.id === debt.to);
        const canSettle = debt.from === currentUser.id || isAdmin();
        
        return `
            <div class="debt-item">
                <div class="debt-info">
                    <div class="debt-arrow">
                        <div class="debt-avatar" style="background-color: ${fromUser?.color || '#64748b'}">
                            ${getInitials(fromUser?.name || '?')}
                        </div>
                        <i class="fas fa-arrow-right"></i>
                        <div class="debt-avatar" style="background-color: ${toUser?.color || '#64748b'}">
                            ${getInitials(toUser?.name || '?')}
                        </div>
                    </div>
                    <span>${fromUser?.name} owes ${toUser?.name}</span>
                </div>
                <div class="debt-amount">${formatCurrency(debt.amount)}</div>
                <div class="debt-actions">
                    ${canSettle ? `
                        <button class="btn btn-sm btn-success settle-btn" 
                                data-from="${debt.from}" 
                                data-to="${debt.to}" 
                                data-amount="${debt.amount}">
                            Settle
                        </button>
                    ` : ''}
                </div>
            </div>
        `;
    }).join('');
    
    container.querySelectorAll('.settle-btn').forEach(btn => {
        btn.addEventListener('click', () => {
            openSettleModal(btn.dataset.from, btn.dataset.to, parseFloat(btn.dataset.amount));
        });
    });
}

function renderExpenseHistory() {
    const container = document.getElementById('expense-history');
    if (!container) return;
    
    const filterEl = document.getElementById('expense-filter');
    const filter = filterEl ? filterEl.value : 'all';
    
    let expenses = [...state.expenses].sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
    
    if (filter !== 'all') {
        expenses = expenses.filter(e => e.category === filter);
    }
    
    if (expenses.length === 0) {
        container.innerHTML = `
            <div class="empty-state">
                <i class="fas fa-receipt"></i>
                <h3>No Expenses</h3>
                <p>Add your first expense to get started</p>
            </div>
        `;
        return;
    }
    
    const categoryIcons = {
        groceries: '🛒',
        utilities: '💡',
        rent: '🏠',
        entertainment: '🎬',
        dining: '🍽️',
        transportation: '🚗',
        other: '📦'
    };
    
    const currentUser = getCurrentUser();
    
    container.innerHTML = expenses.slice(0, 20).map(expense => {
        const payer = state.users.find(u => u.id === expense.paidBy);
        const userSplit = expense.splits.find(s => s.userId === currentUser.id);
        const userOwes = userSplit ? userSplit.amount : 0;
        
        return `
            <div class="expense-item">
                <div class="expense-category-icon">
                    ${categoryIcons[expense.category] || '📦'}
                </div>
                <div class="expense-details">
                    <div class="expense-name">${expense.description}</div>
                    <div class="expense-meta">
                        Paid by ${payer?.name || 'Unknown'} • ${formatDate(expense.createdAt)}
                    </div>
                </div>
                <div class="expense-amount-info">
                    <span class="expense-total">${formatCurrency(expense.amount)}</span>
                    <span class="expense-split">Your share: ${formatCurrency(userOwes)}</span>
                </div>
            </div>
        `;
    }).join('');
}

function renderExpenseChart() {
    const canvas = document.getElementById('expense-chart');
    if (!canvas) return;
    
    const ctx = canvas.getContext('2d');
    
    if (window.expenseChart) {
        window.expenseChart.destroy();
    }
    
    const categoryTotals = {};
    const categoryLabels = {
        groceries: 'Groceries',
        utilities: 'Utilities',
        rent: 'Rent',
        entertainment: 'Entertainment',
        dining: 'Dining',
        transportation: 'Transportation',
        other: 'Other'
    };
    
    state.expenses.forEach(expense => {
        categoryTotals[expense.category] = (categoryTotals[expense.category] || 0) + expense.amount;
    });
    
    const labels = Object.keys(categoryTotals).map(k => categoryLabels[k] || k);
    const data = Object.values(categoryTotals);
    const colors = ['#6366f1', '#ec4899', '#10b981', '#f59e0b', '#ef4444', '#8b5cf6', '#64748b'];
    
    if (data.length === 0) {
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        ctx.font = '14px Inter';
        ctx.fillStyle = getComputedStyle(document.documentElement).getPropertyValue('--text-muted').trim();
        ctx.textAlign = 'center';
        ctx.fillText('No expense data yet', canvas.width / 2, canvas.height / 2);
        return;
    }
    
    window.expenseChart = new Chart(ctx, {
        type: 'doughnut',
        data: {
            labels,
            datasets: [{
                data,
                backgroundColor: colors,
                borderWidth: 0
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: {
                    position: 'right',
                    labels: {
                        padding: 20,
                        usePointStyle: true,
                        font: { family: 'Inter' }
                    }
                }
            }
        }
    });
}

function openSettleModal(fromId, toId, amount) {
    const fromUser = state.users.find(u => u.id === fromId);
    const toUser = state.users.find(u => u.id === toId);
    
    document.getElementById('settle-description').textContent = 
        `${fromUser?.name} will pay ${toUser?.name}`;
    document.getElementById('settle-amount').textContent = formatCurrency(amount);
    
    const confirmBtn = document.getElementById('confirm-settle');
    confirmBtn.onclick = () => {
        settleDebt(fromId, toId, amount);
        closeModal('settle-modal');
    };
    
    openModal('settle-modal');
}

// ========================================
// Rewards System
// ========================================
function renderRewards() {
    const currentUser = getCurrentUser();
    if (!currentUser) return;
    
    const pointsBalanceEl = document.getElementById('rewards-points-balance');
    if (pointsBalanceEl) {
        pointsBalanceEl.textContent = `${currentUser.points} Points`;
    }
    
    const container = document.getElementById('rewards-grid');
    if (!container) return;
    
    container.innerHTML = state.rewards.map(reward => {
        const canAfford = currentUser.points >= reward.cost;
        
        return `
            <div class="reward-card">
                <div class="reward-image">${reward.icon}</div>
                <div class="reward-content">
                    <h3 class="reward-title">${reward.name}</h3>
                    <p class="reward-description">${reward.description}</p>
                    <div class="reward-footer">
                        <div class="reward-cost">
                            <i class="fas fa-coins"></i>
                            ${reward.cost}
                        </div>
                        <button class="btn btn-primary btn-redeem" 
                                data-reward-id="${reward.id}"
                                ${!canAfford ? 'disabled' : ''}>
                            ${canAfford ? 'Redeem' : 'Not Enough'}
                        </button>
                    </div>
                </div>
            </div>
        `;
    }).join('');
    
    container.querySelectorAll('.btn-redeem:not([disabled])').forEach(btn => {
        btn.addEventListener('click', () => redeemReward(btn.dataset.rewardId));
    });
    
    renderRedemptionHistory();
}

function redeemReward(rewardId) {
    const reward = state.rewards.find(r => r.id === rewardId);
    const currentUser = getCurrentUser();
    
    if (!reward || !currentUser) return;
    
    if (currentUser.points < reward.cost) {
        showToast('Not Enough Points', `You need ${reward.cost - currentUser.points} more points`, 'error');
        return;
    }
    
    currentUser.points -= reward.cost;
    
    const redemption = {
        id: generateId('redemption'),
        rewardId: reward.id,
        rewardName: reward.name,
        rewardIcon: reward.icon,
        cost: reward.cost,
        userId: currentUser.id,
        redeemedAt: new Date().toISOString()
    };
    
    state.redemptions.push(redemption);
    saveState();
    
    triggerConfetti();
    playSound('reward');
    
    addActivity(`${currentUser.name} redeemed "${reward.name}" for ${reward.cost} points!`, 'reward');
    addNotification(`Reward redeemed: ${reward.name}`, 'reward');
    
    showToast('Reward Redeemed! 🎁', `Enjoy your ${reward.name}!`, 'success');
    
    checkAchievements(currentUser);
    renderRewards();
    updateDashboard();
    updateHeader();
}

function renderRedemptionHistory() {
    const container = document.getElementById('redemption-list');
    if (!container) return;
    
    const currentUser = getCurrentUser();
    
    const userRedemptions = state.redemptions
        .filter(r => r.userId === currentUser.id)
        .sort((a, b) => new Date(b.redeemedAt) - new Date(a.redeemedAt));
    
    if (userRedemptions.length === 0) {
        container.innerHTML = '<div class="empty-state"><p>No redemptions yet</p></div>';
        return;
    }
    
    container.innerHTML = userRedemptions.slice(0, 10).map(redemption => `
        <div class="redemption-item">
            <div class="redemption-icon">${redemption.rewardIcon}</div>
            <div class="redemption-details">
                <div class="redemption-name">${redemption.rewardName}</div>
                <div class="redemption-date">${formatDate(redemption.redeemedAt)}</div>
            </div>
            <div class="redemption-cost">-${redemption.cost} pts</div>
        </div>
    `).join('');
}

// ========================================
// Members
// ========================================
function renderMembers() {
    const container = document.getElementById('members-grid');
    if (!container) return;
    
    container.innerHTML = state.users.map(user => {
        const tasksCompleted = state.tasks.filter(t => t.assignee === user.id && t.status === 'done').length;
        const achievements = getUserAchievements(user);
        
        return `
            <div class="member-card">
                <div class="member-header" style="background: linear-gradient(135deg, ${user.color} 0%, ${adjustColor(user.color, -30)} 100%)">
                    <div class="member-avatar" style="background-color: ${adjustColor(user.color, -20)}">
                        ${getInitials(user.name)}
                    </div>
                    <h3 class="member-name">${user.name}</h3>
                    <div class="member-email">
                        <i class="fas fa-envelope"></i>
                        ${user.email}
                    </div>
                    <div class="member-role">
                        ${user.role === 'admin' ? '<i class="fas fa-crown"></i> Owner' : '<i class="fas fa-user"></i> Member'}
                    </div>
                </div>
                <div class="member-stats">
                    <div class="member-stat">
                        <span class="member-stat-value">${user.points || 0}</span>
                        <span class="member-stat-label">Points</span>
                    </div>
                    <div class="member-stat">
                        <span class="member-stat-value">${tasksCompleted}</span>
                        <span class="member-stat-label">Tasks Done</span>
                    </div>
                    <div class="member-stat">
                        <span class="member-stat-value">${achievements.unlocked.length}</span>
                        <span class="member-stat-label">Badges</span>
                    </div>
                </div>
                <div class="member-badges">
                    <h4>Achievements</h4>
                    <div class="badges-list">
                        ${state.achievements.slice(0, 6).map(ach => {
                            const isUnlocked = achievements.unlocked.some(a => a.id === ach.id);
                            return `
                                <div class="badge-mini ${isUnlocked ? '' : 'locked'}" title="${ach.name}">
                                    ${ach.icon}
                                </div>
                            `;
                        }).join('')}
                    </div>
                </div>
            </div>
        `;
    }).join('');
}

function adjustColor(color, amount) {
    const hex = color.replace('#', '');
    const num = parseInt(hex, 16);
    const r = Math.min(255, Math.max(0, (num >> 16) + amount));
    const g = Math.min(255, Math.max(0, ((num >> 8) & 0x00FF) + amount));
    const b = Math.min(255, Math.max(0, (num & 0x0000FF) + amount));
    return `#${((r << 16) | (g << 8) | b).toString(16).padStart(6, '0')}`;
}

// ========================================
// Achievements System
// ========================================
function getUserAchievements(user) {
    const tasksCompleted = state.tasks.filter(t => t.assignee === user.id && t.status === 'done').length;
    const totalPoints = user.totalPointsEarned || user.points || 0;
    const redemptionsCount = state.redemptions.filter(r => r.userId === user.id).length;
    const expensesAdded = state.expenses.filter(e => e.createdBy === user.id).length;
    
    const unlocked = [];
    const locked = [];
    
    state.achievements.forEach(ach => {
        let progress = 0;
        let isUnlocked = false;
        
        switch (ach.type) {
            case 'tasks':
                progress = tasksCompleted;
                isUnlocked = tasksCompleted >= ach.requirement;
                break;
            case 'points':
                progress = totalPoints;
                isUnlocked = totalPoints >= ach.requirement;
                break;
            case 'redemptions':
                progress = redemptionsCount;
                isUnlocked = redemptionsCount >= ach.requirement;
                break;
            case 'expenses':
                progress = expensesAdded;
                isUnlocked = expensesAdded >= ach.requirement;
                break;
        }
        
        const achWithProgress = { ...ach, progress, isUnlocked };
        
        if (isUnlocked) {
            unlocked.push(achWithProgress);
        } else {
            locked.push(achWithProgress);
        }
    });
    
    return { unlocked, locked };
}

function checkAchievements(user) {
    if (!user) return;
    
    const achievements = getUserAchievements(user);
    const previouslyUnlocked = user.unlockedAchievements || [];
    
    achievements.unlocked.forEach(ach => {
        if (!previouslyUnlocked.includes(ach.id)) {
            if (!user.unlockedAchievements) {
                user.unlockedAchievements = [];
            }
            user.unlockedAchievements.push(ach.id);
            
            triggerConfetti();
            playSound('reward');
            
            showToast('Achievement Unlocked! 🏆', `${ach.icon} ${ach.name}`, 'success');
            addNotification(`Achievement unlocked: ${ach.name}`, 'reward');
            addActivity(`${user.name} unlocked achievement "${ach.name}"!`, 'reward');
        }
    });
    
    saveState();
}

function renderAchievements() {
    const container = document.getElementById('achievements-grid');
    if (!container) return;
    
    const currentUser = getCurrentUser();
    if (!currentUser) return;
    
    const achievements = getUserAchievements(currentUser);
    const allAchievements = [...achievements.unlocked, ...achievements.locked];
    
    container.innerHTML = allAchievements.map(ach => {
        const progressPercent = Math.min(100, (ach.progress / ach.requirement) * 100);
        
        return `
            <div class="achievement-card ${ach.isUnlocked ? 'unlocked' : 'locked'}">
                <div class="achievement-icon">${ach.icon}</div>
                <div class="achievement-content">
                    <h3 class="achievement-title">${ach.name}</h3>
                    <p class="achievement-description">${ach.description}</p>
                    <div class="achievement-progress">
                        <div class="achievement-progress-bar" style="width: ${progressPercent}%"></div>
                    </div>
                    <div class="achievement-status">
                        ${ach.isUnlocked ? '✓ Unlocked!' : `${ach.progress} / ${ach.requirement}`}
                    </div>
                </div>
            </div>
        `;
    }).join('');
}

// ========================================
// Dashboard
// ========================================
function updateDashboard() {
    const currentUser = getCurrentUser();
    if (!currentUser) return;
    
    const completedTasks = state.tasks.filter(t => t.status === 'done').length;
    const pendingTasks = state.tasks.filter(t => t.status !== 'done').length;
    const totalPoints = state.users.reduce((sum, u) => sum + (u.points || 0), 0);
    
    const statTasksCompleted = document.getElementById('stat-tasks-completed');
    const statTasksPending = document.getElementById('stat-tasks-pending');
    const statTotalPoints = document.getElementById('stat-total-points');
    
    if (statTasksCompleted) statTasksCompleted.textContent = completedTasks;
    if (statTasksPending) statTasksPending.textContent = pendingTasks;
    if (statTotalPoints) statTotalPoints.textContent = totalPoints;
    
    const balances = calculateBalances();
    const userBalance = balances[currentUser.id] || 0;
    const statBalance = document.getElementById('stat-balance');
    if (statBalance) {
        statBalance.textContent = formatCurrency(Math.abs(userBalance));
        statBalance.className = 'stat-value ' + (userBalance >= 0 ? 'positive' : 'negative');
    }
    
    renderLeaderboard();
    renderActivityFeed();
    renderTasksChart();
    renderBalancesOverview();
}

function renderLeaderboard() {
    const container = document.getElementById('leaderboard');
    if (!container) return;
    
    const sortedUsers = [...state.users].sort((a, b) => (b.points || 0) - (a.points || 0));
    
    container.innerHTML = sortedUsers.map((user, index) => {
        const rankClass = index === 0 ? 'gold' : index === 1 ? 'silver' : index === 2 ? 'bronze' : 'default';
        
        return `
            <div class="leaderboard-item">
                <div class="leaderboard-rank ${rankClass}">${index + 1}</div>
                <div class="leaderboard-user">
                    <div class="leaderboard-avatar" style="background-color: ${user.color}">
                        ${getInitials(user.name)}
                    </div>
                    <span>${user.name}</span>
                </div>
                <div class="leaderboard-points">${user.points || 0} pts</div>
            </div>
        `;
    }).join('');
}

function renderTasksChart() {
    const canvas = document.getElementById('tasks-chart');
    if (!canvas) return;
    
    const ctx = canvas.getContext('2d');
    
    if (window.tasksChart) {
        window.tasksChart.destroy();
    }
    
    const days = [];
    const completions = [];
    
    for (let i = 6; i >= 0; i--) {
        const date = new Date();
        date.setDate(date.getDate() - i);
        const dateStr = date.toISOString().split('T')[0];
        
        days.push(date.toLocaleDateString('en-US', { weekday: 'short' }));
        
        const count = state.tasks.filter(t => {
            if (t.status !== 'done') return false;
            const taskDate = new Date(t.createdAt).toISOString().split('T')[0];
            return taskDate === dateStr;
        }).length;
        
        completions.push(count);
    }
    
    window.tasksChart = new Chart(ctx, {
        type: 'bar',
        data: {
            labels: days,
            datasets: [{
                label: 'Tasks Completed',
                data: completions,
                backgroundColor: 'rgba(99, 102, 241, 0.8)',
                borderRadius: 8,
                borderSkipped: false
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: { display: false }
            },
            scales: {
                y: {
                    beginAtZero: true,
                    ticks: { stepSize: 1 },
                    grid: { display: false }
                },
                x: {
                    grid: { display: false }
                }
            }
        }
    });
}

function renderBalancesOverview() {
    const container = document.getElementById('balances-overview');
    if (!container) return;
    
    const balances = calculateBalances();
    
    const balanceItems = state.users.map(user => ({
        user,
        balance: balances[user.id] || 0
    })).filter(item => Math.abs(item.balance) > 0.01);
    
    if (balanceItems.length === 0) {
        container.innerHTML = `
            <div class="empty-state">
                <i class="fas fa-check-circle"></i>
                <p>All balances settled!</p>
            </div>
        `;
        return;
    }
    
    container.innerHTML = balanceItems.map(item => `
        <div class="balance-item">
            <div class="balance-user">
                <div class="leaderboard-avatar" style="background-color: ${item.user.color}">
                    ${getInitials(item.user.name)}
                </div>
                <span>${item.user.name}</span>
            </div>
            <span class="balance-amount ${item.balance >= 0 ? 'positive' : 'negative'}">
                ${item.balance >= 0 ? '+' : ''}${formatCurrency(item.balance)}
            </span>
        </div>
    `).join('');
}

// ========================================
// Header Updates
// ========================================
function updateHeader() {
    const currentUser = getCurrentUser();
    if (!currentUser) return;
    
    const headerPoints = document.getElementById('header-points');
    if (headerPoints) {
        headerPoints.innerHTML = `
            <i class="fas fa-coins"></i>
            <span>${currentUser.points || 0}</span>
        `;
    }
    
    const sidebarUserInfo = document.getElementById('sidebar-user-info');
    if (sidebarUserInfo) {
        sidebarUserInfo.innerHTML = `
            <div class="user-avatar" style="background-color: ${currentUser.color}">
                ${getInitials(currentUser.name)}
            </div>
            <div class="user-details">
                <span class="user-name">${currentUser.name}</span>
                <span class="user-role">${currentUser.role === 'admin' ? '👑 Owner' : '👤 Member'}</span>
            </div>
        `;
    }
    
    // Update settings email display
    const settingsEmail = document.getElementById('settings-email');
    if (settingsEmail) {
        settingsEmail.textContent = currentUser.email;
    }
}

// ========================================
// Search Functionality
// ========================================
function performSearch(query) {
    const results = [];
    const lowerQuery = query.toLowerCase();
    
    // Search tasks
    state.tasks.forEach(task => {
        if (task.title.toLowerCase().includes(lowerQuery) || 
            (task.description && task.description.toLowerCase().includes(lowerQuery))) {
            results.push({
                type: 'task',
                icon: 'fa-tasks',
                title: task.title,
                meta: `Task • ${task.status}`,
                action: () => {
                    navigateToPage('tasks');
                    closeModal('search-modal');
                }
            });
        }
    });
    
    // Search members
    state.users.forEach(user => {
        if (user.name.toLowerCase().includes(lowerQuery) || 
            user.email.toLowerCase().includes(lowerQuery)) {
            results.push({
                type: 'member',
                icon: 'fa-user',
                title: user.name,
                meta: `Member • ${user.email}`,
                action: () => {
                    navigateToPage('members');
                    closeModal('search-modal');
                }
            });
        }
    });
    
    // Search expenses
    state.expenses.forEach(expense => {
        if (expense.description.toLowerCase().includes(lowerQuery)) {
            results.push({
                type: 'expense',
                icon: 'fa-receipt',
                title: expense.description,
                meta: `Expense • ${formatCurrency(expense.amount)}`,
                action: () => {
                    navigateToPage('expenses');
                    closeModal('search-modal');
                }
            });
        }
    });
    
    renderSearchResults(results);
}

function renderSearchResults(results) {
    const container = document.getElementById('search-results');
    if (!container) return;
    
    if (results.length === 0) {
        container.innerHTML = '<div class="search-no-results">No results found</div>';
        return;
    }
    
    container.innerHTML = results.slice(0, 10).map((result, index) => `
        <div class="search-result-item" data-index="${index}">
            <div class="search-result-icon">
                <i class="fas ${result.icon}"></i>
            </div>
            <div class="search-result-content">
                <div class="search-result-title">${result.title}</div>
                <div class="search-result-meta">${result.meta}</div>
            </div>
        </div>
    `).join('');
    
    container.querySelectorAll('.search-result-item').forEach((item, index) => {
        item.addEventListener('click', () => results[index].action());
    });
}

// ========================================
// Modal Management
// ========================================
function openModal(modalId) {
    const modal = document.getElementById(modalId);
    if (modal) {
        modal.classList.add('active');
        document.body.style.overflow = 'hidden';
    }
}

function closeModal(modalId) {
    const modal = document.getElementById(modalId);
    if (modal) {
        modal.classList.remove('active');
        document.body.style.overflow = '';
    }
}

function closeAllModals() {
    document.querySelectorAll('.modal.active').forEach(modal => {
        modal.classList.remove('active');
    });
    document.body.style.overflow = '';
}

// ========================================
// Navigation
// ========================================
function navigateToPage(pageId) {
    // Update nav items
    document.querySelectorAll('.nav-item').forEach(item => {
        item.classList.toggle('active', item.dataset.page === pageId);
    });
    
    // Update pages
    document.querySelectorAll('.page').forEach(page => {
        page.classList.toggle('active', page.id === `page-${pageId}`);
    });
    
    // Refresh page content
    switch (pageId) {
        case 'dashboard':
            updateDashboard();
            break;
        case 'tasks':
            renderTasks();
            break;
        case 'expenses':
            renderExpenses();
            break;
        case 'rewards':
            renderRewards();
            break;
        case 'members':
            renderMembers();
            break;
        case 'achievements':
            renderAchievements();
            break;
    }
    
    // Close mobile sidebar
    const sidebar = document.querySelector('.sidebar');
    if (sidebar) {
        sidebar.classList.remove('open');
    }
}

// ========================================
// Theme Management
// ========================================
function toggleTheme() {
    const html = document.documentElement;
    const currentTheme = html.getAttribute('data-theme');
    const newTheme = currentTheme === 'light' ? 'dark' : 'light';
    
    html.setAttribute('data-theme', newTheme);
    state.settings.theme = newTheme;
    saveState();
    
    // Update icon
    const themeIcon = document.querySelector('#theme-toggle i');
    if (themeIcon) {
        themeIcon.className = newTheme === 'light' ? 'fas fa-moon' : 'fas fa-sun';
    }
    
    // Update settings toggle
    const darkModeToggle = document.getElementById('dark-mode-toggle');
    if (darkModeToggle) {
        darkModeToggle.checked = newTheme === 'dark';
    }
}

function applyTheme() {
    const theme = state.settings.theme || 'light';
    document.documentElement.setAttribute('data-theme', theme);
    
    const themeIcon = document.querySelector('#theme-toggle i');
    if (themeIcon) {
        themeIcon.className = theme === 'light' ? 'fas fa-moon' : 'fas fa-sun';
    }
    
    const darkModeToggle = document.getElementById('dark-mode-toggle');
    if (darkModeToggle) {
        darkModeToggle.checked = theme === 'dark';
    }
}

// ========================================
// Form Handling
// ========================================
function populateAssigneeSelect() {
    const select = document.getElementById('task-assignee');
    if (select) {
        select.innerHTML = state.users.map(user => 
            `<option value="${user.id}">${user.name}</option>`
        ).join('');
    }
}

function populateExpenseForm() {
    // Paid by select
    const paidBySelect = document.getElementById('expense-paid-by');
    if (paidBySelect) {
        paidBySelect.innerHTML = state.users.map(user => 
            `<option value="${user.id}" ${user.id === state.currentUser ? 'selected' : ''}>${user.name}</option>`
        ).join('');
    }
    
    // Split members
    updateSplitMembers();
}

function updateSplitMembers() {
    const container = document.getElementById('split-members');
    if (!container) return;
    
    const splitTypeEl = document.querySelector('input[name="split-type"]:checked');
    const splitType = splitTypeEl ? splitTypeEl.value : 'equal';
    
    container.innerHTML = state.users.map(user => `
        <div class="split-member-item">
            <input type="checkbox" id="split-${user.id}" value="${user.id}" checked>
            <div class="split-member-info">
                <div class="split-member-avatar" style="background-color: ${user.color}">
                    ${getInitials(user.name)}
                </div>
                <label for="split-${user.id}">${user.name}</label>
            </div>
            ${splitType !== 'equal' ? `
                <div class="split-member-input">
                    <input type="number" 
                           id="split-amount-${user.id}" 
                           placeholder="${splitType === 'percentage' ? '%' : '$'}"
                           min="0"
                           step="${splitType === 'percentage' ? '1' : '0.01'}">
                </div>
            ` : ''}
        </div>
    `).join('');
}

// ========================================
// Auth Tab Switching
// ========================================
function switchAuthTab(tab) {
    // Update tabs
    document.querySelectorAll('.auth-tab').forEach(t => {
        t.classList.toggle('active', t.dataset.tab === tab);
    });
    
    // Update forms
    document.querySelectorAll('.auth-form').forEach(form => {
        form.classList.remove('active');
    });
    
    const formId = tab === 'login' ? 'login-form' : 
                   tab === 'register' ? 'register-form' :
                   tab === 'forgot' ? 'forgot-password-form' :
                   tab === 'reset' ? 'reset-password-form' : 'login-form';
    
    const form = document.getElementById(formId);
    if (form) {
        form.classList.add('active');
    }
}

// ========================================
// Password Toggle
// ========================================
function setupPasswordToggles() {
    document.querySelectorAll('.password-toggle').forEach(btn => {
        btn.addEventListener('click', function() {
            const input = this.parentElement.querySelector('input');
            const icon = this.querySelector('i');
            
            if (input.type === 'password') {
                input.type = 'text';
                icon.classList.remove('fa-eye');
                icon.classList.add('fa-eye-slash');
            } else {
                input.type = 'password';
                icon.classList.remove('fa-eye-slash');
                icon.classList.add('fa-eye');
            }
        });
    });
}

// ========================================
// Password Strength Indicator
// ========================================
function setupPasswordStrength() {
    const passwordInput = document.getElementById('register-password');
    const strengthBar = document.querySelector('.strength-bar');
    const strengthText = document.querySelector('.strength-text');
    
    if (passwordInput && strengthBar && strengthText) {
        passwordInput.addEventListener('input', function() {
            const strength = checkPasswordStrength(this.value);
            
            strengthBar.className = 'strength-bar ' + strength;
            strengthText.className = 'strength-text ' + strength;
            
            const messages = {
                weak: 'Weak password',
                medium: 'Medium strength',
                strong: 'Strong password'
            };
            
            strengthText.textContent = this.value ? messages[strength] : 'Password strength';
        });
    }
}

// ========================================
// Code Input Handler
// ========================================
function setupCodeInputs() {
    const codeInputs = document.querySelectorAll('.code-input');
    
    codeInputs.forEach((input, index) => {
        input.addEventListener('input', function() {
            // Only allow numbers
            this.value = this.value.replace(/[^0-9]/g, '');
            
            // Move to next input
            if (this.value && index < codeInputs.length - 1) {
                codeInputs[index + 1].focus();
            }
        });
        
        input.addEventListener('keydown', function(e) {
            // Move to previous input on backspace
            if (e.key === 'Backspace' && !this.value && index > 0) {
                codeInputs[index - 1].focus();
            }
        });
        
        input.addEventListener('paste', function(e) {
            e.preventDefault();
            const paste = (e.clipboardData || window.clipboardData).getData('text');
            const digits = paste.replace(/[^0-9]/g, '').slice(0, 6);
            
            digits.split('').forEach((digit, i) => {
                if (codeInputs[i]) {
                    codeInputs[i].value = digit;
                }
            });
            
            // Focus last filled input or next empty one
            const lastIndex = Math.min(digits.length, codeInputs.length) - 1;
            if (lastIndex >= 0) {
                codeInputs[lastIndex].focus();
            }
        });
    });
}

function getCodeFromInputs() {
    const codeInputs = document.querySelectorAll('.code-input');
    return Array.from(codeInputs).map(input => input.value).join('');
}

function clearCodeInputs() {
    document.querySelectorAll('.code-input').forEach(input => {
        input.value = '';
    });
}

// ========================================
// Send Invitation Email
// ========================================
async function sendInvitation(email, personalMessage) {
    const currentUser = getCurrentUser();
    
    // Check if email already exists
    if (state.users.some(u => u.email.toLowerCase() === email.toLowerCase())) {
        throw new Error('This person is already a member of HomeHub');
    }
    
    await sendEmail(
        email,
        'Friend',
        `${currentUser.name} invited you to join HomeHub! 🏠`,
        EmailTemplates.invitation(currentUser.name, 'HomeHub Household', personalMessage).message
    );
    
    return true;
}

// ========================================
// Event Listeners Setup
// ========================================
function setupEventListeners() {
    // Auth tab switching
    document.querySelectorAll('.auth-tab').forEach(tab => {
        tab.addEventListener('click', () => switchAuthTab(tab.dataset.tab));
    });
    
    // Login form
    const loginForm = document.getElementById('login-form');
    if (loginForm) {
        loginForm.addEventListener('submit', async (e) => {
            e.preventDefault();
            
            const email = document.getElementById('login-email').value.trim();
            const password = document.getElementById('login-password').value;
            
            showLoading();
            
            try {
                const user = await loginUser(email, password);
                
                document.getElementById('login-screen').classList.add('hidden');
                document.getElementById('app').classList.remove('hidden');
                
                if (user.role === 'admin') {
                    document.body.classList.add('is-admin');
                }
                
                initializeApp();
                showToast('Welcome back!', `Logged in as ${user.name}`, 'success');
                
                // Clear form
                loginForm.reset();
            } catch (error) {
                showToast('Login Failed', error.message, 'error');
            } finally {
                hideLoading();
            }
        });
    }
    
    // Register form
    const registerForm = document.getElementById('register-form');
    if (registerForm) {
        registerForm.addEventListener('submit', async (e) => {
            e.preventDefault();
            
            const name = document.getElementById('register-name').value.trim();
            const email = document.getElementById('register-email').value.trim();
            const password = document.getElementById('register-password').value;
            const confirmPassword = document.getElementById('register-confirm-password').value;
            const color = document.querySelector('input[name="avatar-color"]:checked').value;
            const emailNotifications = document.getElementById('email-notifications').checked;
            const acceptTerms = document.getElementById('accept-terms').checked;
            
            // Validation
            if (!validateEmail(email)) {
                showToast('Invalid Email', 'Please enter a valid email address', 'error');
                return;
            }
            
            if (password.length < 6) {
                showToast('Weak Password', 'Password must be at least 6 characters', 'error');
                return;
            }
            
            if (password !== confirmPassword) {
                showToast('Password Mismatch', 'Passwords do not match', 'error');
                return;
            }
            
            if (!acceptTerms) {
                showToast('Terms Required', 'Please accept the terms of service', 'error');
                return;
            }
            
            showLoading();
            
            try {
                const user = await registerUser(name, email, password, color, emailNotifications);
                
                showToast('Account Created! 🎉', 'Welcome to HomeHub!', 'success');
                
                // Auto login
                state.currentUser = user.id;
                saveState();
                
                document.getElementById('login-screen').classList.add('hidden');
                document.getElementById('app').classList.remove('hidden');
                
                if (user.role === 'admin') {
                    document.body.classList.add('is-admin');
                }
                
                initializeApp();
                
                // Clear form
                registerForm.reset();
            } catch (error) {
                showToast('Registration Failed', error.message, 'error');
            } finally {
                hideLoading();
            }
        });
    }
    
    // Demo login
    const demoLoginBtn = document.getElementById('demo-login');
    if (demoLoginBtn) {
        demoLoginBtn.addEventListener('click', async () => {
            showLoading();
            
            try {
                // Create demo user if doesn't exist
                let demoUser = state.users.find(u => u.email === 'demo@homehub.com');
                
                if (!demoUser) {
                    demoUser = await registerUser(
                        'Demo User',
                        'demo@homehub.com',
                        'demo123',
                        '#6366f1',
                        false
                    );
                    
                    // Add some sample data for demo
                    createSampleData();
                }
                
                // Login as demo user
                state.currentUser = demoUser.id;
                saveState();
                
                document.getElementById('login-screen').classList.add('hidden');
                document.getElementById('app').classList.remove('hidden');
                
                if (demoUser.role === 'admin') {
                    document.body.classList.add('is-admin');
                }
                
                initializeApp();
                showToast('Demo Mode', 'Exploring HomeHub as Demo User', 'info');
            } catch (error) {
                showToast('Error', error.message, 'error');
            } finally {
                hideLoading();
            }
        });
    }
    
    // Forgot password link
    const forgotPasswordLink = document.getElementById('forgot-password-link');
    if (forgotPasswordLink) {
        forgotPasswordLink.addEventListener('click', (e) => {
            e.preventDefault();
            switchAuthTab('forgot');
        });
    }
    
    // Back to login buttons
    document.getElementById('back-to-login')?.addEventListener('click', () => switchAuthTab('login'));
    document.getElementById('back-to-login-2')?.addEventListener('click', () => switchAuthTab('login'));
    
    // Forgot password form
    const forgotPasswordForm = document.getElementById('forgot-password-form');
    if (forgotPasswordForm) {
        forgotPasswordForm.addEventListener('submit', async (e) => {
            e.preventDefault();
            
            const email = document.getElementById('forgot-email').value.trim();
            
            if (!validateEmail(email)) {
                showToast('Invalid Email', 'Please enter a valid email address', 'error');
                return;
            }
            
            showLoading();
            
            try {
                await requestPasswordReset(email);
                
                showToast('Code Sent! 📧', 'Check your email for the reset code', 'success');
                
                // Store email for reset form
                sessionStorage.setItem('resetEmail', email);
                
                // Switch to reset form
                switchAuthTab('reset');
                clearCodeInputs();
            } catch (error) {
                showToast('Error', error.message, 'error');
            } finally {
                hideLoading();
            }
        });
    }
    
    // Reset password form
    const resetPasswordForm = document.getElementById('reset-password-form');
    if (resetPasswordForm) {
        resetPasswordForm.addEventListener('submit', async (e) => {
            e.preventDefault();
            
            const email = sessionStorage.getItem('resetEmail');
            const code = getCodeFromInputs();
            const newPassword = document.getElementById('new-password').value;
            const confirmPassword = document.getElementById('confirm-new-password').value;
            
            if (!email) {
                showToast('Error', 'Please request a new reset code', 'error');
                switchAuthTab('forgot');
                return;
            }
            
            if (code.length !== 6) {
                showToast('Invalid Code', 'Please enter the 6-digit code', 'error');
                return;
            }
            
            if (newPassword.length < 6) {
                showToast('Weak Password', 'Password must be at least 6 characters', 'error');
                return;
            }
            
            if (newPassword !== confirmPassword) {
                showToast('Password Mismatch', 'Passwords do not match', 'error');
                return;
            }
            
            showLoading();
            
            try {
                await resetPassword(email, code, newPassword);
                
                showToast('Password Reset! ✓', 'You can now login with your new password', 'success');
                
                sessionStorage.removeItem('resetEmail');
                switchAuthTab('login');
                
                // Pre-fill email
                document.getElementById('login-email').value = email;
            } catch (error) {
                showToast('Error', error.message, 'error');
            } finally {
                hideLoading();
            }
        });
    }
    
    // Resend code
    document.getElementById('resend-code')?.addEventListener('click', async () => {
        const email = sessionStorage.getItem('resetEmail');
        
        if (!email) {
            showToast('Error', 'Please request a new reset code', 'error');
            switchAuthTab('forgot');
            return;
        }
        
        showLoading();
        
        try {
            await requestPasswordReset(email);
            showToast('Code Resent! 📧', 'Check your email for the new code', 'success');
            clearCodeInputs();
        } catch (error) {
            showToast('Error', error.message, 'error');
        } finally {
            hideLoading();
        }
    });
    
    // Navigation
    document.querySelectorAll('.nav-item').forEach(item => {
        item.addEventListener('click', (e) => {
            e.preventDefault();
            navigateToPage(item.dataset.page);
        });
    });
    
    // Mobile menu
    const mobileMenuBtn = document.getElementById('mobile-menu-btn');
    if (mobileMenuBtn) {
        mobileMenuBtn.addEventListener('click', () => {
            document.querySelector('.sidebar').classList.toggle('open');
        });
    }
    
    // Logout
    const logoutBtn = document.getElementById('logout-btn');
    if (logoutBtn) {
        logoutBtn.addEventListener('click', logout);
    }
    
    // Theme toggle
    const themeToggle = document.getElementById('theme-toggle');
    if (themeToggle) {
        themeToggle.addEventListener('click', toggleTheme);
    }
    
    // Add task
    const addTaskBtn = document.getElementById('add-task-btn');
    if (addTaskBtn) {
        addTaskBtn.addEventListener('click', () => {
            document.getElementById('task-modal-title').textContent = 'New Task';
            document.getElementById('task-form').reset();
            document.getElementById('task-id').value = '';
            populateAssigneeSelect();
            openModal('task-modal');
        });
    }
    
    // Task form
    const taskForm = document.getElementById('task-form');
    if (taskForm) {
        taskForm.addEventListener('submit', (e) => {
            e.preventDefault();
            
            const taskId = document.getElementById('task-id').value;
            const sendEmail = document.getElementById('task-notify-email')?.checked ?? true;
            
            const taskData = {
                title: document.getElementById('task-title').value,
                description: document.getElementById('task-description').value,
                assignee: document.getElementById('task-assignee').value,
                points: parseInt(document.getElementById('task-points').value),
                priority: document.getElementById('task-priority').value,
                dueDate: document.getElementById('task-due-date').value
            };
            
            if (taskId) {
                updateTask(taskId, taskData);
                showToast('Task Updated', taskData.title, 'success');
            } else {
                createTask(taskData, sendEmail);
            }
            
            closeModal('task-modal');
            taskForm.reset();
        });
    }
    
    // Add expense
    const addExpenseBtn = document.getElementById('add-expense-btn');
    if (addExpenseBtn) {
        addExpenseBtn.addEventListener('click', () => {
            document.getElementById('expense-form').reset();
            populateExpenseForm();
            openModal('expense-modal');
        });
    }
    
    // Split type change
    document.querySelectorAll('input[name="split-type"]').forEach(input => {
        input.addEventListener('change', updateSplitMembers);
    });
    
    // Expense form
    const expenseForm = document.getElementById('expense-form');
    if (expenseForm) {
        expenseForm.addEventListener('submit', (e) => {
            e.preventDefault();
            
            const amount = parseFloat(document.getElementById('expense-amount').value);
            const splitTypeEl = document.querySelector('input[name="split-type"]:checked');
            const splitType = splitTypeEl ? splitTypeEl.value : 'equal';
            const sendEmail = document.getElementById('expense-notify-email')?.checked ?? true;
            
            const selectedMembers = Array.from(document.querySelectorAll('#split-members input[type="checkbox"]:checked'))
                .map(cb => cb.value);
            
            if (selectedMembers.length === 0) {
                showToast('Error', 'Please select at least one member to split with', 'error');
                return;
            }
            
            let splits = [];
            
            if (splitType === 'equal') {
                const splitAmount = amount / selectedMembers.length;
                splits = selectedMembers.map(userId => ({
                    userId,
                    amount: Math.round(splitAmount * 100) / 100
                }));
            } else if (splitType === 'custom') {
                splits = selectedMembers.map(userId => ({
                    userId,
                    amount: parseFloat(document.getElementById(`split-amount-${userId}`).value) || 0
                }));
            } else if (splitType === 'percentage') {
                splits = selectedMembers.map(userId => {
                    const percentage = parseFloat(document.getElementById(`split-amount-${userId}`).value) || 0;
                    return {
                        userId,
                        amount: Math.round((amount * percentage / 100) * 100) / 100
                    };
                });
            }
            
            const expenseData = {
                description: document.getElementById('expense-description').value,
                amount,
                category: document.getElementById('expense-category').value,
                paidBy: document.getElementById('expense-paid-by').value,
                splitType,
                splits
            };
            
            addExpense(expenseData, sendEmail);
            closeModal('expense-modal');
            expenseForm.reset();
        });
    }
    
    // Expense filter
    const expenseFilter = document.getElementById('expense-filter');
    if (expenseFilter) {
        expenseFilter.addEventListener('change', renderExpenseHistory);
    }
    
    // Settle all debts
    const settleAllBtn = document.getElementById('settle-all-btn');
    if (settleAllBtn) {
        settleAllBtn.addEventListener('click', () => {
            if (confirm('Are you sure you want to settle all debts? This action cannot be undone.')) {
                settleAllDebts();
            }
        });
    }
    
    // Invite member
    const inviteMemberBtn = document.getElementById('invite-member-btn');
    if (inviteMemberBtn) {
        inviteMemberBtn.addEventListener('click', () => {
            document.getElementById('invite-form')?.reset();
            openModal('invite-modal');
        });
    }
    
    // Invite form
    const inviteForm = document.getElementById('invite-form');
    if (inviteForm) {
        inviteForm.addEventListener('submit', async (e) => {
            e.preventDefault();
            
            const email = document.getElementById('invite-email').value.trim();
            const message = document.getElementById('invite-message').value.trim();
            
            if (!validateEmail(email)) {
                showToast('Invalid Email', 'Please enter a valid email address', 'error');
                return;
            }
            
            showLoading();
            
            try {
                await sendInvitation(email, message);
                showToast('Invitation Sent! 📧', `Invitation sent to ${email}`, 'success');
                closeModal('invite-modal');
                inviteForm.reset();
            } catch (error) {
                showToast('Error', error.message, 'error');
            } finally {
                hideLoading();
            }
        });
    }
    
    // Notifications
    const notificationsBtn = document.getElementById('notifications-btn');
    if (notificationsBtn) {
        notificationsBtn.addEventListener('click', () => {
            const panel = document.getElementById('notification-panel');
            if (panel) {
                panel.classList.toggle('hidden');
            }
        });
    }
    
    const clearNotificationsBtn = document.getElementById('clear-notifications');
    if (clearNotificationsBtn) {
        clearNotificationsBtn.addEventListener('click', () => {
            state.notifications = [];
            saveState();
            updateNotificationBadge();
            renderNotifications();
        });
    }
    
    // Close notification panel when clicking outside
    document.addEventListener('click', (e) => {
        const panel = document.getElementById('notification-panel');
        const btn = document.getElementById('notifications-btn');
        if (panel && btn && !panel.contains(e.target) && !btn.contains(e.target)) {
            panel.classList.add('hidden');
        }
    });
    
    // Settings
    const settingsBtn = document.getElementById('settings-btn');
    if (settingsBtn) {
        settingsBtn.addEventListener('click', () => {
            updateSettingsModal();
            openModal('settings-modal');
        });
    }
    
    // Settings toggles
    const darkModeToggle = document.getElementById('dark-mode-toggle');
    if (darkModeToggle) {
        darkModeToggle.addEventListener('change', toggleTheme);
    }
    
    const soundToggle = document.getElementById('sound-toggle');
    if (soundToggle) {
        soundToggle.addEventListener('change', (e) => {
            state.settings.soundEnabled = e.target.checked;
            saveState();
        });
    }
    
    const confettiToggle = document.getElementById('confetti-toggle');
    if (confettiToggle) {
        confettiToggle.addEventListener('change', (e) => {
            state.settings.confettiEnabled = e.target.checked;
            saveState();
        });
    }
    
    // Email notification toggles
    const emailNotifToggle = document.getElementById('email-notif-toggle');
    if (emailNotifToggle) {
        emailNotifToggle.addEventListener('change', (e) => {
            const user = getCurrentUser();
            if (user) {
                user.emailNotifications = e.target.checked;
                saveState();
            }
        });
    }
    
    // Notification preference toggles
    ['task-assign-notif', 'expense-notif', 'settle-notif', 'weekly-summary-notif'].forEach(id => {
        const toggle = document.getElementById(id);
        if (toggle) {
            toggle.addEventListener('change', (e) => {
                const user = getCurrentUser();
                if (user) {
                    if (!user.notificationPreferences) {
                        user.notificationPreferences = {};
                    }
                    
                    const prefMap = {
                        'task-assign-notif': 'taskAssignments',
                        'expense-notif': 'expenseUpdates',
                        'settle-notif': 'debtSettlements',
                        'weekly-summary-notif': 'weeklySummary'
                    };
                    
                    user.notificationPreferences[prefMap[id]] = e.target.checked;
                    saveState();
                }
            });
        }
    });
    
    // Change password
    const changePasswordBtn = document.getElementById('change-password-btn');
    if (changePasswordBtn) {
        changePasswordBtn.addEventListener('click', () => {
            document.getElementById('change-password-form')?.reset();
            openModal('change-password-modal');
        });
    }
    
    const changePasswordForm = document.getElementById('change-password-form');
    if (changePasswordForm) {
        changePasswordForm.addEventListener('submit', async (e) => {
            e.preventDefault();
            
            const currentPassword = document.getElementById('current-password').value;
            const newPassword = document.getElementById('change-new-password').value;
            const confirmPassword = document.getElementById('change-confirm-password').value;
            
            if (newPassword.length < 6) {
                showToast('Weak Password', 'Password must be at least 6 characters', 'error');
                return;
            }
            
            if (newPassword !== confirmPassword) {
                showToast('Password Mismatch', 'Passwords do not match', 'error');
                return;
            }
            
            showLoading();
            
            try {
                await changePassword(currentPassword, newPassword);
                showToast('Password Changed! ✓', 'Your password has been updated', 'success');
                closeModal('change-password-modal');
                changePasswordForm.reset();
            } catch (error) {
                showToast('Error', error.message, 'error');
            } finally {
                hideLoading();
            }
        });
    }
    
    // Reset all data
    const resetAllDataBtn = document.getElementById('reset-all-data');
    if (resetAllDataBtn) {
        resetAllDataBtn.addEventListener('click', () => {
            if (confirm('Are you sure you want to reset ALL data? This cannot be undone!')) {
                if (confirm('This will delete all users, tasks, expenses, and achievements. Are you absolutely sure?')) {
                    localStorage.removeItem(APP_STORAGE_KEY);
                    location.reload();
                }
            }
        });
    }
    
    // Search
    const globalSearch = document.getElementById('global-search');
    if (globalSearch) {
        globalSearch.addEventListener('focus', () => {
            openModal('search-modal');
            setTimeout(() => {
                document.getElementById('search-input')?.focus();
            }, 100);
        });
    }
    
    const searchInput = document.getElementById('search-input');
    if (searchInput) {
        searchInput.addEventListener('input', (e) => {
            const query = e.target.value.trim();
            if (query.length >= 2) {
                performSearch(query);
            } else {
                const results = document.getElementById('search-results');
                if (results) results.innerHTML = '';
            }
        });
    }
    
    // Modal close buttons
    document.querySelectorAll('.modal-close, .modal-cancel').forEach(btn => {
        btn.addEventListener('click', () => {
            closeAllModals();
        });
    });
    
    // Close modal on backdrop click
    document.querySelectorAll('.modal').forEach(modal => {
        modal.addEventListener('click', (e) => {
            if (e.target === modal) {
                closeAllModals();
            }
        });
    });
    
    // Keyboard shortcuts
    document.addEventListener('keydown', (e) => {
        // Ctrl + N - New task
        if (e.ctrlKey && e.key === 'n') {
            e.preventDefault();
            if (state.currentUser) {
                const addTaskBtn = document.getElementById('add-task-btn');
                if (addTaskBtn) addTaskBtn.click();
            }
        }
        
        // Ctrl + K - Quick search
        if (e.ctrlKey && e.key === 'k') {
            e.preventDefault();
            if (state.currentUser) {
                openModal('search-modal');
                setTimeout(() => {
                    document.getElementById('search-input')?.focus();
                }, 100);
            }
        }
        
        // Escape - Close modal
        if (e.key === 'Escape') {
            closeAllModals();
        }
    });
    
    // Setup password toggles
    setupPasswordToggles();
    
    // Setup password strength indicator
    setupPasswordStrength();
    
    // Setup code inputs
    setupCodeInputs();
}

// ========================================
// Update Settings Modal
// ========================================
function updateSettingsModal() {
    const user = getCurrentUser();
    if (!user) return;
    
    // Update email display
    const settingsEmail = document.getElementById('settings-email');
    if (settingsEmail) {
        settingsEmail.textContent = user.email;
    }
    
    // Update notification toggles
    const emailNotifToggle = document.getElementById('email-notif-toggle');
    if (emailNotifToggle) {
        emailNotifToggle.checked = user.emailNotifications !== false;
    }
    
    const prefs = user.notificationPreferences || {};
    
    const taskAssignNotif = document.getElementById('task-assign-notif');
    if (taskAssignNotif) {
        taskAssignNotif.checked = prefs.taskAssignments !== false;
    }
    
    const expenseNotif = document.getElementById('expense-notif');
    if (expenseNotif) {
        expenseNotif.checked = prefs.expenseUpdates !== false;
    }
    
    const settleNotif = document.getElementById('settle-notif');
    if (settleNotif) {
        settleNotif.checked = prefs.debtSettlements !== false;
    }
    
    const weeklySummaryNotif = document.getElementById('weekly-summary-notif');
    if (weeklySummaryNotif) {
        weeklySummaryNotif.checked = prefs.weeklySummary === true;
    }
    
    // Update appearance toggles
    const soundToggle = document.getElementById('sound-toggle');
    if (soundToggle) {
        soundToggle.checked = state.settings.soundEnabled !== false;
    }
    
    const confettiToggle = document.getElementById('confetti-toggle');
    if (confettiToggle) {
        confettiToggle.checked = state.settings.confettiEnabled !== false;
    }
}

// ========================================
// Create Sample Data (for demo)
// ========================================
function createSampleData() {
    const demoUser = state.users.find(u => u.email === 'demo@homehub.com');
    if (!demoUser) return;
    
    // Add sample tasks
    const sampleTasks = [
        { title: 'Clean the kitchen', description: 'Wash dishes, wipe counters, and mop the floor', points: 15, priority: 'high', status: 'pending' },
        { title: 'Take out trash', description: 'Empty all trash cans and take bags to the curb', points: 5, priority: 'medium', status: 'in-progress' },
        { title: 'Do laundry', description: 'Wash, dry, and fold clothes', points: 20, priority: 'medium', status: 'done' },
        { title: 'Vacuum living room', description: 'Vacuum carpet and under furniture', points: 10, priority: 'low', status: 'pending' },
        { title: 'Water plants', description: 'Water all indoor plants', points: 5, priority: 'low', status: 'done' }
    ];
    
    sampleTasks.forEach(task => {
        state.tasks.push({
            id: generateId('task'),
            ...task,
            assignee: demoUser.id,
            createdBy: demoUser.id,
            createdAt: new Date(Date.now() - Math.random() * 7 * 24 * 60 * 60 * 1000).toISOString()
        });
    });
    
    // Update demo user stats
    const completedTasks = state.tasks.filter(t => t.assignee === demoUser.id && t.status === 'done');
    demoUser.tasksCompleted = completedTasks.length;
    demoUser.points = completedTasks.reduce((sum, t) => sum + t.points, 0);
    demoUser.totalPointsEarned = demoUser.points;
    
    // Add sample activity
    addActivity('Demo User completed "Do laundry" and earned 20 points!', 'task');
    addActivity('Demo User completed "Water plants" and earned 5 points!', 'task');
    
    saveState();
}

// ========================================
// Initialization
// ========================================
function initializeApp() {
    updateHeader();
    updateNotificationBadge();
    renderNotifications();
    applyTheme();
    
    // Apply settings
    const soundToggle = document.getElementById('sound-toggle');
    if (soundToggle) {
        soundToggle.checked = state.settings.soundEnabled;
    }
    
    const confettiToggle = document.getElementById('confetti-toggle');
    if (confettiToggle) {
        confettiToggle.checked = state.settings.confettiEnabled;
    }
    
    // Load initial page
    navigateToPage('dashboard');
}

// ========================================
// App Entry Point
// ========================================
document.addEventListener('DOMContentLoaded', () => {
    setupEventListeners();
    
    // Check if user is already logged in
    if (state.currentUser) {
        const user = state.users.find(u => u.id === state.currentUser);
        if (user) {
            document.getElementById('login-screen').classList.add('hidden');
            document.getElementById('app').classList.remove('hidden');
            
            if (user.role === 'admin') {
                document.body.classList.add('is-admin');
            }
            
            initializeApp();
        } else {
            // Invalid user, clear current user
            state.currentUser = null;
            saveState();
        }
    }
});

// ========================================
// Service Worker Registration (Optional - for PWA)
// ========================================
if ('serviceWorker' in navigator) {
    window.addEventListener('load', () => {
        // Uncomment below to enable PWA functionality
        // navigator.serviceWorker.register('/sw.js');
    });
}

// ========================================
// Export for testing (optional)
// ========================================
if (typeof module !== 'undefined' && module.exports) {
    module.exports = {
        state,
        hashPassword,
        verifyPassword,
        registerUser,
        loginUser,
        createTask,
        addExpense,
        calculateBalances,
        getSimplifiedDebts
    };
}