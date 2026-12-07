
const { app, BrowserWindow, ipcMain, dialog } = require('electron');
const path = require('path');
const fs = require('fs');
const os = require('os');
const { spawn, execFile } = require('child_process');
const sharp = require('sharp');

// ========================================
// VEGGIX MOTION - MAIN PROCESS
// ========================================

function createWindow() {
    const mainWindow = new BrowserWindow({
        width: 1440,
        height: 900,
        minWidth: 1100,
        minHeight: 700,
        backgroundColor: '#101116',
        title: 'Veggix Motion',
        autoHideMenuBar: true,

        webPreferences: {
            preload: path.join(__dirname, 'preload.js'),
            contextIsolation: true,
            nodeIntegration: false,
            sandbox: true
        }
    });

    mainWindow.loadFile(path.join(__dirname, 'src', 'index.html'));
}

// ========================================
// PROGRESS HELPER
// ========================================

function sendProgress(sender, percentage, status, message) {
    if (!sender.isDestroyed()) {
        sender.send('video-progress', {
            percentage: Math.max(0, Math.min(100, percentage)),
            status,
            message
        });
    }
}

// ========================================
// CHECK FFMPEG INSTALLATION
// ========================================

ipcMain.handle('check-ffmpeg', async () => {
    return new Promise((resolve) => {
        execFile('ffmpeg', ['-version'], (error, stdout) => {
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
        });
    });
});

// ========================================
// GENERATE MP4 VIDEO
// ========================================

