
'use strict';

// ==========================================
// VEGGIX MOTION - APPLICATION CONTROLS
// ==========================================

const uploadButton = document.getElementById('uploadButton');
const imageInput = document.getElementById('imageInput');
const previewImage = document.getElementById('previewImage');

const aiMode = document.getElementById('aiMode');
const localMode = document.getElementById('localMode');

const generateButton = document.getElementById('generateButton');
const previewButton = document.getElementById('previewButton');
const motionSpeedSelect = document.getElementById('motionSpeedSelect');

const progressContainer = document.getElementById('progressContainer');
const progressStatus = document.getElementById('progressStatus');
const progressPercentage = document.getElementById('progressPercentage');
const progressFill = document.getElementById('progressFill');
const progressMessage = document.getElementById('progressMessage');

let selectedImage = null;
let selectedImagePath = null;
let generationMode = 'ai';
let previewPlaying = false;
let removeProgressListener = null;

const effectClasses = [
    'effect-zoom-in',
    'effect-zoom-out',
    'effect-pan-left',
    'effect-pan-right',
    'effect-cinematic'
];

// ==========================================
// FFMPEG CHECK
// ==========================================

async function initializeFFmpeg() {
    try {
        const result = await window.veggixMotion.checkFFmpeg();

        if (result && result.available) {
            console.log('FFmpeg is available.');
        } else {
            console.warn('FFmpeg was not detected.');
            alert('FFmpeg nije pronađen. Instaliraj FFmpeg pre generisanja videa.');
        }
    } catch (error) {
        console.error('FFmpeg check failed:', error);
    }
}

// ==========================================
// PREVIEW ANIMATION
// ==========================================

function stopPreview() {
    previewPlaying = false;

    previewImage.classList.remove('preview-animating');
    previewImage.classList.remove(...effectClasses);

    previewButton.textContent = '▶ Preview Animation';
}

function startPreview() {
    if (!selectedImage) {
        return;
    }

    const effect = document.getElementById('effectSelect').value;
    const speed = motionSpeedSelect.value;

    stopPreview();

    if (!effectClasses.includes(`effect-${effect}`)) {
        alert('Izabrani efekat nije podržan.');
        return;
    }

    const speedSettings = {
        slow: {
            scale: '1.25',
            pan: '10%',
            cinematicScale: '1.16',
            cinematicPan: '-4%'
        },
        normal: {
            scale: '1.5',
            pan: '20%',
            cinematicScale: '1.35',
            cinematicPan: '-8%'
        },
        fast: {
            scale: '1.75',
            pan: '30%',
            cinematicScale: '1.47',
            cinematicPan: '-12%'
        }
    };

    const settings = speedSettings[speed] || speedSettings.normal;
    const duration = document.getElementById('durationSelect').value;

    previewImage.style.setProperty('--motion-duration', `${duration}s`);
    previewImage.style.setProperty('--motion-scale', settings.scale);
    previewImage.style.setProperty('--motion-pan', settings.pan);
    previewImage.style.setProperty('--motion-cinematic-scale', settings.cinematicScale);
    previewImage.style.setProperty('--motion-cinematic-pan', settings.cinematicPan);

    void previewImage.offsetWidth;

    previewImage.classList.add('preview-animating');
    previewImage.classList.add(`effect-${effect}`);

    previewPlaying = true;
    previewButton.textContent = '■ Stop Animation';
}

previewButton.addEventListener('click', () => {
    if (previewPlaying) {
        stopPreview();
    } else {
        startPreview();
    }
});

document.getElementById('effectSelect').addEventListener('change', () => {
    if (previewPlaying) {
        startPreview();
    }
});

motionSpeedSelect.addEventListener('change', () => {
    if (previewPlaying) {
        startPreview();
    }
});

document.getElementById('durationSelect').addEventListener('change', () => {
    if (previewPlaying) {
        startPreview();
    }
});

// ==========================================
// IMAGE UPLOAD
// ==========================================

uploadButton.addEventListener('click', () => {
    imageInput.click();
});

