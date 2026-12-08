
'use strict';

const {
    contextBridge,
    ipcRenderer,
    webUtils
} = require('electron');

const FAL_PLAYGROUND_URL = 'https://fal.ai/models';

contextBridge.exposeInMainWorld('veggixMotion', {

    // ========================================
    // APPLICATION INFORMATION
    // ========================================

    appName: 'Veggix Motion',
    appVersion: '1.1.0',

    // ========================================
    // FFMPEG
    // ========================================

    checkFFmpeg: () =>
        ipcRenderer.invoke('check-ffmpeg'),

    // ========================================
    // IMAGE FILES
    // ========================================

    getImagePath: (file) =>
        webUtils.getPathForFile(file),

    loadImageData: (imagePath) =>
        ipcRenderer.invoke('read-image-data', imagePath),

    // ========================================
    // AI PLAYGROUND
    // ========================================

    openExternal: (url) => {
        if (url !== FAL_PLAYGROUND_URL) {
            return Promise.reject(
                new Error(
                    'Opening this external URL is not permitted.'
                )
            );
        }

        return ipcRenderer.invoke('open-external', url);
    },

    // ========================================
    // VIDEO GENERATION
    // ========================================

    generateVideo: (settings) =>
        ipcRenderer.invoke('generate-video', settings),

    onVideoProgress: (callback) => {
        if (typeof callback !== 'function') {
            throw new TypeError(
                'Progress callback must be a function.'
            );
        }

        const listener = (_event, progress) => {
            callback(progress);
        };

        ipcRenderer.on('video-progress', listener);

        return () => {
            ipcRenderer.removeListener(
                'video-progress',
                listener
            );
        };
    },

    // ========================================
    // PROJECT MANAGEMENT
    // ========================================

    getProjects: () =>
        ipcRenderer.invoke('get-projects'),

    saveProject: (project) =>
        ipcRenderer.invoke('save-project', project),

    renameProject: (projectId, name) =>
        ipcRenderer.invoke('rename-project', {
            projectId,
            name
        }),

    deleteProject: (projectId) =>
        ipcRenderer.invoke('delete-project', projectId),

    // ========================================
    // EXPORT HISTORY
    // ========================================

    getRecentExports: () =>
        ipcRenderer.invoke('get-recent-exports'),

    deleteExport: (exportId) =>
        ipcRenderer.invoke('delete-export', exportId),

    clearExportHistory: () =>
        ipcRenderer.invoke('clear-export-history'),

    // ========================================
    // APPLICATION SETTINGS
    // ========================================

    getAppSettings: () =>
        ipcRenderer.invoke('get-app-settings'),

    saveAppSettings: (settings) =>
        ipcRenderer.invoke('save-app-settings', settings),

    // ========================================
    // LOCAL FILE OPERATIONS
    // ========================================

    openLocalFile: (filePath) =>
        ipcRenderer.invoke('open-local-file', filePath),

    showInFolder: (filePath) =>
        ipcRenderer.invoke('show-in-folder', filePath)

});
