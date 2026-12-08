
'use strict';

const {
    app,
    BrowserWindow,
    ipcMain,
    dialog,
    shell
} = require('electron');

const path = require('path');
const fs = require('fs');
const os = require('os');
const crypto = require('crypto');
const { spawn, execFile } = require('child_process');
const sharp = require('sharp');

// ========================================
// VEGGIX MOTION - MAIN PROCESS
// Version 1.1.0
// ========================================

const FAL_PLAYGROUND_URL = 'https://fal.ai/models';

const MAX_PROJECTS = 500;
const MAX_EXPORTS = 100;

const DEFAULT_SETTINGS = {
    duration: '10',
    resolution: '1920x1080',
    fps: '30',
    effect: 'zoom-in',
    motionSpeed: 'normal'
};

const ALLOWED_DURATIONS = ['5', '10', '15', '30'];

const ALLOWED_RESOLUTIONS = [
    '1280x720',
    '1920x1080',
    '2560x1440',
    '3840x2160'
];

const ALLOWED_FPS = ['24', '30', '60'];

const ALLOWED_EFFECTS = [
    'zoom-in',
    'zoom-out',
    'pan-left',
    'pan-right',
    'cinematic'
];

const ALLOWED_SPEEDS = ['slow', 'normal', 'fast'];

// ========================================
// WINDOW
// ========================================

function createWindow() {
    const mainWindow = new BrowserWindow({
        width: 1440,
        height: 900,
        minWidth: 1100,
        minHeight: 700,
        backgroundColor: '#101116',
        icon: path.join(__dirname, 'assets', 'veggix-motion.png'),
        title: 'Veggix Motion',
        autoHideMenuBar: true,

        webPreferences: {
            preload: path.join(__dirname, 'preload.js'),
            contextIsolation: true,
            nodeIntegration: false,
            sandbox: true
        }
    });

    mainWindow.loadFile(
        path.join(__dirname, 'src', 'index.html')
    );
}

// ========================================
// APPLICATION DATA
// ========================================

function getDataFilePath() {
    return path.join(
        app.getPath('userData'),
        'veggix-motion-data.json'
    );
}

function normalizeSettings(settings) {
    const source = settings && typeof settings === 'object'
        ? settings
        : {};

    const duration = String(
        source.duration ?? DEFAULT_SETTINGS.duration
    );

    const resolution = String(
        source.resolution ?? DEFAULT_SETTINGS.resolution
    );

    const fps = String(
        source.fps ?? DEFAULT_SETTINGS.fps
    );

    const effect = String(
        source.effect ?? DEFAULT_SETTINGS.effect
    );

    const motionSpeed = String(
        source.motionSpeed ?? DEFAULT_SETTINGS.motionSpeed
    );

    return {
        duration: ALLOWED_DURATIONS.includes(duration)
            ? duration
            : DEFAULT_SETTINGS.duration,

        resolution: ALLOWED_RESOLUTIONS.includes(resolution)
            ? resolution
            : DEFAULT_SETTINGS.resolution,

        fps: ALLOWED_FPS.includes(fps)
            ? fps
            : DEFAULT_SETTINGS.fps,

        effect: ALLOWED_EFFECTS.includes(effect)
            ? effect
            : DEFAULT_SETTINGS.effect,

        motionSpeed: ALLOWED_SPEEDS.includes(motionSpeed)
            ? motionSpeed
            : DEFAULT_SETTINGS.motionSpeed
    };
}

async function readAppData() {
    try {
        const filePath = getDataFilePath();

        const content = await fs.promises.readFile(
            filePath,
            'utf8'
        );

        const data = JSON.parse(content);

        return {
            projects: Array.isArray(data.projects)
                ? data.projects
                : [],

            exports: Array.isArray(data.exports)
                ? data.exports
                : [],

            settings: normalizeSettings(data.settings)
        };

    } catch (error) {
        if (error.code !== 'ENOENT') {
            console.error(
                'Could not read application data:',
                error
            );
        }

        return {
            projects: [],
            exports: [],
            settings: { ...DEFAULT_SETTINGS }
        };
    }
}

