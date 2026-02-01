document.getElementById('startBtn').addEventListener('click', () => {
  // Centralize the stopwatch state so all tabs read the same time
  chrome.storage.local.set({
    running: true,
    startTime: Date.now(),
    paused: false,
    pauseTime: null,
    offset: 0
  });
});

// Restart (reset to zero and start) across all tabs
const restartBtn = document.getElementById('restartBtn');
if (restartBtn) {
  restartBtn.addEventListener('click', () => {
    chrome.storage.local.set({
      running: true,
      startTime: Date.now(),
      paused: false,
      pauseTime: null,
      offset: 0
    });
  });
}

document.getElementById('hideBtn').addEventListener('click', () => {
  chrome.tabs.query({}, (tabs) => {
    tabs.forEach(tab => {
      if (tab.url && !tab.url.startsWith('chrome://') && !tab.url.startsWith('chrome-extension://')) {
        chrome.tabs.sendMessage(tab.id, {
          action: 'hideTimer'
        }).catch((error) => {
          console.log('Could not send message to tab:', error);
        });
      }
    });
  });
});

document.getElementById('showBtn').addEventListener('click', () => {
  chrome.tabs.query({}, (tabs) => {
    tabs.forEach(tab => {
      if (tab.url && !tab.url.startsWith('chrome://') && !tab.url.startsWith('chrome-extension://')) {
        chrome.tabs.sendMessage(tab.id, {
          action: 'showTimer'
        }).catch((error) => {
          console.log('Could not send message to tab:', error);
        });
      }
    });
  });
});