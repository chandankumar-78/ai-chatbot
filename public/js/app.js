// MindGlow Application Orchestrator

// Global App State (In-Memory Only for Security)
let currentPin = null;
let currentSession = null;
let vaultData = { history: [] };
let currentWeather = null;
let currentScore = null;

// DOM Elements
const lockScreen = document.getElementById('lock-screen');
const appScreen = document.getElementById('app-screen');
const lockTitle = document.getElementById('lock-title');
const lockSubtitle = document.getElementById('lock-subtitle');
const lockErrorMsg = document.getElementById('lock-error-msg');
const unlockBtn = document.getElementById('unlock-btn');
const vaultStatusBadge = document.getElementById('vault-status-badge');
const lockVaultBtn = document.getElementById('lock-vault-btn');

// Chat DOM Elements
const chatMessagesBox = document.getElementById('chat-messages-box');
const chatQuickRepliesBox = document.getElementById('chat-quick-replies-box');
const chatUserTextbox = document.getElementById('chat-user-textbox');
const chatInputForm = document.getElementById('chat-input-form');
const newAssessmentBtn = document.getElementById('new-assessment-btn');

// Dashboard DOM Elements
const gaugeCanvas = document.getElementById('gauge-canvas');
const gaugeScoreDisplay = document.getElementById('gauge-score-display');
const severityBadge = document.getElementById('severity-badge');
const severityExplanation = document.getElementById('severity-explanation');
const detectWeatherBtn = document.getElementById('detect-weather-btn');
const weatherInitial = document.getElementById('weather-initial');
const weatherLoading = document.getElementById('weather-loading');
const weatherLoaded = document.getElementById('weather-loaded');
const weatherDesc = document.getElementById('weather-desc');
const weatherHumidity = document.getElementById('weather-humidity');
const weatherWind = document.getElementById('weather-wind');
const weatherTempDisplay = document.getElementById('weather-temp-display');
const weatherEmojiIcon = document.getElementById('weather-emoji-icon');
const aiSuggestionsContainer = document.getElementById('ai-suggestions-container');
const historyLogList = document.getElementById('history-log-list');
const wipeVaultBtn = document.getElementById('wipe-vault-btn');

// Preferences Dropdowns
const prefComfortFood = document.getElementById('pref-comfort-food');
const prefIndoorHobby = document.getElementById('pref-indoor-hobby');
const prefOutdoorActivity = document.getElementById('pref-outdoor-activity');

// PIN digits tracking
const pinDigits = [
  document.getElementById('pin-1'),
  document.getElementById('pin-2'),
  document.getElementById('pin-3'),
  document.getElementById('pin-4')
];

// Initialize on window load
window.addEventListener('DOMContentLoaded', () => {
  setupPinInputAutoAdvance();
  configureLockScreenText();
  
  // Set initial locked state in header
  vaultStatusBadge.classList.remove('hidden');
  vaultStatusBadge.textContent = '🔒 Private Vault Locked';
  vaultStatusBadge.className = 'severity-label severity-severe'; // Red status badge for locked
  lockVaultBtn.classList.add('hidden'); // Hide the lock button when already locked

  // Bind lock page actions
  unlockBtn.addEventListener('click', handleVaultAccess);
  lockVaultBtn.addEventListener('click', handleVaultLock);
  
  // Bind main page actions
  detectWeatherBtn.addEventListener('click', handleWeatherDetection);
  newAssessmentBtn.addEventListener('click', startNewAssessment);
  wipeVaultBtn.addEventListener('click', handleVaultWipeClick);
  
  // Bind preferences listeners (synthesizes new suggestions instantly on change)
  prefComfortFood.addEventListener('change', updateSuggestionsDisplay);
  prefIndoorHobby.addEventListener('change', updateSuggestionsDisplay);
  prefOutdoorActivity.addEventListener('change', updateSuggestionsDisplay);

  // Bind Chat inputs
  chatInputForm.addEventListener('submit', handleUserTextSubmit);

  // Initialize Canvas Gauge context
  drawGaugeArc(null);
});