async function writeAppData(data) {
    const filePath = getDataFilePath();
    const directory = path.dirname(filePath);

    await fs.promises.mkdir(directory, {
        recursive: true
    });

    const temporaryPath = `${filePath}.tmp`;

    await fs.promises.writeFile(
        temporaryPath,
        JSON.stringify(data, null, 2),
        'utf8'
    );

    await fs.promises.rename(
        temporaryPath,
        filePath
    );
}

// ========================================
// APPLICATION SETTINGS
// ========================================

ipcMain.handle('get-app-settings', async () => {
    const data = await readAppData();

    return normalizeSettings(data.settings);
});

ipcMain.handle('save-app-settings', async (_event, settings) => {
    if (!settings || typeof settings !== 'object') {
        throw new Error('Invalid application settings.');
    }

    const data = await readAppData();

    data.settings = normalizeSettings({
        ...data.settings,
        ...settings
    });

    await writeAppData(data);

    return {
        success: true,
        settings: data.settings
    };
});

// ========================================
// PROJECT THUMBNAILS
// ========================================

async function createProjectThumbnail(imagePath) {
    if (
        typeof imagePath !== 'string' ||
        !imagePath.trim() ||
        !fs.existsSync(imagePath)
    ) {
        return null;
    }

    try {
        const buffer = await sharp(imagePath, {
            failOn: 'none'
        })
            .rotate()
            .resize(180, 120, {
                fit: 'cover',
                position: 'centre'
            })
            .jpeg({
                quality: 75
            })
            .toBuffer();

        return `data:image/jpeg;base64,${buffer.toString('base64')}`;

    } catch (error) {
        console.warn(
            'Could not create project thumbnail:',
            error.message
        );

        return null;
    }
}

// ========================================
// PROJECT MANAGEMENT
// ========================================

ipcMain.handle('get-projects', async () => {
    const data = await readAppData();

    const projects = data.projects.sort((a, b) => {
        return new Date(b.updatedAt) - new Date(a.updatedAt);
    });

    return Promise.all(
        projects.map(async (project) => ({
            ...project,
            thumbnailData: await createProjectThumbnail(
                project.imagePath
            )
        }))
    );
});

ipcMain.handle('save-project', async (_event, project) => {
    if (!project || typeof project !== 'object') {
        throw new Error('Invalid project data.');
    }

    const name = String(project.name || '').trim();

    if (!name || name.length > 100) {
        throw new Error(
            'Project name must contain between 1 and 100 characters.'
        );
    }

    const data = await readAppData();

    const existingIndex = data.projects.findIndex(
        item => item.id === project.id
    );

    let imagePath;

    if (existingIndex !== -1) {
        imagePath = typeof project.imagePath === 'string'
            ? project.imagePath
            : data.projects[existingIndex].imagePath || '';
    } else {
        imagePath = typeof project.imagePath === 'string'
            ? project.imagePath
            : '';
    }

    if (imagePath && !fs.existsSync(imagePath)) {
        throw new Error(
            'The project image could not be found.'
        );
    }

    const settings = normalizeSettings({
        ...data.settings,
        ...(project.settings || {})
    });

    const now = new Date().toISOString();

    // UPDATE EXISTING PROJECT

    if (existingIndex !== -1) {
        const existing = data.projects[existingIndex];

        const updatedProject = {
            ...existing,
            name,
            imagePath,
            settings,
            updatedAt: now
        };

        data.projects[existingIndex] = updatedProject;

        await writeAppData(data);

        return {
            success: true,
            project: updatedProject
        };
    }

    // CREATE NEW PROJECT

    if (data.projects.length >= MAX_PROJECTS) {
        throw new Error(
            'Maximum number of saved projects reached.'
        );
    }

    const newProject = {
        id: crypto.randomUUID(),
        name,
        imagePath,
        settings,
        createdAt: now,
        updatedAt: now
    };

    data.projects.push(newProject);

    await writeAppData(data);

    return {
        success: true,
        project: newProject
    };
});

