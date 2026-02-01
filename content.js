console.log("Dragon Stopwatch extension loaded!");
let timerElement = null;
let timerInterval = null;
let isTimerVisible = true;
let stateCache = {
  running: false,
  startTime: null,
  paused: false,
  pauseTime: null,
  offset: 0
};

function createTimer() {
  if (timerElement) return;
  
  timerElement = document.createElement('div');
  timerElement.className = 'cute-pixel-timer';
  timerElement.innerHTML = `
    <div class="timer-character">
      <img src="${chrome.runtime.getURL('timer-character.png')}" alt="Timer Dragon">
    </div>
    <div class="timer-display">
      <div class="timer-time">00:00</div>
    </div>
    <div class="timer-buttons">
      <button class="timer-btn play" style="display:none;">PLAY</button>
      <button class="timer-btn pause" style="display:none;">PAUSE</button>
      <button class="timer-btn reset">RESET</button>
      <button class="timer-btn resume" style="display:none;">RESUME</button>
    </div>
  `;
  
  document.body.appendChild(timerElement);
  
  makeDraggable(timerElement);
  
  const pauseBtn = timerElement.querySelector('.pause');
  const resetBtn = timerElement.querySelector('.reset');
  const resumeBtn = timerElement.querySelector('.resume');
  const playBtn = timerElement.querySelector('.play');
  
  pauseBtn.addEventListener('click', togglePause);
  resetBtn.addEventListener('click', resetTimer);
  if (resumeBtn) resumeBtn.addEventListener('click', resumeTimer);
  if (playBtn) playBtn.addEventListener('click', startStopwatch);
} 

function makeDraggable(element) {
  let isDragging = false;
  let currentX;
  let currentY;
  let initialX;
  let initialY;
  
  element.addEventListener('mousedown', dragStart);
  document.addEventListener('mousemove', drag);
  document.addEventListener('mouseup', dragEnd);
  
  function dragStart(e) {
    if (e.target.classList.contains('timer-btn')) return;
    
    initialX = e.clientX - element.offsetLeft;
    initialY = e.clientY - element.offsetTop;
    isDragging = true;
  }
  
  function drag(e) {
    if (!isDragging) return;
    
    e.preventDefault();
    currentX = e.clientX - initialX;
    currentY = e.clientY - initialY;
    
    element.style.left = currentX + 'px';
    element.style.top = currentY + 'px';
    element.style.right = 'auto';
  }
  
  function dragEnd() {
    isDragging = false;
  }
}

function computeElapsedSeconds(state) {
  if (!state || !state.running || !state.startTime) return 0;
  const start = state.startTime;
  const offset = state.offset || 0;
  if (state.paused) {
    const pauseTime = state.pauseTime || Date.now();
    return Math.floor((pauseTime - start - offset) / 1000);
  } else {
    return Math.floor((Date.now() - start - offset) / 1000);
  }
}

function updateDisplayFromState(state) {
  if (!timerElement) createTimer();
  const seconds = computeElapsedSeconds(state);
  const minutes = Math.floor(seconds / 60);
  const secs = seconds % 60;
  const timeString = `${String(minutes).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  const timeDisplay = timerElement.querySelector('.timer-time');
  if (timeDisplay) timeDisplay.textContent = timeString;

  const playBtn = timerElement.querySelector('.play');
  const pauseBtn = timerElement.querySelector('.pause');
  const resumeBtn = timerElement.querySelector('.resume');

  if (playBtn) playBtn.style.display = state.running ? 'none' : 'inline-block';
  if (pauseBtn) {
    // Hide the pause button when paused so only the dedicated resume button is visible
    pauseBtn.style.display = (state.running && !state.paused) ? 'inline-block' : 'none';
    pauseBtn.innerHTML = 'PAUSE';
  }
  if (resumeBtn) resumeBtn.style.display = (state.paused && state.running) ? 'inline-block' : 'none';
}

function ensureTimerInterval() {
  if (timerInterval) return;
  timerInterval = setInterval(() => {
    chrome.storage.local.get(['running','startTime','paused','pauseTime','offset'], (state) => {
      stateCache = Object.assign({}, stateCache, state);
      updateDisplayFromState(stateCache);
    });
  }, 500);
}

function startStopwatch() {
  // Set centralized state (called by messages or popup)
  chrome.storage.local.set({
    running: true,
    startTime: Date.now(),
    paused: false,
    pauseTime: null,
    offset: 0
  });
}

function togglePause() {
  chrome.storage.local.get(['running','paused','pauseTime','offset'], (state) => {
    if (!state.running) return;
    if (!state.paused) {
      chrome.storage.local.set({ paused: true, pauseTime: Date.now() });
    } else {
      const newOffset = (state.offset || 0) + (Date.now() - (state.pauseTime || Date.now()));
      chrome.storage.local.set({ paused: false, pauseTime: null, offset: newOffset });
    }
  });
}

function resetTimer() {
  chrome.storage.local.set({ running: false, startTime: null, paused: false, pauseTime: null, offset: 0 });
  if (timerElement) {
    const timeDisplay = timerElement.querySelector('.timer-time');
    if (timeDisplay) timeDisplay.textContent = '00:00';
    const pauseBtn = timerElement.querySelector('.pause');
    if (pauseBtn) pauseBtn.innerHTML = 'PAUSE';
    const resumeBtn = timerElement.querySelector('.resume');
    if (resumeBtn) resumeBtn.style.display = 'none';
  }
}

function resumeTimer() {
  // Resume from paused time without resetting the displayed time
  chrome.storage.local.get(['running','paused','pauseTime','offset'], (state) => {
    if (!state.running) return;
    if (state.paused) {
      const newOffset = (state.offset || 0) + (Date.now() - (state.pauseTime || Date.now()));
      chrome.storage.local.set({ paused: false, pauseTime: null, offset: newOffset });
    }
  });
}

function hideTimer() {
  if (timerElement) {
    timerElement.classList.add('hidden');
    isTimerVisible = false;
  }
}

function showTimer() {
  if (timerElement) {
    timerElement.classList.remove('hidden');
    isTimerVisible = true;
  }
}

chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
  if (request.action === 'startStopwatch') {
    startStopwatch();
  } else if (request.action === 'hideTimer') {
    hideTimer();
  } else if (request.action === 'showTimer') {
    showTimer();
  }
});

// React to centralized state changes
chrome.storage.onChanged.addListener((changes, area) => {
  if (area !== 'local') return;
  const relevantKeys = ['running','startTime','paused','pauseTime','offset'];
  let changed = false;
  relevantKeys.forEach(key => {
    if (changes[key]) {
      stateCache[key] = changes[key].newValue;
      changed = true;
    }
  });
  if (changed) {
    if (stateCache.running) {
      updateDisplayFromState(stateCache);
      ensureTimerInterval();
    } else {
      updateDisplayFromState(stateCache);
      if (timerInterval) {
        clearInterval(timerInterval);
        timerInterval = null;
      }
    }
  }
});

// On load: initialize or pick up existing state
chrome.storage.local.get(['running','startTime','paused','pauseTime','offset'], (state) => {
  // If running is undefined, auto-start to preserve previous behavior
  if (typeof state.running === 'undefined') {
    chrome.storage.local.set({ running: true, startTime: Date.now(), paused: false, pauseTime: null, offset: 0 });
  } else {
    stateCache = Object.assign({}, stateCache, state);
    updateDisplayFromState(stateCache);
    if (stateCache.running) {
      ensureTimerInterval();
    }
  }
});

if (Notification.permission === 'default') {
  Notification.requestPermission();
}

// Ensure interval when timer is started externally
ensureTimerInterval();
