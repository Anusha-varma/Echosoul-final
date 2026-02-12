/**
 * Echosoul - Advanced UI JavaScript
 * Reconnecting hearts through technology
 */

// ============================================
// Global State
// ============================================
const state = {
    mode: 'text', // 'text' or 'video'
    isProcessing: false,
    sidebarOpen: true,
    emojiPickerOpen: false,
    currentTheme: 'ethereal',
    autoPlayAudio: true,
    displayName: 'Dad',
    chatHistory: { conversations: [] },
    avatarUrl: '/inputs/Avatar_image.jpg',
    isVideoMuted: false
};

// ============================================
// DOM Elements
// ============================================
const elements = {
    welcomeOverlay: document.getElementById('welcomeOverlay'),
    mainApp: document.getElementById('mainApp'),
    sidebar: document.getElementById('sidebar'),
    chatContainer: document.getElementById('chatContainer'),
    messagesWrapper: document.getElementById('messagesWrapper'),
    emptyState: document.getElementById('emptyState'),
    messageInput: document.getElementById('messageInput'),
    sendBtn: document.getElementById('sendBtn'),
    processingOverlay: document.getElementById('processingOverlay'),
    processingTitle: document.getElementById('processingTitle'),
    processingProgress: document.getElementById('processingProgress'),
    videoPanel: document.getElementById('videoPanel'),
    responseVideo: document.getElementById('responseVideo'),
    videoPlaceholder: document.getElementById('videoPlaceholder'),
    historyList: document.getElementById('historyList'),
    memoriesCarousel: document.getElementById('memoriesCarousel'),
    settingsModal: document.getElementById('settingsModal'),
    galleryModal: document.getElementById('galleryModal'),
    emojiPicker: document.getElementById('emojiPicker'),
    toastContainer: document.getElementById('toastContainer'),
    modeIndicator: document.getElementById('modeIndicator'),
    textModeBtn: document.getElementById('textModeBtn'),
    videoModeBtn: document.getElementById('videoModeBtn'),
    // Video call elements
    videoCallOverlay: document.getElementById('videoCallOverlay'),
    fullscreenVideo: document.getElementById('fullscreenVideo'),
    fullscreenAvatar: document.getElementById('fullscreenAvatar'),
    videoAvatarFallback: document.getElementById('videoAvatarFallback'),
    spokenMessage: document.getElementById('spokenMessage'),
    callerDisplayName: document.getElementById('callerDisplayName'),
    floatingHearts: document.getElementById('floatingHearts'),
    muteBtn: document.getElementById('muteBtn')
};

// ============================================
// Initialization
// ============================================
document.addEventListener('DOMContentLoaded', () => {
    initApp();
});

function initApp() {
    // Check if first visit
    const hasVisited = localStorage.getItem('echosoul_visited');
    if (hasVisited) {
        closeWelcome();
    }
    
    // Load saved settings
    loadSettings();
    
    // Load chat history
    loadChatHistory();
    
    // Load memories
    loadMemories();
    
    // Load avatar
    loadAvatar();
    
    // Initialize event listeners
    initEventListeners();
    
    // Apply saved theme
    setTheme(state.currentTheme, false);
}

function initEventListeners() {
    // Close emoji picker on outside click
    document.addEventListener('click', (e) => {
        if (state.emojiPickerOpen && !e.target.closest('.emoji-picker') && !e.target.closest('.emoji-btn')) {
            toggleEmojiPicker(false);
        }
    });
    
    // Keyboard shortcuts
    document.addEventListener('keydown', (e) => {
        // Escape to close modals
        if (e.key === 'Escape') {
            closeSettings();
            closeGallery();
            closeVideoPanel();
            closeVideoCall();
            toggleEmojiPicker(false);
        }
    });
}

// ============================================
// Welcome Screen
// ============================================
function closeWelcome() {
    elements.welcomeOverlay.classList.add('hidden');
    elements.mainApp.classList.remove('hidden');
    localStorage.setItem('echosoul_visited', 'true');
    
    // Focus input after welcome
    setTimeout(() => {
        elements.messageInput.focus();
    }, 500);
}