// ========================================
// RENAME PROJECT
// ========================================

ipcMain.handle('rename-project', async (_event, payload) => {
    if (!payload || typeof payload !== 'object') {
        throw new Error('Invalid rename request.');
    }

    const projectId = String(payload.projectId || '');
    const name = String(payload.name || '').trim();

    if (!projectId) {
        throw new Error('Invalid project ID.');
    }

    if (!name || name.length > 100) {
        throw new Error(
            'Project name must contain between 1 and 100 characters.'
        );
    }

    const data = await readAppData();

    const project = data.projects.find(
        item => item.id === projectId
    );

    if (!project) {
        throw new Error('Project not found.');
    }

    project.name = name;
    project.updatedAt = new Date().toISOString();

    await writeAppData(data);

    return {
        success: true,
        project
    };
});

// ========================================
// DELETE PROJECT
// ========================================

ipcMain.handle('delete-project', async (_event, projectId) => {
    if (
        typeof projectId !== 'string' ||
        !projectId
    ) {
        throw new Error('Invalid project ID.');
    }

    const data = await readAppData();

    const originalLength = data.projects.length;

    data.projects = data.projects.filter(
        project => project.id !== projectId
    );

    if (data.projects.length === originalLength) {
        return {
            success: false,
            message: 'Project not found.'
        };
    }

    await writeAppData(data);

    return {
        success: true
    };
});

// ========================================
// EXPORT HISTORY
// ========================================

async function addExportHistory(filePath, settings) {
    const data = await readAppData();

    const exportEntry = {
        id: crypto.randomUUID(),
        name: path.basename(filePath),
        filePath,
        createdAt: new Date().toISOString(),

        settings: {
            duration: settings.duration,
            resolution: settings.resolution,
            fps: settings.fps,
            effect: settings.effect,
            motionSpeed: settings.motionSpeed
        }
    };

    data.exports.unshift(exportEntry);

    data.exports = data.exports.slice(
        0,
        MAX_EXPORTS
    );

    await writeAppData(data);

    return exportEntry;
}

ipcMain.handle('get-recent-exports', async () => {
    const data = await readAppData();

    return data.exports.sort((a, b) => {
        return new Date(b.createdAt) - new Date(a.createdAt);
    });
});

// Delete one history entry. The actual MP4 file is preserved.

ipcMain.handle('delete-export', async (_event, exportId) => {
    if (
        typeof exportId !== 'string' ||
        !exportId
    ) {
        throw new Error('Invalid export ID.');
    }

    const data = await readAppData();

    const originalLength = data.exports.length;

    data.exports = data.exports.filter(
        item => item.id !== exportId
    );

    if (data.exports.length === originalLength) {
        return {
            success: false,
            message: 'Export entry not found.'
        };
    }

    await writeAppData(data);

    return {
        success: true
    };
});

// Clear history only. Actual video files are not deleted.

ipcMain.handle('clear-export-history', async () => {
    const data = await readAppData();

    const removedCount = data.exports.length;

    data.exports = [];

    await writeAppData(data);

    return {
        success: true,
        removedCount
    };
});

// ========================================
// OPEN LOCAL FILES
// ========================================

ipcMain.handle('read-image-data', async (_event, imagePath) => {
    if (
        typeof imagePath !== 'string' ||
        !imagePath.trim()
    ) {
        throw new Error('Invalid image path.');
    }

    const allowedTypes = {
        '.jpg': 'image/jpeg',
        '.jpeg': 'image/jpeg',
        '.png': 'image/png',
        '.webp': 'image/webp',
        '.gif': 'image/gif',
        '.bmp': 'image/bmp'
    };

    const extension = path.extname(imagePath).toLowerCase();
    const mimeType = allowedTypes[extension];

    if (!mimeType) {
        throw new Error('Unsupported image format.');
    }

    const stats = await fs.promises.stat(imagePath);

    if (
        !stats.isFile() ||
        stats.size > 30 * 1024 * 1024
    ) {
        throw new Error(
            'Image is invalid or exceeds the 30 MB limit.'
        );
    }

    const imageBuffer = await fs.promises.readFile(
        imagePath
    );

    return {
        dataUrl: `data:${mimeType};base64,${imageBuffer.toString('base64')}`
    };
});

