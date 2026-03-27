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