// ============================================
// Sidebar Functions
// ============================================
function toggleSidebar() {
    state.sidebarOpen = !state.sidebarOpen;
    elements.sidebar.classList.toggle('collapsed', !state.sidebarOpen);
    elements.sidebar.classList.toggle('open', state.sidebarOpen);
}

// ============================================
// Chat Functions
// ============================================
function startNewChat() {
    // Clear current messages display
    elements.messagesWrapper.innerHTML = '';
    elements.emptyState.classList.remove('hidden');
    elements.messageInput.value = '';
    elements.messageInput.focus();
    
    showToast('Ready for a new conversation', 'info');
}

function useStarter(text) {
    elements.messageInput.value = text;
    elements.messageInput.focus();
    elements.emptyState.classList.add('hidden');
    autoResize(elements.messageInput);
}

function handleKeyDown(e) {
    if (e.key === 'Enter' && !e.shiftKey) {
        e.preventDefault();
        sendMessage();
    }
}

function autoResize(textarea) {
    textarea.style.height = 'auto';
    textarea.style.height = Math.min(textarea.scrollHeight, 120) + 'px';
}

async function sendMessage() {
    const message = elements.messageInput.value.trim();
    if (!message || state.isProcessing) return;
    
    state.isProcessing = true;
    elements.sendBtn.disabled = true;
    
    // Hide empty state
    elements.emptyState.classList.add('hidden');
    
    // Add user message to UI
    addMessageToUI('user', message);
    
    // Clear input
    elements.messageInput.value = '';
    elements.messageInput.style.height = 'auto';
    
    // Show typing indicator
    showTypingIndicator();
    
    // Determine endpoint based on mode
    const endpoint = state.mode === 'video' ? '/api/chat' : '/api/chat/text-only';
    const generateVideo = state.mode === 'video';
    
    if (generateVideo) {
        showProcessingOverlay();
    }
    
    try {
        const response = await fetch(endpoint, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({
                message: message,
                generate_video: generateVideo
            })
        });
        
        const data = await response.json();
        
        // Hide typing indicator
        hideTypingIndicator();
        
        if (data.success) {
            // Add AI response to UI
            addMessageToUI('ai', data.reply, data.video_url, data.audio_url, data.timestamp);
            
            // Open fullscreen video call for immersive experience
            if (data.video_url || data.audio_url) {
                openVideoCall(data.video_url, data.audio_url, data.reply);
            }
            
            // Auto-play audio if enabled and no video call
            if (data.audio_url && state.autoPlayAudio && !data.video_url) {
                playAudio(data.audio_url);
            }
            
            // Refresh history
            loadChatHistory();
            
        } else {
            showToast(data.error || 'Something went wrong', 'error');
        }
        
    } catch (error) {
        hideTypingIndicator();
        console.error('Error sending message:', error);
        showToast('Failed to send message. Please try again.', 'error');
    }
    
    hideProcessingOverlay();
    state.isProcessing = false;
    elements.sendBtn.disabled = false;
    elements.messageInput.focus();
}

function addMessageToUI(type, content, videoUrl = null, audioUrl = null, timestamp = null) {
    const time = timestamp || new Date().toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' });
    
    const messageDiv = document.createElement('div');
    messageDiv.className = `message ${type}`;
    
    const avatarHtml = type === 'user' 
        ? `<div class="message-avatar user-avatar"><i class="fas fa-user"></i></div>`
        : `<div class="message-avatar"><img src="/inputs/Avatar_image.jpg" alt="Avatar"></div>`;
    
    let actionsHtml = '';
    if (type === 'ai') {
        actionsHtml = `
            <div class="message-actions">
                ${audioUrl ? `<button class="msg-action-btn" onclick="playAudio('${audioUrl}')"><i class="fas fa-volume-up"></i> Play Audio</button>` : ''}
                ${videoUrl ? `<button class="msg-action-btn" onclick="openVideoPanel('${videoUrl}')"><i class="fas fa-video"></i> View Video</button>` : ''}
            </div>
        `;
    }
    
    let videoHtml = '';
    if (videoUrl && type === 'ai') {
        videoHtml = `
            <div class="message-video">
                <video controls>
                    <source src="${videoUrl}" type="video/mp4">
                </video>
            </div>
        `;
    }
    
    messageDiv.innerHTML = `
        ${avatarHtml}
        <div class="message-content">
            <div class="message-bubble">
                <p class="message-text">${escapeHtml(content)}</p>
            </div>
            <div class="message-time">
                <i class="fas fa-clock"></i>
                ${time}
            </div>
            ${actionsHtml}
            ${videoHtml}
        </div>
    `;
    
    elements.messagesWrapper.appendChild(messageDiv);
    scrollToBottom();
}