/* ==========================================================================
   VAULT LOCK / ACCESS ROUTINES
   ========================================================================== */

function configureLockScreenText() {
  if (isVaultConfigured()) {
    lockTitle.textContent = 'Unlock Private Vault';
    lockSubtitle.textContent = 'Enter your secure 4-digit PIN to decrypt your mental health logs, historical checks, and personalized dashboard.';
    unlockBtn.textContent = 'Access Secure Vault';
  } else {
    lockTitle.textContent = 'Set Up Private Vault';
    lockSubtitle.textContent = 'Select a secure 4-digit PIN. To ensure complete privacy, all mental health check-ins are encrypted locally in your browser. No server can ever read them.';
    unlockBtn.textContent = 'Set PIN & Initialize';
  }
}

function setupPinInputAutoAdvance() {
  pinDigits.forEach((input, index) => {
    // Focus advance
    input.addEventListener('input', (e) => {
      const val = e.target.value;
      if (val.length === 1 && index < 3) {
        pinDigits[index + 1].disabled = false;
        pinDigits[index + 1].focus();
      }
    });

    // Backspace regression
    input.addEventListener('keydown', (e) => {
      if (e.key === 'Backspace' && e.target.value === '' && index > 0) {
        pinDigits[index - 1].focus();
      }
    });
  });
}

function clearPinDigits() {
  pinDigits.forEach((input, idx) => {
    input.value = '';
    if (idx > 0) input.disabled = true;
  });
  pinDigits[0].focus();
}

async function handleVaultAccess() {
  const pin = pinDigits.map(i => i.value).join('');
  if (pin.length !== 4 || !/^\d+$/.test(pin)) {
    showLockError('Please enter a valid 4-digit numeric PIN.');
    return;
  }

  showLockError(''); // Clear error
  unlockBtn.disabled = true;
  unlockBtn.textContent = 'Opening Vault...';

  try {
    if (!isVaultConfigured()) {
      // Setup Phase
      await initializeVault(pin);
      currentPin = pin;
      unlockAppWorkspace();
    } else {
      // Login Phase
      const correct = await verifyPin(pin);
      if (correct) {
        currentPin = pin;
        unlockAppWorkspace();
      } else {
        showLockError('Invalid PIN. Access denied. Vault remains locked.');
        clearPinDigits();
        unlockBtn.disabled = false;
        unlockBtn.textContent = 'Access Secure Vault';
      }
    }
  } catch (err) {
    showLockError('Cryptographic initialization error. Vault is locked.');
    console.error(err);
    unlockBtn.disabled = false;
    unlockBtn.textContent = 'Access Secure Vault';
  }
}

function showLockError(msg) {
  lockErrorMsg.textContent = msg;
}

async function unlockAppWorkspace() {
  // Transition views
  lockScreen.classList.remove('active');
  appScreen.classList.add('active');
  
  // Show header locks indicators
  vaultStatusBadge.classList.remove('hidden');
  vaultStatusBadge.textContent = '🔓 Private Vault Unlocked';
  vaultStatusBadge.className = 'severity-label severity-minimal'; // Green status badge for unlocked
  lockVaultBtn.classList.remove('hidden'); // Reveal lock button when active

  try {
    // Decrypt data from local store
    vaultData = await getVaultData(currentPin);
    if (!vaultData.history) {
      vaultData = { history: [] };
    }

    // Refresh history panel
    renderHistoryLogs();

    // Set up score displays from latest check
    if (vaultData.history.length > 0) {
      const latest = vaultData.history[vaultData.history.length - 1];
      currentScore = latest.score;
      updateWellnessDisplay(latest.score);
    } else {
      updateWellnessDisplay(null);
    }

    // Initialize chatbot flow
    startNewAssessment();

  } catch (error) {
    console.error(error);
    alert('Failed to decrypt local store. Vault holds corrupt data.');
    handleVaultLock();
  }
}

function handleVaultLock() {
  // Wiping credentials from memory securely
  currentPin = null;
  vaultData = { history: [] };
  currentSession = null;
  currentWeather = null;
  currentScore = null;
  
  // Reload page to wipe all state
  window.location.reload();
}

