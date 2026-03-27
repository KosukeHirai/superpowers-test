# BeardGuard Background Monitoring & Auto-Start Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add background monitoring and Windows auto-start features to BeardGuard Electron app

**Architecture:** Use Electron's `backgroundThrottling: false` to enable background monitoring. Use `app.setLoginItemSettings()` for cross-platform auto-start with secure IPC communication via preload.js and contextBridge.

**Tech Stack:** Electron, IPC (ipcMain/ipcRenderer), contextBridge, localStorage

---

## File Structure

**Files to modify:**
- `beard-guard-desktop/main.js` - Add backgroundThrottling, preload, IPC handlers
- `beard-guard/index.html` - Add auto-start checkbox UI
- `beard-guard/app.js` - Add auto-start logic and localStorage

**Files to create:**
- `beard-guard-desktop/preload.js` - Secure IPC bridge

---

### Task 1: Enable Background Monitoring

**Files:**
- Modify: `beard-guard-desktop/main.js:19-27`

- [ ] **Step 1: Add backgroundThrottling setting**

Open `beard-guard-desktop/main.js` and modify the `webPreferences` object in `createWindow()`:

```javascript
const win = new BrowserWindow({
  width: 720,
  height: 900,
  webPreferences: {
    contextIsolation: true,
    nodeIntegration: false,
    webSecurity: true,
    backgroundThrottling: false,  // ← Add this line
  },
});
```

**Why:** Disables Chromium's background throttling so requestAnimationFrame continues running when window is minimized or hidden.

- [ ] **Step 2: Verify the change**

Run: `cat beard-guard-desktop/main.js | grep -A 5 webPreferences`

Expected: Should show `backgroundThrottling: false` in the webPreferences object

- [ ] **Step 3: Commit background monitoring**

```bash
cd /mnt/c/Users/khirai/projects/superpowers-test
git add beard-guard-desktop/main.js
git commit -m "feat(background): enable background monitoring with backgroundThrottling:false

Allows BeardGuard to continue monitoring when window is minimized or
behind other applications. requestAnimationFrame will not be throttled.

Co-Authored-By: Claude Sonnet 4.5 <noreply@anthropic.com>"
```

- [ ] **Step 4: Manual test - background monitoring**

1. Copy updated file to Windows: `cp /home/khirai/projects/superpowers-test/beard-guard-desktop/main.js /mnt/c/Users/khirai/projects/superpowers-test/beard-guard-desktop/main.js`
2. Launch BeardGuard from Windows bat file
3. Click "開始" button to start monitoring
4. Minimize the window
5. Move hand near face
6. Expected: Alarm should sound even when minimized
7. Open other app in front of BeardGuard
8. Move hand near face
9. Expected: Alarm should sound even when behind other windows

---

### Task 2: Create Preload Script for Secure IPC

**Files:**
- Create: `beard-guard-desktop/preload.js`

- [ ] **Step 1: Create preload.js with contextBridge**

Create new file `beard-guard-desktop/preload.js`:

```javascript
const { contextBridge, ipcRenderer } = require('electron');

// Expose secure IPC API to renderer process
contextBridge.exposeInMainWorld('electron', {
  ipcRenderer: {
    // Send message to main process
    send: (channel, data) => {
      const validChannels = ['set-auto-start'];
      if (validChannels.includes(channel)) {
        ipcRenderer.send(channel, data);
      }
    },
    // Receive message from main process
    on: (channel, callback) => {
      const validChannels = ['set-auto-start-result'];
      if (validChannels.includes(channel)) {
        // Wrap callback to receive only data (not full event object)
        ipcRenderer.on(channel, (event, ...args) => callback(...args));
      }
    }
  }
});
```

**Why:** contextBridge provides secure communication between isolated renderer and main process. Only whitelisted channels are allowed.

- [ ] **Step 2: Verify preload.js was created**

Run: `ls -la beard-guard-desktop/preload.js`

Expected: File exists and is readable

- [ ] **Step 3: Commit preload.js**

```bash
git add beard-guard-desktop/preload.js
git commit -m "feat(ipc): add secure preload script for auto-start IPC

Creates contextBridge for secure communication between renderer and main
process. Whitelists 'set-auto-start' and 'set-auto-start-result' channels.

Co-Authored-By: Claude Sonnet 4.5 <noreply@anthropic.com>"
```

---

### Task 3: Configure Preload Script in Main Process

**Files:**
- Modify: `beard-guard-desktop/main.js:19-27`

- [ ] **Step 1: Add preload path to webPreferences**

Modify the `webPreferences` object in `createWindow()`:

```javascript
const win = new BrowserWindow({
  width: 720,
  height: 900,
  webPreferences: {
    contextIsolation: true,
    nodeIntegration: false,
    webSecurity: true,
    backgroundThrottling: false,
    preload: path.join(__dirname, 'preload.js'),  // ← Add this line
  },
});
```

- [ ] **Step 2: Verify the change**

Run: `cat beard-guard-desktop/main.js | grep -A 6 webPreferences`

Expected: Should show `preload: path.join(__dirname, 'preload.js')` line

- [ ] **Step 3: Commit preload configuration**

```bash
git add beard-guard-desktop/main.js
git commit -m "feat(ipc): configure preload script in main process

Loads preload.js to expose secure IPC API to renderer process.

Co-Authored-By: Claude Sonnet 4.5 <noreply@anthropic.com>"
```

---

### Task 4: Add IPC Handler for Auto-Start Settings

**Files:**
- Modify: `beard-guard-desktop/main.js:1` (add ipcMain import)
- Modify: `beard-guard-desktop/main.js:39` (add IPC handlers after app.whenReady())

- [ ] **Step 1: Import ipcMain**

Modify the require statement at the top of `main.js`:

```javascript
const { app, BrowserWindow, ipcMain } = require('electron');
```

- [ ] **Step 2: Add IPC handler with error handling**

Add this code after the `app.whenReady().then(createWindow);` line (around line 39):

```javascript
// IPC handler for auto-start settings
ipcMain.on('set-auto-start', (event, enabled) => {
  try {
    app.setLoginItemSettings({
      openAtLogin: enabled,
      openAsHidden: false  // Normal window, not minimized
    });
    console.log(`Auto-start ${enabled ? 'enabled' : 'disabled'}`);
    event.reply('set-auto-start-result', { success: true });
  } catch (error) {
    console.error('Failed to set auto-start:', error);
    event.reply('set-auto-start-result', {
      success: false,
      error: error.message
    });
  }
});
```

**Why:** Handles auto-start toggle requests from renderer. Uses try-catch for error handling and sends result back to renderer.

- [ ] **Step 3: Verify the changes**

Run: `cat beard-guard-desktop/main.js | grep ipcMain`

Expected: Should show ipcMain import and ipcMain.on handler

- [ ] **Step 4: Commit IPC handler**

```bash
git add beard-guard-desktop/main.js
git commit -m "feat(auto-start): add IPC handler for auto-start settings

Listens for 'set-auto-start' messages from renderer and calls
app.setLoginItemSettings(). Includes error handling and sends
result back to renderer via 'set-auto-start-result' channel.

Co-Authored-By: Claude Sonnet 4.5 <noreply@anthropic.com>"
```

---

### Task 5: Add Auto-Start Checkbox UI

**Files:**
- Modify: `beard-guard/index.html:37-42` (add after mesh-toggle-section)

- [ ] **Step 1: Add auto-start checkbox section**

In `beard-guard/index.html`, add this code after the `mesh-toggle-section` div (after line 42):

```html
    <div class="mesh-toggle-section">
      <label>
        <input type="checkbox" id="mesh-toggle" checked>
        メッシュトラッカー表示
      </label>
    </div>
    <div class="auto-start-section">
      <label>
        <input type="checkbox" id="auto-start-toggle">
        Windows起動時に自動起動
      </label>
    </div>
    <div class="history-section" id="history-section">
```

**Why:** Adds user-facing toggle for auto-start feature. Uses same styling as mesh-toggle for consistency.

- [ ] **Step 2: Verify the HTML change**

Run: `cat beard-guard/index.html | grep -A 5 auto-start-section`

Expected: Should show the new auto-start-section div with checkbox

- [ ] **Step 3: Commit UI changes**

```bash
git add beard-guard/index.html
git commit -m "feat(ui): add auto-start checkbox to settings

Adds checkbox to toggle Windows auto-start feature. Placed after
mesh toggle for consistency. ID: auto-start-toggle.

Co-Authored-By: Claude Sonnet 4.5 <noreply@anthropic.com>"
```

---

### Task 6: Implement Auto-Start Logic in Renderer

**Files:**
- Modify: `beard-guard/app.js` (add after initialization, before startBtn listener)

- [ ] **Step 1: Add auto-start constants and initialization**

In `beard-guard/app.js`, find the section where DOM elements are selected (near the top, after imports). Add this code after the `meshToggle` element selection:

```javascript
// Auto-start elements
const AUTO_START_KEY = 'beard-guard-auto-start';
const autoStartToggle = document.getElementById('auto-start-toggle');
```

- [ ] **Step 2: Add auto-start initialization after camera setup**

Find the camera initialization code (around where `enumerateCameras()` is called in the MediaPipe loading section). After the camera setup completes, add this initialization code:

```javascript
// Initialize auto-start checkbox from localStorage
function initializeAutoStart() {
  if (!autoStartToggle) {
    console.warn('Auto-start toggle element not found');
    return;
  }

  const autoStartEnabled = localStorage.getItem(AUTO_START_KEY) === 'true';
  autoStartToggle.checked = autoStartEnabled;
  console.log('Auto-start initialized:', autoStartEnabled);
}

// Call after MediaPipe is loaded
initializeAutoStart();
```

- [ ] **Step 3: Add auto-start toggle event listener**

After the `initializeAutoStart()` call, add the event listener:

```javascript
// Handle auto-start toggle changes
if (autoStartToggle) {
  autoStartToggle.addEventListener('change', () => {
    const enabled = autoStartToggle.checked;
    localStorage.setItem(AUTO_START_KEY, String(enabled));
    console.log('Auto-start preference saved:', enabled);

    // Send to main process via IPC
    if (window.electron && window.electron.ipcRenderer) {
      window.electron.ipcRenderer.send('set-auto-start', enabled);
    } else {
      console.error('Electron IPC not available');
      alert('自動起動の設定に失敗しました: IPC通信が利用できません');
      // Revert checkbox
      autoStartToggle.checked = !enabled;
      localStorage.setItem(AUTO_START_KEY, String(!enabled));
    }
  });
}
```

- [ ] **Step 4: Add IPC result handler**

After the event listener, add the result handler:

```javascript
// Listen for auto-start result from main process
if (window.electron && window.electron.ipcRenderer) {
  window.electron.ipcRenderer.on('set-auto-start-result', (result) => {
    if (!result.success) {
      console.error('Auto-start setting failed:', result.error);
      alert('自動起動の設定に失敗しました: ' + result.error);
      // Revert checkbox to previous state
      const currentState = autoStartToggle.checked;
      autoStartToggle.checked = !currentState;
      localStorage.setItem(AUTO_START_KEY, String(!currentState));
    } else {
      console.log('Auto-start setting successful');
    }
  });
}
```

**Why:** This code handles the complete auto-start lifecycle:
1. Reads saved preference from localStorage on startup
2. Saves preference and sends IPC message when user toggles checkbox
3. Handles success/failure responses from main process
4. Reverts checkbox if setting fails

- [ ] **Step 5: Verify the changes**

Run: `cat beard-guard/app.js | grep -A 3 AUTO_START_KEY`

Expected: Should show the constant definition and usage in localStorage operations

- [ ] **Step 6: Commit auto-start logic**

```bash
git add beard-guard/app.js
git commit -m "feat(auto-start): implement auto-start logic in renderer

- Loads auto-start preference from localStorage on startup
- Saves preference and sends IPC message on toggle
- Handles success/failure responses from main process
- Reverts checkbox state if setting fails

Co-Authored-By: Claude Sonnet 4.5 <noreply@anthropic.com>"
```

---

### Task 7: Integration Testing

**Files:**
- Test: Manual testing of both features

- [ ] **Step 1: Copy all files to Windows**

```bash
# Copy all modified files
cp /home/khirai/projects/superpowers-test/beard-guard-desktop/main.js /mnt/c/Users/khirai/projects/superpowers-test/beard-guard-desktop/main.js
cp /home/khirai/projects/superpowers-test/beard-guard-desktop/preload.js /mnt/c/Users/khirai/projects/superpowers-test/beard-guard-desktop/preload.js
cp /home/khirai/projects/superpowers-test/beard-guard/index.html /mnt/c/Users/khirai/projects/superpowers-test/beard-guard/index.html
cp /home/khirai/projects/superpowers-test/beard-guard/app.js /mnt/c/Users/khirai/projects/superpowers-test/beard-guard/app.js
```

- [ ] **Step 2: Test background monitoring**

1. Launch BeardGuard from Windows bat file
2. Open DevTools with F12 to see console logs
3. Click "開始" button
4. Verify "監視中" status
5. Minimize window
6. Move hand near face → Expected: Alarm sounds
7. Restore window and click "停止"
8. Open another app (e.g., Notepad) in front of BeardGuard
9. Click "開始" in BeardGuard
10. Move hand near face → Expected: Alarm sounds even behind Notepad
11. Check CPU usage in Task Manager → Expected: ~16% (no significant change)

- [ ] **Step 3: Test auto-start checkbox persistence**

1. In BeardGuard, check the "Windows起動時に自動起動" checkbox
2. Check DevTools console → Expected: "Auto-start preference saved: true" and "Auto-start setting successful"
3. Close BeardGuard completely
4. Relaunch BeardGuard
5. Verify checkbox is still checked → Expected: Checkbox ON, console shows "Auto-start initialized: true"