function showTypingIndicator() {
    const typingDiv = document.createElement('div');
    typingDiv.className = 'typing-indicator';
    typingDiv.id = 'typingIndicator';
    typingDiv.innerHTML = `
        <div class="typing-avatar"></div>
        <div class="typing-dots">
            <span class="typing-dot"></span>
            <span class="typing-dot"></span>
            <span class="typing-dot"></span>
        </div>
    `;
    elements.messagesWrapper.appendChild(typingDiv);
    scrollToBottom();
}

function hideTypingIndicator() {
    const typingIndicator = document.getElementById('typingIndicator');
    if (typingIndicator) {
        typingIndicator.remove();
    }
}

function scrollToBottom() {
    elements.chatContainer.scrollTop = elements.chatContainer.scrollHeight;
}

// ============================================
// Mode Selection
// ============================================
function setMode(mode) {
    state.mode = mode;
    
    elements.textModeBtn.classList.toggle('active', mode === 'text');
    elements.videoModeBtn.classList.toggle('active', mode === 'video');
    
    const modeText = mode === 'text' 
        ? '<i class="fas fa-bolt"></i> Text mode (instant response)'
        : '<i class="fas fa-video"></i> Video mode (with voice & video)';
    
    elements.modeIndicator.innerHTML = modeText;
}

function toggleVideoMode() {
    setMode(state.mode === 'video' ? 'text' : 'video');
}

// ============================================
// Video Panel
// ============================================
function openVideoPanel(videoUrl) {
    if (videoUrl) {
        elements.responseVideo.src = videoUrl;
        elements.responseVideo.style.display = 'block';
        elements.videoPlaceholder.style.display = 'none';
        
        if (state.autoPlayAudio) {
            elements.responseVideo.play();
        }
    }
    elements.videoPanel.classList.add('open');
}

function closeVideoPanel() {
    elements.videoPanel.classList.remove('open');
    elements.responseVideo.pause();
}

// ============================================
// Audio Playback
// ============================================
function playAudio(audioUrl) {
    const audio = new Audio(audioUrl);
    audio.play();
    showToast('Playing audio response', 'info');
}

// ============================================
// Processing Overlay
// ============================================
function showProcessingOverlay() {
    elements.processingOverlay.classList.add('active');
    startProgressPolling();
}

function hideProcessingOverlay() {
    elements.processingOverlay.classList.remove('active');
    stopProgressPolling();
}

let progressInterval = null;

function startProgressPolling() {
    progressInterval = setInterval(async () => {
        try {
            const response = await fetch('/api/status');
            const status = await response.json();
            
            elements.processingTitle.textContent = status.current_step || 'Processing...';
            elements.processingProgress.style.width = `${status.progress || 0}%`;
            
            if (!status.is_processing) {
                stopProgressPolling();
            }
        } catch (e) {
            // Ignore errors during polling
        }
    }, 500);
}

function stopProgressPolling() {
    if (progressInterval) {
        clearInterval(progressInterval);
        progressInterval = null;
    }
}

// ============================================
// Chat History
// ============================================
async function loadChatHistory() {
    try {
        const response = await fetch('/api/history');
        const data = await response.json();
        state.chatHistory = data;
        renderHistoryList();
    } catch (error) {
        console.error('Failed to load chat history:', error);
    }
}