function handleVaultWipeClick() {
  // Custom non-blocking visual confirm directly in UI
  const confirmationArea = document.createElement('div');
  confirmationArea.style.padding = '0.75rem';
  confirmationArea.style.background = 'rgba(239, 68, 68, 0.1)';
  confirmationArea.style.border = '1px dashed #ef4444';
  confirmationArea.style.borderRadius = '8px';
  confirmationArea.style.marginTop = '0.5rem';
  confirmationArea.style.fontSize = '0.82rem';
  confirmationArea.style.display = 'flex';
  confirmationArea.style.flexDirection = 'column';
  confirmationArea.style.gap = '0.5rem';

  const warningLabel = document.createElement('span');
  warningLabel.textContent = '⚠️ Wiping deletes all encrypted records forever. Proceed?';
  warningLabel.style.fontWeight = 'bold';
  confirmationArea.appendChild(warningLabel);

  const btnRow = document.createElement('div');
  btnRow.style.display = 'flex';
  btnRow.style.gap = '0.5rem';

  const confirmWipeBtn = document.createElement('button');
  confirmWipeBtn.className = 'btn btn-danger';
  confirmWipeBtn.style.padding = '0.2rem 0.5rem';
  confirmWipeBtn.style.fontSize = '0.75rem';
  confirmWipeBtn.textContent = 'Yes, Delete Everything';
  confirmWipeBtn.addEventListener('click', () => {
    wipeVault();
    handleVaultLock();
  });

  const cancelWipeBtn = document.createElement('button');
  cancelWipeBtn.className = 'btn';
  cancelWipeBtn.style.padding = '0.2rem 0.5rem';
  cancelWipeBtn.style.fontSize = '0.75rem';
  cancelWipeBtn.textContent = 'Cancel';
  cancelWipeBtn.addEventListener('click', () => {
    confirmationArea.remove();
  });

  btnRow.appendChild(confirmWipeBtn);
  btnRow.appendChild(cancelWipeBtn);
  confirmationArea.appendChild(btnRow);

  // Append confirmation element inside history metric card
  const metricCard = wipeVaultBtn.parentElement.parentElement;
  // Prevent duplicate confirm prompts
  const existingConfirm = metricCard.querySelector('div[style*="border: 1px dashed"]');
  if (!existingConfirm) {
    metricCard.appendChild(confirmationArea);
  }
}

/* ==========================================================================
   XSS-SAFE CHAT MESSAGE RENDERER
   ========================================================================== */

function appendMessageSafely(sender, rawText) {
  const container = document.createElement('div');
  container.className = `message ${sender === 'bot' ? 'message-bot' : 'message-user'}`;

  // Avatar Icon
  const avatar = document.createElement('div');
  avatar.className = `chat-avatar ${sender === 'bot' ? 'bot-avatar' : 'user-avatar'}`;
  avatar.textContent = sender === 'bot' ? '✨' : '👤';
  container.appendChild(avatar);

  // Bubble
  const bubble = document.createElement('div');
  bubble.className = 'message-bubble';

  // Secure parsing: **bold**, <br> and <br />
  const tokens = rawText.split(/(\*\*.*?\*\*|<br\s*\/?>)/g);
  tokens.forEach(token => {
    if (token.startsWith('**') && token.endsWith('**')) {
      const strong = document.createElement('strong');
      strong.textContent = token.slice(2, -2);
      bubble.appendChild(strong);
    } else if (token.startsWith('<br')) {
      bubble.appendChild(document.createElement('br'));
    } else {
      // Strip simple brackets to completely avoid element tags injection
      const clean = token.replace(/<\/?[^>]+(>|$)/g, "");
      if (clean) {
        bubble.appendChild(document.createTextNode(clean));
      }
    }
  });

  container.appendChild(bubble);
  chatMessagesBox.appendChild(container);
  
  // Auto-scroll
  chatMessagesBox.scrollTop = chatMessagesBox.scrollHeight;
}