ipcMain.handle('open-local-file', async (_event, filePath) => {
    if (
        typeof filePath !== 'string' ||
        !filePath.trim()
    ) {
        throw new Error('Invalid file path.');
    }

    if (!fs.existsSync(filePath)) {
        throw new Error('File does not exist.');
    }

    const result = await shell.openPath(filePath);

    if (result) {
        throw new Error(result);
    }

    return {
        success: true
    };
});

ipcMain.handle('show-in-folder', async (_event, filePath) => {
    if (
        typeof filePath !== 'string' ||
        !filePath.trim()
    ) {
        throw new Error('Invalid file path.');
    }

    if (!fs.existsSync(filePath)) {
        throw new Error('File does not exist.');
    }

    shell.showItemInFolder(filePath);

    return {
        success: true
    };
});

// ========================================
// PROGRESS HELPER
// ========================================

function sendProgress(sender, percentage, status, message) {
    if (!sender || sender.isDestroyed()) {
        return;
    }

    sender.send('video-progress', {
        percentage: Math.max(
            0,
            Math.min(100, percentage)
        ),
        status,
        message
    });
}

// ========================================
// OPEN FAL.AI PLAYGROUND
// ========================================

ipcMain.handle('open-external', async (_event, url) => {
    if (url !== FAL_PLAYGROUND_URL) {
        throw new Error(
            'Opening this external URL is not permitted.'
        );
    }

    await shell.openExternal(FAL_PLAYGROUND_URL);

    return {
        success: true
    };
});

// ========================================
// CHECK FFMPEG INSTALLATION
// ========================================

ipcMain.handle('check-ffmpeg', async () => {
    return new Promise((resolve) => {
        execFile(
            'ffmpeg',
            ['-version'],
            (error, stdout) => {
                if (error) {
                    resolve({
                        installed: false,
                        available: false,
                        message: 'FFmpeg was not found.'
                    });

                    return;
                }

                resolve({
                    installed: true,
                    available: true,
                    message: stdout.split('\n')[0]
                });
            }
        );
    });
});

// ========================================
// LOCAL VIDEO GENERATION
// ========================================