- [ ] **Step 4: Test Windows auto-start ON**

1. Ensure checkbox is ON in BeardGuard
2. Close BeardGuard
3. Restart Windows
4. Expected: BeardGuard launches automatically in normal window
5. Expected: "開始" button is NOT clicked automatically (waiting for user)
6. Click "開始" manually → Expected: Monitoring starts normally

- [ ] **Step 5: Test Windows auto-start OFF**

1. Launch BeardGuard
2. Uncheck the "Windows起動時に自動起動" checkbox
3. Check DevTools console → Expected: "Auto-start preference saved: false" and "Auto-start disabled"
4. Close BeardGuard
5. Restart Windows
6. Expected: BeardGuard does NOT launch automatically

- [ ] **Step 6: Document test results**

Create a test results document or update the plan with results:
```bash
# Example: Create test results note
echo "# Test Results $(date +%Y-%m-%d)

## Background Monitoring
- Minimized window: [PASS/FAIL]
- Behind other apps: [PASS/FAIL]
- CPU usage: [value]%

## Auto-Start
- Checkbox persistence: [PASS/FAIL]
- Windows auto-start ON: [PASS/FAIL]
- Windows auto-start OFF: [PASS/FAIL]
- Normal window launch: [PASS/FAIL]
- No auto-monitoring: [PASS/FAIL]
" > /home/khirai/projects/superpowers-test/docs/superpowers/plans/2025-03-27-test-results.md
```

---

### Task 8: Cleanup Performance Logging

**Files:**
- Modify: `beard-guard/app.js` (disable performance logging)

- [ ] **Step 1: Disable performance logging**

In `beard-guard/app.js`, find the line `const ENABLE_PERF_LOGGING = true;` near the top of the file and change it to:

```javascript
const ENABLE_PERF_LOGGING = false;
```

**Why:** Performance logging was used for optimization during development. Now that optimization is complete, disable it to reduce console noise.

- [ ] **Step 2: Verify the change**

Run: `cat beard-guard/app.js | grep ENABLE_PERF_LOGGING`

Expected: Should show `const ENABLE_PERF_LOGGING = false;`

- [ ] **Step 3: Test without performance logs**

1. Copy updated app.js to Windows: `cp /home/khirai/projects/superpowers-test/beard-guard/app.js /mnt/c/Users/khirai/projects/superpowers-test/beard-guard/app.js`
2. Launch BeardGuard
3. Open DevTools (F12)
4. Click "開始"
5. Check console → Expected: No performance timing logs appearing every minute

- [ ] **Step 4: Commit cleanup**

```bash
git add beard-guard/app.js
git commit -m "chore: disable performance logging for production

Sets ENABLE_PERF_LOGGING to false. Performance optimization is
complete and logging is no longer needed for normal operation.

Co-Authored-By: Claude Sonnet 4.5 <noreply@anthropic.com>"
```

---

## Spec Coverage Check

✅ **Background monitoring:**
- Task 1: backgroundThrottling: false ✓
- Task 7: Manual testing (minimized, behind apps) ✓

✅ **Auto-start settings:**
- Task 2-3: preload.js and contextBridge ✓
- Task 4: IPC handlers with error handling ✓
- Task 5: UI checkbox ✓
- Task 6: localStorage persistence ✓
- Task 7: Manual testing (ON/OFF, Windows restart) ✓

✅ **Error handling:**
- Task 4: try-catch in main process ✓
- Task 6: Error callback and checkbox revert ✓

✅ **Security:**
- Task 2: Whitelisted IPC channels ✓
- Task 2: contextBridge isolation ✓

✅ **Performance:**
- Task 7: CPU usage verification ✓
- Task 8: Cleanup logging ✓

---

## Notes

**File Synchronization:**
- This codebase exists in both WSL (`/home/khirai/`) and Windows (`/mnt/c/Users/khirai/`)
- Always copy files to Windows path after committing in WSL
- The Windows bat file launches from `C:\Users\khirai\projects\superpowers-test`

**Testing Strategy:**
- Background monitoring: Functional test (minimize, behind apps)
- Auto-start: Integration test (requires Windows restart)
- Both features: No automated tests (Electron integration complexity)

**Expected Behavior:**
- Background monitoring: Works immediately after Task 1
- Auto-start: Requires Windows restart to verify
- No window auto-restore on alarm (audio only)
- No camera stream monitoring (keep it simple)

**Rollback:**
- If background monitoring causes issues: Remove `backgroundThrottling: false`
- If auto-start fails: Checkbox handles errors automatically
- All changes are backward compatible