imageInput.addEventListener('change', async (event) => {
    const file = event.target.files[0];

    if (!file) {
        return;
    }

    if (!file.type.startsWith('image/')) {
        alert('Izaberi validnu sliku.');
        imageInput.value = '';
        return;
    }

    stopPreview();

    if (selectedImage) {
        URL.revokeObjectURL(selectedImage);
    }

    selectedImagePath = window.veggixMotion.getImagePath(file);
    selectedImage = URL.createObjectURL(file);

    previewImage.src = selectedImage;
    previewImage.hidden = false;

    const emptyPreview = document.querySelector('.empty-preview');

    if (emptyPreview) {
        emptyPreview.style.display = 'none';
    }

    previewButton.disabled = false;

    console.log('Image loaded:', selectedImagePath);
});

// ==========================================
// GENERATION MODE
// ==========================================

function selectMode(mode) {
    generationMode = mode;

    aiMode.classList.toggle('active', mode === 'ai');
    aiMode.classList.toggle('selected', mode === 'ai');

    localMode.classList.toggle('active', mode === 'local');
    localMode.classList.toggle('selected', mode === 'local');
}

aiMode.addEventListener('click', () => {
    selectMode('ai');
});

localMode.addEventListener('click', () => {
    selectMode('local');
});

// ==========================================
// VIDEO SETTINGS
// ==========================================

function getVideoSettings() {
    return {
        duration: Number(document.getElementById('durationSelect').value),
        resolution: document.getElementById('resolutionSelect').value,
        fps: Number(document.getElementById('fpsSelect').value),
        effect: document.getElementById('effectSelect').value,
        motionSpeed: motionSpeedSelect.value,
        prompt: document.getElementById('promptInput').value.trim()
    };
}

// ==========================================
// VIDEO PROGRESS
// ==========================================

function updateProgress(data) {
    if (!data) {
        return;
    }

    const percentage = Math.max(
        0,
        Math.min(100, Number(data.percentage) || 0)
    );

    progressContainer.classList.add('visible');

    progressFill.style.width = `${percentage}%`;
    progressPercentage.textContent = `${Math.round(percentage)}%`;

    if (data.status) {
        progressStatus.textContent = data.status;
    }

    if (data.message) {
        progressMessage.textContent = data.message;
    }
}

function resetProgress() {
    progressContainer.classList.add('visible');

    progressFill.style.width = '0%';
    progressPercentage.textContent = '0%';
    progressStatus.textContent = 'Preparing video...';
    progressMessage.textContent = 'Molimo sačekaj dok se video generiše.';
}

// ==========================================
// GENERATE VIDEO
// ==========================================

generateButton.addEventListener('click', async () => {
    if (!selectedImagePath) {
        alert('Prvo izaberi sliku.');
        return;
    }

    if (generationMode === 'ai') {
        alert('AI generisanje će biti dodato u budućoj verziji. Za sada izaberi Local Mode.');
        return;
    }

    const settings = {
        ...getVideoSettings(),
        imagePath: selectedImagePath
    };

    generateButton.disabled = true;
    generateButton.textContent = 'Generating video...';

    resetProgress();

    if (removeProgressListener) {
        removeProgressListener();
        removeProgressListener = null;
    }

    if (typeof window.veggixMotion.onVideoProgress === 'function') {
        removeProgressListener = window.veggixMotion.onVideoProgress(updateProgress);
    }

    try {
        const result = await window.veggixMotion.generateVideo(settings);

        if (result && result.cancelled) {
            progressStatus.textContent = 'Cancelled';
            progressMessage.textContent = 'Generisanje videa je otkazano.';
            alert('Generisanje videa je otkazano.');
        } else if (result && result.success) {
            updateProgress({
                percentage: 100,
                status: 'Completed',
                message: 'Video je uspešno generisan!'
            });

            alert(`Video je uspešno generisan!\n\n${result.filePath || ''}`);
        } else {
            const errorMessage = result?.error || 'Nepoznata greška.';

            progressStatus.textContent = 'Error';
            progressMessage.textContent = errorMessage;

            alert(`Greška prilikom generisanja videa:\n${errorMessage}`);
        }
    } catch (error) {
        console.error('Video generation error:', error);

        progressStatus.textContent = 'Error';
        progressMessage.textContent = error.message;

        alert(`Greška:\n${error.message}`);
    } finally {
        if (removeProgressListener) {
            removeProgressListener();
            removeProgressListener = null;
        }

        generateButton.disabled = false;
        generateButton.textContent = 'Generate Video';
    }
});

// ==========================================
// INITIALIZATION
// ==========================================

previewButton.disabled = true;

initializeFFmpeg();

console.log('Veggix Motion initialized successfully.');