ipcMain.handle('generate-video', async (event, settings) => {
    const parentWindow = BrowserWindow.fromWebContents(
        event.sender
    );

    let tempImage = null;

    try {
        if (
            !settings ||
            typeof settings.imagePath !== 'string'
        ) {
            throw new Error('Invalid image selection.');
        }

        const imagePath = settings.imagePath;

        if (!fs.existsSync(imagePath)) {
            throw new Error(
                'Selected image does not exist.'
            );
        }

        const duration = Number(settings.duration);
        const fps = Number(settings.fps);

        const motionSpeed = settings.motionSpeed || 'normal';

        if (![5, 10, 15, 30].includes(duration)) {
            throw new Error('Invalid video duration.');
        }

        if (![24, 30, 60].includes(fps)) {
            throw new Error('Invalid FPS value.');
        }

        if (!ALLOWED_RESOLUTIONS.includes(settings.resolution)) {
            throw new Error('Invalid video resolution.');
        }

        if (!ALLOWED_EFFECTS.includes(settings.effect)) {
            throw new Error('Invalid video effect.');
        }

        if (!ALLOWED_SPEEDS.includes(motionSpeed)) {
            throw new Error('Invalid motion speed.');
        }

        const [width, height] = settings.resolution
            .split('x')
            .map(Number);

        const totalFrames = duration * fps;
        const lastFrame = totalFrames - 1;

        const speedSettings = {
            slow: {
                zoom: 0.65,
                pan: 0.45
            },
            normal: {
                zoom: 1.0,
                pan: 0.70
            },
            fast: {
                zoom: 1.35,
                pan: 0.90
            }
        };

        const intensity = speedSettings[motionSpeed];

        const maxZoom = 1 + (0.5 * intensity.zoom);
        const cinematicZoom = 1 + (0.35 * intensity.zoom);

        const panStart = 0.5 - (intensity.pan / 2);
        const panEnd = 0.5 + (intensity.pan / 2);

        const output = await dialog.showSaveDialog(
            parentWindow,
            {
                title: 'Save Veggix Motion Video',

                defaultPath: path.join(
                    app.getPath('videos'),
                    'veggix-motion.mp4'
                ),

                filters: [
                    {
                        name: 'MP4 Video',
                        extensions: ['mp4']
                    }
                ]
            }
        );

        if (output.canceled || !output.filePath) {
            return {
                canceled: true
            };
        }

        const outputPath = output.filePath
            .toLowerCase()
            .endsWith('.mp4')
            ? output.filePath
            : output.filePath + '.mp4';

        sendProgress(
            event.sender,
            2,
            'Preparing image',
            'Preparing high-resolution image...'
        );

        tempImage = path.join(
            os.tmpdir(),
            `veggix-motion-${Date.now()}.jpg`
        );

        await sharp(imagePath)
            .rotate()
            .flatten({
                background: '#101116'
            })
            .resize(width * 2, height * 2, {
                fit: 'contain',
                background: '#101116',
                kernel: 'lanczos3'
            })
            .jpeg({
                quality: 98,
                chromaSubsampling: '4:4:4'
            })
            .toFile(tempImage);

        let zoomFilter = '';

        switch (settings.effect) {

            case 'zoom-in':
                zoomFilter =
                    `zoompan=z='min(1+${(maxZoom - 1).toFixed(4)}*on/${lastFrame},${maxZoom.toFixed(4)})'` +
                    `:x='iw/2-(iw/zoom/2)'` +
                    `:y='ih/2-(ih/zoom/2)'` +
                    `:d=1:s=${width}x${height}:fps=${fps}`;
                break;

            case 'zoom-out':
                zoomFilter =
                    `zoompan=z='max(${maxZoom.toFixed(4)}- ${(maxZoom - 1).toFixed(4)}*on/${lastFrame},1)'` +
                    `:x='iw/2-(iw/zoom/2)'` +
                    `:y='ih/2-(ih/zoom/2)'` +
                    `:d=1:s=${width}x${height}:fps=${fps}`;
                break;

            case 'pan-left':
                zoomFilter =
                    `zoompan=z='1.5'` +
                    `:x='(iw-iw/zoom)*(${panStart.toFixed(4)}+${intensity.pan.toFixed(4)}*on/${lastFrame})'` +
                    `:y='ih/2-(ih/zoom/2)'` +
                    `:d=1:s=${width}x${height}:fps=${fps}`;
                break;

            case 'pan-right':
                zoomFilter =
                    `zoompan=z='1.5'` +
                    `:x='(iw-iw/zoom)*(${panEnd.toFixed(4)}-${intensity.pan.toFixed(4)}*on/${lastFrame})'` +
                    `:y='ih/2-(ih/zoom/2)'` +
                    `:d=1:s=${width}x${height}:fps=${fps}`;
                break;

            case 'cinematic':
                zoomFilter =
                    `zoompan=z='min(1+${(cinematicZoom - 1).toFixed(4)}*on/${lastFrame},${cinematicZoom.toFixed(4)})'` +
                    `:x='(iw-iw/zoom)*(0.35+${(0.15 * intensity.zoom).toFixed(4)}*on/${lastFrame})'` +
                    `:y='ih/2-(ih/zoom/2)'` +
                    `:d=1:s=${width}x${height}:fps=${fps}`;
                break;
        }

        const filter = [
            zoomFilter,
            'format=yuv420p'
        ].join(',');

        const args = [
            '-y',
            '-loop', '1',
            '-framerate', String(fps),
            '-i', tempImage,
            '-vf', filter,
            '-frames:v', String(totalFrames),
            '-c:v', 'libx264',
            '-preset', 'slow',
            '-crf', '18',
            '-pix_fmt', 'yuv420p',
            '-movflags', '+faststart',
            '-progress', 'pipe:1',
            '-nostats',
            outputPath
        ];

        sendProgress(
            event.sender,
            5,
            'Generating video',
            'FFmpeg is generating your video...'
        );

        return await new Promise((resolve) => {
            const ffmpeg = spawn('ffmpeg', args);

            let errorOutput = '';
            let progressBuffer = '';
            let finished = false;

            const cleanup = async () => {
                if (tempImage) {
                    await fs.promises.unlink(
                        tempImage
                    ).catch(() => {});

                    tempImage = null;
                }
            };

            ffmpeg.stdout.on('data', (data) => {
                progressBuffer += data.toString();

                const lines = progressBuffer.split('\n');

                progressBuffer = lines.pop() || '';

                for (const line of lines) {
                    const [key, value] = line.trim().split('=');

                    if (
                        key === 'out_time_us' ||
                        key === 'out_time_ms'
                    ) {
                        const elapsedMicroseconds = Number(value);

                        if (!Number.isFinite(elapsedMicroseconds)) {
                            continue;
                        }

                        const percentage = Math.min(
                            99,
                            5 + (
                                elapsedMicroseconds /
                                (duration * 1000000)
                            ) * 95
                        );

                        sendProgress(
                            event.sender,
                            percentage,
                            'Generating video',
                            `Rendering video: ${Math.round(percentage)}%`
                        );
                    }

                    if (
                        key === 'progress' &&
                        value === 'end'
                    ) {
                        sendProgress(
                            event.sender,
                            99,
                            'Finishing video',
                            'Finalizing MP4 video...'
                        );
                    }
                }
            });

            ffmpeg.stderr.on('data', (data) => {
                errorOutput += data.toString();

                if (errorOutput.length > 12000) {
                    errorOutput = errorOutput.slice(-12000);
                }
            });

            ffmpeg.on('error', async (error) => {
                if (finished) return;

                finished = true;

                await cleanup();

                resolve({
                    success: false,
                    error: error.message,
                    message: error.message
                });
            });

            ffmpeg.on('close', async (code) => {
                if (finished) return;

                finished = true;

                await cleanup();

                if (code === 0) {
                    try {
                        await addExportHistory(
                            outputPath,
                            {
                                duration,
                                resolution: settings.resolution,
                                fps,
                                effect: settings.effect,
                                motionSpeed
                            }
                        );

                    } catch (historyError) {
                        console.error(
                            'Could not save export history:',
                            historyError
                        );
                    }

                    sendProgress(
                        event.sender,
                        100,
                        'Completed',
                        'Video successfully generated!'
                    );

                    resolve({
                        success: true,
                        outputPath,
                        filePath: outputPath,
                        message: 'Video successfully generated.'
                    });

                } else {
                    const errorMessage = errorOutput.slice(-2000) ||
                        `FFmpeg exited with code ${code}.`;

                    resolve({
                        success: false,
                        error: errorMessage,
                        message: errorMessage
                    });
                }
            });
        });

    } catch (error) {
        if (tempImage) {
            await fs.promises.unlink(
                tempImage
            ).catch(() => {});
        }

        return {
            success: false,
            error: error.message,
            message: error.message
        };
    }
});

// ========================================
// APPLICATION STARTUP
// ========================================

app.whenReady().then(() => {
    createWindow();

    app.on('activate', () => {
        if (BrowserWindow.getAllWindows().length === 0) {
            createWindow();
        }
    });
});

app.on('window-all-closed', () => {
    if (process.platform !== 'darwin') {
        app.quit();
    }
});