function renderHistoryList() {
    elements.historyList.innerHTML = '';
    
    if (!state.chatHistory.conversations || state.chatHistory.conversations.length === 0) {
        elements.historyList.innerHTML = `
            <div class="history-empty">
                <p style="color: var(--text-muted); font-size: 13px; text-align: center; padding: 20px;">
                    No conversations yet.<br>Start a new one!
                </p>
            </div>
        `;
        return;
    }
    
    state.chatHistory.conversations.forEach((conv, index) => {
        const preview = conv.messages && conv.messages.length > 0 
            ? conv.messages[0].content.substring(0, 50) + '...'
            : 'Empty conversation';
        
        const historyItem = document.createElement('div');
        historyItem.className = 'history-item';
        historyItem.onclick = () => loadConversation(index);
        historyItem.innerHTML = `
            <div class="history-date">${conv.date_display || conv.date}</div>
            <div class="history-preview">${escapeHtml(preview)}</div>
        `;
        elements.historyList.appendChild(historyItem);
    });
}

function loadConversation(index) {
    const conv = state.chatHistory.conversations[index];
    if (!conv || !conv.messages) return;
    
    // Clear current messages
    elements.messagesWrapper.innerHTML = '';
    elements.emptyState.classList.add('hidden');
    
    // Add date divider
    const dateDivider = document.createElement('div');
    dateDivider.className = 'date-divider';
    dateDivider.innerHTML = `<span>${conv.date_display || conv.date}</span>`;
    elements.messagesWrapper.appendChild(dateDivider);
    
    // Add all messages
    conv.messages.forEach(msg => {
        addMessageToUI(msg.type, msg.content, msg.video_path, msg.audio_path, msg.timestamp);
    });
    
    // Highlight selected history item
    document.querySelectorAll('.history-item').forEach((item, i) => {
        item.classList.toggle('active', i === index);
    });
    
    // Close sidebar on mobile
    if (window.innerWidth <= 1024) {
        toggleSidebar();
    }
}

async function clearAllHistory() {
    if (!confirm('Are you sure you want to clear all chat history? This cannot be undone.')) {
        return;
    }
    
    try {
        await fetch('/api/history/clear', { method: 'POST' });
        state.chatHistory = { conversations: [] };
        renderHistoryList();
        elements.messagesWrapper.innerHTML = '';
        elements.emptyState.classList.remove('hidden');
        closeSettings();
        showToast('Chat history cleared', 'success');
    } catch (error) {
        showToast('Failed to clear history', 'error');
    }
}

// ============================================
// Memories
// ============================================
async function loadMemories() {
    try {
        const response = await fetch('/api/memories');
        const data = await response.json();
        renderMemories(data.memories || []);
    } catch (error) {
        console.error('Failed to load memories:', error);
    }
}

function renderMemories(memories) {
    elements.memoriesCarousel.innerHTML = '';
    
    if (memories.length === 0) {
        elements.memoriesCarousel.innerHTML = `
            <div class="memory-card">
                <div class="memory-icon"><i class="fas fa-heart"></i></div>
                <p>Memories will appear here...</p>
            </div>
        `;
        return;
    }
    
    memories.forEach(memory => {
        const card = document.createElement('div');
        card.className = 'memory-card';
        card.onclick = () => useStarter(memory);
        card.innerHTML = `
            <div class="memory-icon"><i class="fas fa-quote-left"></i></div>
            <p>"${escapeHtml(memory)}"</p>
        `;
        elements.memoriesCarousel.appendChild(card);
    });
}

// ============================================
// Settings
// ============================================
function openSettings() {
    elements.settingsModal.classList.add('open');
    
    // Populate current values
    document.getElementById('displayName').value = state.displayName;
    document.getElementById('autoPlayAudio').checked = state.autoPlayAudio;
    
    // Set active theme button
    document.querySelectorAll('.theme-btn').forEach(btn => {
        btn.classList.toggle('active', btn.dataset.theme === state.currentTheme);
    });
}

function closeSettings() {
    elements.settingsModal.classList.remove('open');
}