ipcMain.handle('generate-video', async (event, settings) => {

    const parentWindow = BrowserWindow.fromWebContents(event.sender);

    let tempImage = null;

    try {

        // ========================================
        // VALIDATE IMAGE
        // ========================================

        if (!settings || typeof settings.imagePath !== 'string') {
            throw new Error('Invalid image selection.');
        }

        const imagePath = settings.imagePath;

        if (!fs.existsSync(imagePath)) {
            throw new Error('Selected image does not exist.');
        }

        // ========================================
        // VALIDATE VIDEO SETTINGS
        // ========================================

        const duration = Number(settings.duration);
        const fps = Number(settings.fps);

        const allowedResolutions = [
            '1280x720',
            '1920x1080',
            '2560x1440',
            '3840x2160'
        ];

        const allowedEffects = [
            'zoom-in',
            'zoom-out',
            'pan-left',
            'pan-right',
            'cinematic'
        ];

        const allowedSpeeds = [
            'slow',
            'normal',
            'fast'
        ];

        const motionSpeed = settings.motionSpeed || 'normal';

        if (![5, 10, 15, 30].includes(duration)) {
            throw new Error('Invalid video duration.');
        }

        if (![24, 30, 60].includes(fps)) {
            throw new Error('Invalid FPS value.');
        }

        if (!allowedResolutions.includes(settings.resolution)) {
            throw new Error('Invalid video resolution.');
        }

        if (!allowedEffects.includes(settings.effect)) {
            throw new Error('Invalid video effect.');
        }

        if (!allowedSpeeds.includes(motionSpeed)) {
            throw new Error('Invalid motion speed.');
        }

        const [width, height] = settings.resolution
            .split('x')
            .map(Number);

        const totalFrames = duration * fps;
        const lastFrame = totalFrames - 1;

        // ========================================
        // MOTION INTENSITY
        // ========================================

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

        // ========================================
        // SELECT OUTPUT FILE
        // ========================================

        const output = await dialog.showSaveDialog(parentWindow, {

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
        });

        if (output.canceled || !output.filePath) {
            return {
                canceled: true
            };
        }

        const outputPath = output.filePath.toLowerCase().endsWith('.mp4')
            ? output.filePath
            : output.filePath + '.mp4';

        // ========================================
        // PREPARE HIGH-RESOLUTION IMAGE
        // ========================================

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

        // ========================================
        // VIDEO EFFECTS
        // ========================================

        let zoomFilter = '';

        switch (settings.effect) {

            // ====================================
            // ZOOM IN
            // ====================================

            case 'zoom-in':

                zoomFilter =
                    `zoompan=z='min(1+${(maxZoom - 1).toFixed(4)}*on/${lastFrame},${maxZoom.toFixed(4)})'` +
                    `:x='iw/2-(iw/zoom/2)'` +
                    `:y='ih/2-(ih/zoom/2)'` +
                    `:d=1:s=${width}x${height}:fps=${fps}`;

                break;

            // ====================================
            // ZOOM OUT
            // ====================================

            case 'zoom-out':

                zoomFilter =
                    `zoompan=z='max(${maxZoom.toFixed(4)}- ${(maxZoom - 1).toFixed(4)}*on/${lastFrame},1)'` +
                    `:x='iw/2-(iw/zoom/2)'` +
                    `:y='ih/2-(ih/zoom/2)'` +
                    `:d=1:s=${width}x${height}:fps=${fps}`;

                break;

            // ====================================
            // PAN LEFT
            // ====================================

            case 'pan-left':

                zoomFilter =
                    `zoompan=z='1.5'` +
                    `:x='(iw-iw/zoom)*(${panStart.toFixed(4)}+${intensity.pan.toFixed(4)}*on/${lastFrame})'` +
                    `:y='ih/2-(ih/zoom/2)'` +
                    `:d=1:s=${width}x${height}:fps=${fps}`;

                break;

            // ====================================
            // PAN RIGHT
            // ====================================

            case 'pan-right':

                zoomFilter =
                    `zoompan=z='1.5'` +
                    `:x='(iw-iw/zoom)*(${panEnd.toFixed(4)}-${intensity.pan.toFixed(4)}*on/${lastFrame})'` +
                    `:y='ih/2-(ih/zoom/2)'` +
                    `:d=1:s=${width}x${height}:fps=${fps}`;

                break;

            // ====================================
            // CINEMATIC ZOOM
            // ====================================

            case 'cinematic':

                zoomFilter =
                    `zoompan=z='min(1+${(cinematicZoom - 1).toFixed(4)}*on/${lastFrame},${cinematicZoom.toFixed(4)})'` +
                    `:x='(iw-iw/zoom)*(0.35+${(0.15 * intensity.zoom).toFixed(4)}*on/${lastFrame})'` +
                    `:y='ih/2-(ih/zoom/2)'` +
                    `:d=1:s=${width}x${height}:fps=${fps}`;

                break;
        }

        // ========================================
        // FINAL VIDEO FILTER
        // ========================================

        const filter = [
            zoomFilter,
            'format=yuv420p'
        ].join(',');

        // ========================================
        // FFMPEG COMMAND
        // ========================================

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

            // Progress reporting
            '-progress', 'pipe:1',
            '-nostats',

            outputPath
        ];

        // ========================================
        // RUN FFMPEG
        // ========================================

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

            // ====================================
            // CLEANUP
            // ====================================

            const cleanup = async () => {

                if (tempImage) {

                    await fs.promises.unlink(tempImage).catch(() => {});

                    tempImage = null;
                }
            };

            // ====================================
            // READ FFMPEG PROGRESS
            // ====================================

            ffmpeg.stdout.on('data', (data) => {

                progressBuffer += data.toString();

                const lines = progressBuffer.split('\n');

                progressBuffer = lines.pop() || '';

                for (const line of lines) {

                    const [key, value] = line.trim().split('=');

                    if (key === 'out_time_us' || key === 'out_time_ms') {

                        const elapsedMicroseconds = Number(value);

                        if (!Number.isFinite(elapsedMicroseconds)) {
                            continue;
                        }

                        const percentage = Math.min(
                            99,
                            5 + (elapsedMicroseconds / (duration * 1000000)) * 95
                        );

                        sendProgress(
                            event.sender,
                            percentage,
                            'Generating video',
                            `Rendering video: ${Math.round(percentage)}%`
                        );
                    }

                    if (key === 'progress' && value === 'end') {

                        sendProgress(
                            event.sender,
                            99,
                            'Finishing video',
                            'Finalizing MP4 video...'
                        );
                    }
                }
            });

            // ====================================
            // READ FFMPEG ERRORS
            // ====================================

            ffmpeg.stderr.on('data', (data) => {

                errorOutput += data.toString();

                if (errorOutput.length > 12000) {
                    errorOutput = errorOutput.slice(-12000);
                }
            });

            // ====================================
            // FFMPEG ERROR
            // ====================================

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

            // ====================================
            // FFMPEG FINISHED
            // ====================================

            ffmpeg.on('close', async (code) => {

                if (finished) return;

                finished = true;

                await cleanup();

                if (code === 0) {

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

            await fs.promises.unlink(tempImage).catch(() => {});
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