function showTypingIndicator() {
  const container = document.createElement('div');
  container.className = 'message message-bot typing-container-node';

  const avatar = document.createElement('div');
  avatar.className = 'chat-avatar bot-avatar';
  avatar.textContent = '✨';
  container.appendChild(avatar);

  const bubble = document.createElement('div');
  bubble.className = 'message-bubble';
  
  const typing = document.createElement('div');
  typing.className = 'typing-indicator';
  
  for (let i = 0; i < 3; i++) {
    const dot = document.createElement('div');
    dot.className = 'typing-dot';
    typing.appendChild(dot);
  }

  bubble.appendChild(typing);
  container.appendChild(bubble);
  chatMessagesBox.appendChild(container);
  chatMessagesBox.scrollTop = chatMessagesBox.scrollHeight;
}

function removeTypingIndicator() {
  const nodes = chatMessagesBox.querySelectorAll('.typing-container-node');
  nodes.forEach(n => n.remove());
}

function renderQuickReplies(replies) {
  chatQuickRepliesBox.replaceChildren(); // Safe clean of quick reply area

  replies.forEach(reply => {
    const btn = document.createElement('button');
    btn.className = 'quick-reply-btn';
    btn.textContent = reply.text;
    btn.addEventListener('click', () => {
      // Clear quick replies immediately on click
      chatQuickRepliesBox.replaceChildren();
      
      // Append user bubble
      appendMessageSafely('user', reply.text);
      
      // Process response
      showTypingIndicator();
      setTimeout(() => {
        removeTypingIndicator();
        currentSession.handleUserResponse(reply.text, reply.value);
      }, 1000);
    });
    chatQuickRepliesBox.appendChild(btn);
  });
}

function handleUserTextSubmit(e) {
  e.preventDefault();
  const text = chatUserTextbox.value.trim();
  if (!text) return;

  chatUserTextbox.value = '';
  chatQuickRepliesBox.replaceChildren();

  appendMessageSafely('user', text);
  
  showTypingIndicator();
  setTimeout(() => {
    removeTypingIndicator();
    if (currentSession) {
      currentSession.handleUserResponse(text, text);
    }
  }, 1000);
}

function startNewAssessment() {
  chatMessagesBox.replaceChildren();
  chatQuickRepliesBox.replaceChildren();
  
  // Set up chatbot instance
  currentSession = new ChatbotSession(
    "Valued User",
    (sender, msg) => appendMessageSafely(sender, msg),
    (replies) => renderQuickReplies(replies),
    (score, answers) => finalizeUserAssessment(score, answers)
  );

  currentSession.start();
}

/* ==========================================================================
   WEATHER SERVICE BINDERS
   ========================================================================== */

async function handleWeatherDetection() {
  weatherInitial.style.display = 'none';
  weatherLoading.style.display = 'flex';
  
  try {
    const coords = await getGeolocationCoordinates();
    const weather = await fetchLocalWeather(coords.latitude, coords.longitude);
    
    currentWeather = weather;
    
    // Load elements programmatically to avoid HTML injection
    weatherLoading.style.display = 'none';
    weatherLoaded.style.display = 'flex';
    
    weatherDesc.textContent = weather.condition;
    weatherHumidity.textContent = `${weather.humidity}%`;
    weatherWind.textContent = `${weather.windSpeed} km/h`;
    weatherTempDisplay.textContent = `${Math.round(weather.temperature)}°C`;
    
    // Assign emoji Programmatically
    let emoji = '☁️';
    if (weather.category === 'Sunny') emoji = '☀️';
    else if (weather.category === 'Rainy') emoji = '🌧️';
    else if (weather.category === 'Drizzling') emoji = '🌦️';
    else if (weather.category === 'Snowy') emoji = '❄️';
    else if (weather.category === 'Stormy') emoji = '⛈️';
    else if (weather.category === 'Foggy') emoji = '🌫️';
    weatherEmojiIcon.textContent = emoji;

    // Refresh suggestions based on new weather conditions
    updateSuggestionsDisplay();

  } catch (err) {
    console.error(err);
    weatherLoading.style.display = 'none';
    weatherInitial.style.display = 'block';
    
    // Create non-blocking warning text under geolocation button
    const errText = document.createElement('p');
    errText.style.color = '#ef4444';
    errText.style.fontSize = '0.8rem';
    errText.style.marginTop = '0.5rem';
    errText.textContent = `Error: ${err.message}`;
    
    const existingErr = weatherInitial.querySelector('p[style*="color: rgb(239"]');
    if (existingErr) existingErr.remove();
    weatherInitial.appendChild(errText);
  }
}