async function saveSettings() {
    state.displayName = document.getElementById('displayName').value || 'Dad';
    state.autoPlayAudio = document.getElementById('autoPlayAudio').checked;
    
    // Get Colab settings
    const useColab = document.getElementById('useColab').checked;
    const colabUrl = document.getElementById('colabUrl').value.trim();
    
    // Save Colab settings to server
    try {
        await fetch('/api/settings', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ use_colab: useColab, colab_url: colabUrl })
        });
    } catch (e) {
        console.error('Failed to save Colab settings:', e);
    }
    
    // Update display name in header
    document.querySelector('.profile-name').textContent = state.displayName;
    
    // Save to localStorage
    localStorage.setItem('echosoul_settings', JSON.stringify({
        displayName: state.displayName,
        autoPlayAudio: state.autoPlayAudio,
        theme: state.currentTheme
    }));
    
    closeSettings();
    showToast('Settings saved!', 'success');
}

async function loadSettings() {
    // Load local settings
    const saved = localStorage.getItem('echosoul_settings');
    if (saved) {
        const settings = JSON.parse(saved);
        state.displayName = settings.displayName || 'Dad';
        state.autoPlayAudio = settings.autoPlayAudio !== false;
        state.currentTheme = settings.theme || 'ethereal';
        
        // Apply display name
        document.querySelector('.profile-name').textContent = state.displayName;
    }
    
    // Load Colab settings from server
    try {
        const response = await fetch('/api/settings');
        const data = await response.json();
        
        const useColabEl = document.getElementById('useColab');
        const colabUrlEl = document.getElementById('colabUrl');
        
        if (useColabEl) useColabEl.checked = data.use_colab !== false;
        if (colabUrlEl) colabUrlEl.value = data.colab_url || '';
    } catch (e) {
        console.error('Failed to load Colab settings:', e);
    }
}

async function testColabConnection() {
    const colabUrl = document.getElementById('colabUrl').value.trim();
    const statusEl = document.getElementById('colabStatus');
    
    if (!colabUrl) {
        statusEl.className = 'colab-status error';
        statusEl.textContent = 'Please enter a Colab URL first';
        return;
    }
    
    statusEl.className = 'colab-status testing';
    statusEl.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Testing connection...';
    
    try {
        const response = await fetch('/api/colab/test', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ colab_url: colabUrl })
        });
        
        const data = await response.json();
        
        if (data.success) {
            statusEl.className = 'colab-status success';
            statusEl.innerHTML = '<i class="fas fa-check-circle"></i> ' + data.message;
        } else {
            statusEl.className = 'colab-status error';
            statusEl.innerHTML = '<i class="fas fa-exclamation-circle"></i> ' + data.error;
        }
    } catch (e) {
        statusEl.className = 'colab-status error';
        statusEl.innerHTML = '<i class="fas fa-exclamation-circle"></i> Connection failed';
    }
}

function setTheme(theme, showNotification = true) {
    state.currentTheme = theme;
    document.documentElement.setAttribute('data-theme', theme);
    
    // Update active button
    document.querySelectorAll('.theme-btn').forEach(btn => {
        btn.classList.toggle('active', btn.dataset.theme === theme);
    });
    
    // Save preference
    localStorage.setItem('echosoul_settings', JSON.stringify({
        displayName: state.displayName,
        autoPlayAudio: state.autoPlayAudio,
        theme: theme
    }));
    
    if (showNotification) {
        showToast(`Theme changed to ${theme.charAt(0).toUpperCase() + theme.slice(1)}`, 'success');
    }
}

// ============================================
// Gallery
// ============================================
function showMemoryGallery() {
    elements.galleryModal.classList.add('open');
    loadGalleryItems();
}

function closeGallery() {
    elements.galleryModal.classList.remove('open');
}

