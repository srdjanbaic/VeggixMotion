
const { contextBridge, ipcRenderer, webUtils } = require('electron');

contextBridge.exposeInMainWorld('veggixMotion', {
    appName: 'Veggix Motion',
    appVersion: '1.0.0',

    // Check FFmpeg availability
    checkFFmpeg: () => ipcRenderer.invoke('check-ffmpeg'),

    // Get the original image file path
    getImagePath: (file) => webUtils.getPathForFile(file),

    // Generate video
    generateVideo: (settings) =>
        ipcRenderer.invoke('generate-video', settings),

    // Receive video generation progress
    onVideoProgress: (callback) => {
        const listener = (_event, progress) => {
            callback(progress);
        };

        ipcRenderer.on('video-progress', listener);

        // Return a function that removes the listener
        return () => {
            ipcRenderer.removeListener('video-progress', listener);
        };
    }
});