/* ==========================================================================
   AI wellness RECOMMENDATIONS DISPLAY
   ========================================================================== */

function updateSuggestionsDisplay() {
  if (currentScore === null) return;

  const preferences = {
    comfortFood: prefComfortFood.value,
    indoorHobby: prefIndoorHobby.value,
    outdoorActivity: prefOutdoorActivity.value
  };

  const advice = generateAISuggestions(currentScore, currentWeather, preferences);
  
  // Build dynamic suggestion area cleanly to guarantee no XSS vulnerability
  aiSuggestionsContainer.replaceChildren();

  const suggestionBox = document.createElement('div');
  suggestionBox.className = 'ai-suggestion-box';

  const empathyPara = document.createElement('p');
  empathyPara.className = 'ai-empathy';
  empathyPara.textContent = advice.empathyText;
  suggestionBox.appendChild(empathyPara);

  const envLink = document.createElement('p');
  envLink.className = 'ai-weather-link';
  const weatherLabel = currentWeather ? `connected to local weather (${currentWeather.condition})` : 'independent of weather';
  envLink.textContent = `🌍 Environment Connection: ${advice.environmentalAdvice} (${weatherLabel})`;
  suggestionBox.appendChild(envLink);

  const suggestionCard = document.createElement('div');
  suggestionCard.className = 'ai-suggestion-card';

  const badge = document.createElement('span');
  badge.className = 'card-badge';
  badge.textContent = '✨ Guided Action';
  suggestionCard.appendChild(badge);

  const actionText = document.createElement('p');
  actionText.textContent = advice.activitySuggestion;
  suggestionCard.appendChild(actionText);
  suggestionBox.appendChild(suggestionCard);

  const comfortNote = document.createElement('p');
  comfortNote.className = 'ai-comfort-note';
  comfortNote.textContent = '💜 Be gentle with yourself today. Small steps lead to meaningful progress.';
  suggestionBox.appendChild(comfortNote);

  if (advice.isSevere) {
    const alertBox = document.createElement('div');
    alertBox.className = 'severe-alert';
    
    const alertStrong = document.createElement('strong');
    alertStrong.textContent = 'A Gentle and Important Note: ';
    alertBox.appendChild(alertStrong);
    
    const alertText = document.createTextNode(
      'Your wellness score indicates you are navigating significant challenges. Please consider sharing these feelings with a qualified therapist, doctor, or supportive family member. You deserve dedicated, empathetic care. Support lines (such as dialing 988 in North America) are available 24/7.'
    );
    alertBox.appendChild(alertText);
    suggestionBox.appendChild(alertBox);
  }

  aiSuggestionsContainer.appendChild(suggestionBox);
}

/* ==========================================================================
   WELLNESS CANVAS ARC GAUGE
   ========================================================================== */

function drawGaugeArc(score) {
  const ctx = gaugeCanvas.getContext('2d');
  const w = gaugeCanvas.width;
  const h = gaugeCanvas.height;
  
  ctx.clearRect(0, 0, w, h);
  
  const cx = w / 2;
  const cy = h - 10;
  const r = 80;
  
  // Background Arc
  ctx.beginPath();
  ctx.arc(cx, cy, r, Math.PI, 2 * Math.PI, false);
  ctx.lineWidth = 14;
  ctx.strokeStyle = '#27272a'; // Charcoal
  ctx.lineCap = 'round';
  ctx.stroke();

  if (score === null) return;

  // Map score percentage to radians
  const percentage = Math.min(Math.max(score / 27, 0), 1);
  const endAngle = Math.PI + (percentage * Math.PI);
  
  // Choose stroke color programmatically based on severity ranges
  let color = '#10b981'; // Green
  if (score >= 20) color = '#ec4899'; // Extreme Pink
  else if (score >= 15) color = '#ef4444'; // Severe Red
  else if (score >= 10) color = '#f59e0b'; // Moderate Amber
  else if (score >= 5) color = '#3b82f6'; // Mild Blue

  // Active Arc
  ctx.beginPath();
  ctx.arc(cx, cy, r, Math.PI, endAngle, false);
  ctx.lineWidth = 14;
  ctx.strokeStyle = color;
  ctx.lineCap = 'round';
  ctx.stroke();

  // Glow highlight
  ctx.beginPath();
  ctx.arc(cx, cy, r, Math.PI, endAngle, false);
  ctx.lineWidth = 2;
  ctx.strokeStyle = '#ffffff';
  ctx.stroke();
}