async function loadGalleryItems() {
    const galleryGrid = document.getElementById('galleryGrid');
    
    // Get all videos from chat history
    const videos = [];
    state.chatHistory.conversations.forEach(conv => {
        conv.messages.forEach(msg => {
            if (msg.video_path) {
                videos.push(msg.video_path);
            }
        });
    });
    
    if (videos.length === 0) {
        galleryGrid.innerHTML = `
            <div class="gallery-empty">
                <i class="fas fa-photo-film"></i>
                <p>Generated videos will appear here</p>
            </div>
        `;
        return;
    }
    
    galleryGrid.innerHTML = videos.map(videoUrl => `
        <div class="gallery-item" onclick="openVideoPanel('${videoUrl}'); closeGallery();">
            <video src="${videoUrl}" muted></video>
        </div>
    `).join('');
}

// ============================================
// Emoji Picker
// ============================================
function toggleEmojiPicker(forceState) {
    state.emojiPickerOpen = forceState !== undefined ? forceState : !state.emojiPickerOpen;
    elements.emojiPicker.classList.toggle('open', state.emojiPickerOpen);
}

function insertEmoji(emoji) {
    const input = elements.messageInput;
    const start = input.selectionStart;
    const end = input.selectionEnd;
    const text = input.value;
    
    input.value = text.substring(0, start) + emoji + text.substring(end);
    input.selectionStart = input.selectionEnd = start + emoji.length;
    input.focus();
    
    toggleEmojiPicker(false);
}

// ============================================
// Toast Notifications
// ============================================
function showToast(message, type = 'info') {
    const toast = document.createElement('div');
    toast.className = `toast ${type}`;
    
    const icon = {
        success: 'fa-check-circle',
        error: 'fa-exclamation-circle',
        info: 'fa-info-circle'
    }[type] || 'fa-info-circle';
    
    toast.innerHTML = `
        <i class="fas ${icon}"></i>
        <span>${message}</span>
    `;
    
    elements.toastContainer.appendChild(toast);
    
    // Remove after 4 seconds
    setTimeout(() => {
        toast.style.animation = 'toastSlideOut 0.3s ease forwards';
        setTimeout(() => toast.remove(), 300);
    }, 4000);
}

// Add CSS for toast slide out
const style = document.createElement('style');
style.textContent = `
    @keyframes toastSlideOut {
        to {
            opacity: 0;
            transform: translateX(100%);
        }
    }
`;
document.head.appendChild(style);

// ============================================
// Utility Functions
// ============================================
function escapeHtml(text) {
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
}

// ============================================
// Avatar Loading
// ============================================
async function loadAvatar() {
    try {
        const response = await fetch('/api/avatar');
        const data = await response.json();
        state.avatarUrl = data.avatar_url;
        
        // Update all avatar images
        const avatarImages = document.querySelectorAll('#profileAvatar, #fullscreenAvatar, #avatarPreview');
        avatarImages.forEach(img => {
            img.src = state.avatarUrl;
        });
    } catch (error) {
        console.error('Failed to load avatar:', error);
    }
}

// ============================================
// Fullscreen Video Call
// ============================================
function openVideoCall(videoUrl, audioUrl, message) {
    // Set caller name
    if (elements.callerDisplayName) {
        elements.callerDisplayName.textContent = state.displayName;
    }
    
    // Set the message being spoken
    if (elements.spokenMessage) {
        elements.spokenMessage.textContent = `"${message}"`;
    }
    
    // Check if we have a video
    if (videoUrl) {
        // Show video, hide avatar fallback
        elements.fullscreenVideo.src = videoUrl;
        elements.fullscreenVideo.style.display = 'block';
        if (elements.videoAvatarFallback) {
            elements.videoAvatarFallback.classList.remove('active');
        }
        
        // Play video
        elements.fullscreenVideo.play().catch(e => console.log('Video autoplay blocked'));
    } else if (audioUrl) {
        // No video, show avatar with audio
        elements.fullscreenVideo.style.display = 'none';
        if (elements.videoAvatarFallback) {
            elements.videoAvatarFallback.classList.add('active');
        }
        
        // Play audio
        const audio = new Audio(audioUrl);
        audio.id = 'videoCallAudio';
        audio.play();
        
        // Close when audio ends
        audio.onended = () => {
            setTimeout(closeVideoCall, 1000);
        };
    } else {
        // Text only - show avatar briefly
        elements.fullscreenVideo.style.display = 'none';
        if (elements.videoAvatarFallback) {
            elements.videoAvatarFallback.classList.add('active');
        }
    }
    
    // Show overlay
    elements.videoCallOverlay.classList.add('active');
    
    // Start floating hearts
    startFloatingHearts();
    
    // If video, close when it ends
    if (videoUrl) {
        elements.fullscreenVideo.onended = () => {
            setTimeout(closeVideoCall, 1000);
        };
    }
}