function updateWellnessDisplay(score) {
  if (score === null) {
    gaugeScoreDisplay.replaceChildren();
    const dashes = document.createTextNode('--');
    const span = document.createElement('span');
    span.textContent = '/27';
    gaugeScoreDisplay.appendChild(dashes);
    gaugeScoreDisplay.appendChild(span);

    severityBadge.className = 'severity-label severity-minimal';
    severityBadge.textContent = 'No Assessment';
    severityExplanation.textContent = 'Begin a check-in with Aura on the right to discover your depression level and receive support.';
    drawGaugeArc(null);
    return;
  }

  // Draw circular arc
  drawGaugeArc(score);

  // Update Score Text
  gaugeScoreDisplay.replaceChildren();
  const valText = document.createTextNode(score);
  const span = document.createElement('span');
  span.textContent = '/27';
  gaugeScoreDisplay.appendChild(valText);
  gaugeScoreDisplay.appendChild(span);

  // Severity badge matching
  const severityDetails = getSeverity(score);
  severityBadge.className = `severity-label ${severityDetails.class}`;
  severityBadge.textContent = severityDetails.level;
  severityExplanation.textContent = severityDetails.description;
}

/* ==========================================================================
   VAULT HISTORY LOG RENDERER
   ========================================================================== */

function renderHistoryLogs() {
  historyLogList.replaceChildren();

  if (!vaultData.history || vaultData.history.length === 0) {
    const defaultText = document.createElement('p');
    defaultText.style.fontSize = '0.8rem';
    defaultText.style.color = 'var(--text-muted)';
    defaultText.style.fontStyle = 'italic';
    defaultText.style.textAlign = 'center';
    defaultText.style.padding = '0.5rem 0';
    defaultText.textContent = 'No previous checks recorded in local vault.';
    historyLogList.appendChild(defaultText);
    return;
  }

  // Reverse list to show newest checks first
  const reversedHistory = [...vaultData.history].reverse();
  
  reversedHistory.forEach(item => {
    const div = document.createElement('div');
    div.className = 'history-item';

    const dateSpan = document.createElement('span');
    dateSpan.textContent = item.date;
    div.appendChild(dateSpan);

    const scoreDetails = getSeverity(item.score);
    const scoreSpan = document.createElement('span');
    scoreSpan.className = `item-score ${scoreDetails.class}`;
    scoreSpan.textContent = `Score: ${item.score}`;
    div.appendChild(scoreSpan);

    historyLogList.appendChild(div);
  });
}

async function finalizeUserAssessment(score, answers) {
  currentScore = score;
  
  // Date timestamp
  const dateOptions = { year: 'numeric', month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' };
  const stamp = new Date().toLocaleDateString('en-US', dateOptions);

  const newLog = {
    date: stamp,
    score: score,
    answers: answers
  };

  // Push and encrypt save locally
  vaultData.history.push(newLog);
  
  try {
    await saveVaultData(vaultData, currentPin);
    
    // Refresh interface details
    updateWellnessDisplay(score);
    renderHistoryLogs();
    updateSuggestionsDisplay();
  } catch (err) {
    console.error('Failed to save assessment to encrypted vault:', err);
    alert('Cryptographic secure save failed. Session is temporarily in memory.');
  }
}