function closeVideoCall() {
    elements.videoCallOverlay.classList.remove('active');
    
    // Stop video
    if (elements.fullscreenVideo) {
        elements.fullscreenVideo.pause();
        elements.fullscreenVideo.src = '';
    }
    
    // Stop any audio
    const audio = document.getElementById('videoCallAudio');
    if (audio) {
        audio.pause();
        audio.remove();
    }
    
    // Stop hearts
    stopFloatingHearts();
}

function toggleVideoMute() {
    state.isVideoMuted = !state.isVideoMuted;
    
    if (elements.fullscreenVideo) {
        elements.fullscreenVideo.muted = state.isVideoMuted;
    }
    
    const audio = document.getElementById('videoCallAudio');
    if (audio) {
        audio.muted = state.isVideoMuted;
    }
    
    // Update button icon
    if (elements.muteBtn) {
        elements.muteBtn.innerHTML = state.isVideoMuted 
            ? '<i class="fas fa-volume-mute"></i>'
            : '<i class="fas fa-volume-up"></i>';
        elements.muteBtn.classList.toggle('muted', state.isVideoMuted);
    }
}

function toggleFullscreenMode() {
    const container = elements.videoCallOverlay;
    
    if (!document.fullscreenElement) {
        container.requestFullscreen().catch(err => {
            console.log('Fullscreen not available');
        });
    } else {
        document.exitFullscreen();
    }
}

// Floating hearts animation
let heartsInterval = null;

function startFloatingHearts() {
    if (!elements.floatingHearts) return;
    
    heartsInterval = setInterval(() => {
        createFloatingHeart();
    }, 800);
}

function stopFloatingHearts() {
    if (heartsInterval) {
        clearInterval(heartsInterval);
        heartsInterval = null;
    }
    
    if (elements.floatingHearts) {
        elements.floatingHearts.innerHTML = '';
    }
}

function createFloatingHeart() {
    if (!elements.floatingHearts) return;
    
    const heart = document.createElement('span');
    heart.className = 'floating-heart';
    heart.innerHTML = ['❤️', '💕', '💜', '💙', '✨'][Math.floor(Math.random() * 5)];
    heart.style.left = Math.random() * 100 + '%';
    heart.style.animationDuration = (3 + Math.random() * 2) + 's';
    
    elements.floatingHearts.appendChild(heart);
    
    // Remove after animation
    setTimeout(() => {
        heart.remove();
    }, 5000);
}

// ============================================
// Export functions for global access
// ============================================
window.closeWelcome = closeWelcome;
window.toggleSidebar = toggleSidebar;
window.startNewChat = startNewChat;
window.useStarter = useStarter;
window.handleKeyDown = handleKeyDown;
window.autoResize = autoResize;
window.sendMessage = sendMessage;
window.setMode = setMode;
window.toggleVideoMode = toggleVideoMode;
window.openVideoPanel = openVideoPanel;
window.closeVideoPanel = closeVideoPanel;
window.playAudio = playAudio;
window.openSettings = openSettings;
window.closeSettings = closeSettings;
window.saveSettings = saveSettings;
window.clearAllHistory = clearAllHistory;
window.setTheme = setTheme;
window.showMemoryGallery = showMemoryGallery;
window.closeGallery = closeGallery;
window.toggleEmojiPicker = toggleEmojiPicker;
window.insertEmoji = insertEmoji;
window.openVideoCall = openVideoCall;
window.closeVideoCall = closeVideoCall;
window.toggleVideoMute = toggleVideoMute;
window.toggleFullscreenMode = toggleFullscreenMode;
window.testColabConnection = testColabConnection;
