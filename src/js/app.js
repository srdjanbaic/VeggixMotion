
'use strict';

// ========================================
// VEGGIX MOTION - APPLICATION
// Version 1.1.1
// ========================================

// DOM ELEMENTS
const uploadButton = document.getElementById('uploadButton');
const imageInput = document.getElementById('imageInput');
const previewImage = document.getElementById('previewImage');
const previewCanvas = document.getElementById('previewCanvas');
const emptyPreview = document.getElementById('emptyPreview');

const previewButton = document.getElementById('previewButton');
const aiMode = document.getElementById('aiMode');
const localMode = document.getElementById('localMode');
const aiLanding = document.getElementById('aiLanding');
const localEditor = document.getElementById('localEditor');
const openFalButton = document.getElementById('openFalButton');

const durationSelect = document.getElementById('durationSelect');
const resolutionSelect = document.getElementById('resolutionSelect');
const fpsSelect = document.getElementById('fpsSelect');
const effectSelect = document.getElementById('effectSelect');
const motionSpeedSelect = document.getElementById('motionSpeedSelect');

const generateButton = document.getElementById('generateButton');
const progressContainer = document.getElementById('progressContainer');
const progressFill = document.getElementById('progressFill');
const progressPercentage = document.getElementById('progressPercentage');
const progressStatus = document.getElementById('progressStatus');
const progressMessage = document.getElementById('progressMessage');

const pageTitle = document.getElementById('pageTitle');
const pageDescription = document.getElementById('pageDescription');

const editorPage = document.getElementById('editorPage');
const projectsPage = document.getElementById('projectsPage');
const exportsPage = document.getElementById('exportsPage');
const slideshowPage = document.getElementById('slideshowPage');

const projectsList = document.getElementById('projectsList');
const projectsEmpty = document.getElementById('projectsEmpty');
const exportsList = document.getElementById('exportsList');
const exportsEmpty = document.getElementById('exportsEmpty');

const newProjectButton = document.getElementById('newProjectButton');
const projectsNewButton = document.getElementById('projectsNewButton');
const clearExportsButton = document.getElementById('clearExportsButton');

const settingsButton = document.getElementById('settingsButton');
const settingsModal = document.getElementById('settingsModal');
const closeSettingsButton = document.getElementById('closeSettingsButton');
const closeSettingsAction = document.getElementById('closeSettingsAction');
const settingsFFmpegStatus = document.getElementById('settingsFFmpegStatus');

const settingsDurationSelect = document.getElementById('settingsDurationSelect');
const settingsResolutionSelect = document.getElementById('settingsResolutionSelect');
const settingsFpsSelect = document.getElementById('settingsFpsSelect');
const settingsEffectSelect = document.getElementById('settingsEffectSelect');
const settingsSpeedSelect = document.getElementById('settingsSpeedSelect');
const saveSettingsButton = document.getElementById('saveSettingsButton');
const resetSettingsButton = document.getElementById('resetSettingsButton');

const projectNameModal = document.getElementById('projectNameModal');
const projectNameTitle = document.getElementById('projectNameTitle');
const projectNameInput = document.getElementById('projectNameInput');
const projectNameSaveButton = document.getElementById('projectNameSaveButton');
const projectNameCancelButton = document.getElementById('projectNameCancelButton');
const projectNameCancelAction = document.getElementById('projectNameCancelAction');

const engineStatusDot = document.getElementById('engineStatusDot');
const engineStatusText = document.getElementById('engineStatusText');
const footerStatus = document.getElementById('footerStatus');

// ========================================
// APPLICATION STATE
// ========================================

const DEFAULT_SETTINGS = {
    duration: '10',
    resolution: '1920x1080',
    fps: '30',
    effect: 'zoom-in',
    motionSpeed: 'normal'
};

let currentImagePath = null;
let currentImageUrl = null;
let currentProjectId = null;
let previewIsPlaying = false;
let isGenerating = false;
let ffmpegAvailable = false;
let projectNameAction = null;
let currentSettings = { ...DEFAULT_SETTINGS };
let previewAnimationTimeout = null;
let projectNameSaving = false;

// ========================================
// HELPERS
// ========================================

function setFooterStatus(message) {
    if (footerStatus) {
        footerStatus.textContent = message;
    }
}

function escapeHTML(value) {
    return String(value ?? '').replace(/[&<>"']/g, character => ({
        '&': '&amp;',
        '<': '&lt;',
        '>': '&gt;',
        '"': '&quot;',
        "'": '&#039;'
    })[character]);
}

function formatDate(value) {
    if (!value) return 'Unknown date';

    const date = new Date(value);

    if (Number.isNaN(date.getTime())) {
        return 'Unknown date';
    }

    return date.toLocaleString();
}

function getEditorSettings() {
    return {
        duration: durationSelect?.value || DEFAULT_SETTINGS.duration,
        resolution: resolutionSelect?.value || DEFAULT_SETTINGS.resolution,
        fps: fpsSelect?.value || DEFAULT_SETTINGS.fps,
        effect: effectSelect?.value || DEFAULT_SETTINGS.effect,
        motionSpeed: motionSpeedSelect?.value || DEFAULT_SETTINGS.motionSpeed
    };
}

function applyEditorSettings(settings = {}) {
    const merged = { ...DEFAULT_SETTINGS, ...settings };

    if (durationSelect) durationSelect.value = merged.duration;
    if (resolutionSelect) resolutionSelect.value = merged.resolution;
    if (fpsSelect) fpsSelect.value = merged.fps;
    if (effectSelect) effectSelect.value = merged.effect;
    if (motionSpeedSelect) motionSpeedSelect.value = merged.motionSpeed;

    currentSettings = merged;
}

function setImagePreview(imageUrl) {
    if (!previewImage || !emptyPreview) return;

    previewImage.src = imageUrl;
    previewImage.classList.remove('hidden');
    previewImage.hidden = false;
    emptyPreview.hidden = true;
}

function clearImagePreview() {
    if (previewImage) {
        previewImage.removeAttribute('src');
        previewImage.hidden = true;
    }

    if (emptyPreview) {
        emptyPreview.hidden = false;
    }

    if (currentImageUrl) {
        URL.revokeObjectURL(currentImageUrl);
        currentImageUrl = null;
    }
}

function showProgress(visible) {
    if (progressContainer) {
        progressContainer.hidden = !visible;
    }
}

function setProgress(percent, status, message) {
    const safePercent = Math.max(0, Math.min(100, Number(percent) || 0));

    if (progressFill) {
        progressFill.animate(
            [
                { width: `${progressFill.dataset.progress || 0}%` },
                { width: `${safePercent}%` }
            ],
            {
                duration: 200,
                fill: 'forwards'
            }
        );

        progressFill.dataset.progress = String(safePercent);
    }

    if (progressPercentage) {
        progressPercentage.textContent = `${Math.round(safePercent)}%`;
    }

    if (progressStatus && status) {
        progressStatus.textContent = status;
    }

    if (progressMessage && message) {
        progressMessage.textContent = message;
    }
}

// ========================================
// PAGE NAVIGATION
// ========================================

function navigateToPage(page) {
    const pages = {
        editor: {
            element: editorPage,
            title: 'Image to Video',
            description: 'Transform your images into cinematic videos.'
        },
        projects: {
            element: projectsPage,
            title: 'My Projects',
            description: 'Manage and continue working on your saved projects.'
        },
        exports: {
            element: exportsPage,
            title: 'Recent Exports',
            description: 'Browse your generated video files.'
        },
        slideshow: {
            element: slideshowPage,
            title: 'Slideshow',
            description: 'Create a slideshow from your images.'
        }
    };

    Object.values(pages).forEach(item => {
        if (item.element) {
            item.element.hidden = true;
        }
    });

    const selected = pages[page];

    if (!selected) return;

    if (selected.element) {
        selected.element.hidden = false;
    }

    if (pageTitle) pageTitle.textContent = selected.title;
    if (pageDescription) pageDescription.textContent = selected.description;

    document.querySelectorAll('.nav-item').forEach(item => {
        item.classList.toggle('active', item.dataset.page === page);
    });

    if (page === 'projects') loadProjects();
    if (page === 'exports') loadExports();

    setFooterStatus(selected.title);
}

function selectMode(mode) {
    const useAI = mode === 'ai';

    if (aiLanding) aiLanding.hidden = !useAI;
    if (localEditor) localEditor.hidden = useAI;

    if (aiMode) aiMode.classList.toggle('active', useAI);
    if (localMode) localMode.classList.toggle('active', !useAI);

    setFooterStatus(useAI ? 'AI Generation Mode' : 'Local FFmpeg Mode');
}

// ========================================
// SIDEBAR NAVIGATION
// ========================================

document.querySelectorAll('.nav-item').forEach(item => {
    item.addEventListener('click', () => {
        const page = item.dataset.page;

        if (page === 'ai') {
            navigateToPage('editor');
            selectMode('ai');
            return;
        }

        if (page === 'camera') {
            navigateToPage('editor');
            selectMode('local');

            if (effectSelect) {
                effectSelect.value = 'cinematic';
            }

            setFooterStatus('Camera Motion Mode');
            return;
        }

        navigateToPage(page);
    });
});

// ========================================
// IMAGE UPLOAD
// ========================================

if (uploadButton && imageInput) {
    uploadButton.addEventListener('click', () => {
        imageInput.click();
    });
}

if (imageInput) {
    imageInput.addEventListener('change', async event => {
        const file = event.target.files?.[0];

        if (!file) return;

        if (!file.type.startsWith('image/')) {
            alert('Please select a valid image file.');
            imageInput.value = '';
            return;
        }

        try {
            currentImagePath = window.veggixMotion.getImagePath(file);

            if (currentImageUrl) {
                URL.revokeObjectURL(currentImageUrl);
            }

            currentImageUrl = URL.createObjectURL(file);
            setImagePreview(currentImageUrl);

            currentProjectId = null;

            if (previewButton) {
                previewButton.disabled = false;
            }

            setFooterStatus(`Image loaded: ${file.name}`);
        } catch (error) {
            console.error('Image upload error:', error);
            alert('Unable to load the selected image.');
        }
    });
}

// ========================================
// PREVIEW ANIMATION
// ========================================

function stopPreview() {
    previewIsPlaying = false;

    if (previewAnimationTimeout) {
        clearTimeout(previewAnimationTimeout);
        previewAnimationTimeout = null;
    }

    if (previewCanvas) {
        previewCanvas.classList.remove(
            'animation-zoom-in',
            'animation-zoom-out',
            'animation-pan-left',
            'animation-pan-right',
            'animation-cinematic'
        );
    }

    if (previewButton) {
        previewButton.textContent = 'Preview Animation';
    }
}

function startPreview() {
    if (!currentImagePath || !previewImage || !previewCanvas) {
        alert('Please upload an image first.');
        return;
    }

    stopPreview();

    const effect = effectSelect?.value || 'zoom-in';
    const speed = motionSpeedSelect?.value || 'normal';

    const animationClasses = {
        'zoom-in': 'animation-zoom-in',
        'zoom-out': 'animation-zoom-out',
        'pan-left': 'animation-pan-left',
        'pan-right': 'animation-pan-right',
        cinematic: 'animation-cinematic'
    };

    const className = animationClasses[effect] || animationClasses['zoom-in'];

    previewCanvas.classList.add(className);
    previewIsPlaying = true;

    if (previewButton) {
        previewButton.textContent = 'Stop Preview';
    }

    const durations = {
        slow: 12000,
        normal: 8000,
        fast: 4500
    };

    previewAnimationTimeout = setTimeout(() => {
        stopPreview();
    }, durations[speed] || durations.normal);
}

if (previewButton) {
    previewButton.addEventListener('click', () => {
        if (previewIsPlaying) {
            stopPreview();
        } else {
            startPreview();
        }
    });
}

if (effectSelect) {
    effectSelect.addEventListener('change', () => {
        if (previewIsPlaying) startPreview();
    });
}

// ========================================
// MODE BUTTONS
// ========================================

if (aiMode) {
    aiMode.addEventListener('click', () => selectMode('ai'));
}

if (localMode) {
    localMode.addEventListener('click', () => selectMode('local'));
}

if (openFalButton) {
    openFalButton.addEventListener('click', () => {
        window.veggixMotion.openExternal('https://fal.ai/models');
    });
}

// ========================================
// FFMPEG STATUS
// ========================================

async function initializeFFmpeg() {
    try {
        const result = await window.veggixMotion.checkFFmpeg();

        ffmpegAvailable = Boolean(result && result.available);

        if (engineStatusDot) {
            engineStatusDot.classList.toggle('online', ffmpegAvailable);
            engineStatusDot.classList.toggle('offline', !ffmpegAvailable);
        }

        if (engineStatusText) {
            engineStatusText.textContent = ffmpegAvailable
                ? 'FFmpeg Ready'
                : 'FFmpeg Not Found';
        }

        if (settingsFFmpegStatus) {
            settingsFFmpegStatus.textContent = ffmpegAvailable
                ? 'Installed and ready'
                : 'Not detected';
        }

        if (generateButton) {
            generateButton.disabled = !ffmpegAvailable;
        }

        setFooterStatus(
            ffmpegAvailable
                ? 'FFmpeg is ready'
                : 'FFmpeg was not detected'
        );

        return ffmpegAvailable;
    } catch (error) {
        console.error('FFmpeg check failed:', error);

        ffmpegAvailable = false;

        if (engineStatusText) {
            engineStatusText.textContent = 'FFmpeg Error';
        }

        if (settingsFFmpegStatus) {
            settingsFFmpegStatus.textContent = 'Unable to check FFmpeg';
        }

        if (generateButton) {
            generateButton.disabled = true;
        }

        return false;
    }
}

// ========================================
// VIDEO GENERATION
// ========================================

if (generateButton) {
    generateButton.addEventListener('click', async () => {
        if (isGenerating) return;

        if (!currentImagePath) {
            alert('Please upload an image first.');
            return;
        }

        if (!ffmpegAvailable) {
            alert('FFmpeg was not found. Please install FFmpeg first.');
            return;
        }

        stopPreview();

        isGenerating = true;
        generateButton.disabled = true;

        showProgress(true);
        setProgress(0, 'Preparing video...', 'Starting FFmpeg');

        try {
            const settings = {
                ...getEditorSettings(),
                imagePath: currentImagePath
            };

            const result = await window.veggixMotion.generateVideo(settings);

            if (!result || !result.success) {
                throw new Error(result?.message || 'Video generation failed.');
            }

            setProgress(100, 'Completed', 'Your video has been exported.');

            setFooterStatus('Video export completed successfully.');

            alert(`Video created successfully!\n\n${result.outputPath}`);

            await loadExports();
        } catch (error) {
            console.error('Video generation failed:', error);

            setProgress(0, 'Generation failed', error.message || 'Unknown error');

            alert(`Video generation failed:\n${error.message || error}`);
        } finally {
            isGenerating = false;
            generateButton.disabled = !ffmpegAvailable;
        }
    });
}

if (window.veggixMotion?.onVideoProgress) {
    window.veggixMotion.onVideoProgress(progress => {
        if (!progress) return;

        const percent = Number(progress.percent) || 0;

        setProgress(
            percent,
            progress.status || 'Generating video...',
            progress.message || 'Please wait while your video is being created.'
        );
    });
}

// ========================================
// PROJECT NAME MODAL
// ========================================

function openProjectNameModal(title, initialValue, callback) {
    if (typeof callback !== 'function') {
        console.error('Project name modal: callback is not a function.');
        alert('Unable to open project name dialog.');
        return;
    }

    if (!projectNameModal || !projectNameInput) {
        const name = prompt(title, initialValue || '');

        if (name && name.trim()) {
            Promise.resolve(callback(name.trim())).catch(error => {
                console.error('Project name action failed:', error);
                alert(`Operation failed:\n${error.message || error}`);
            });
        }

        return;
    }

    projectNameAction = callback;
    projectNameSaving = false;

    if (projectNameTitle) {
        projectNameTitle.textContent = title;
    }

    projectNameInput.value = initialValue || '';
    projectNameModal.hidden = false;

    if (projectNameSaveButton) {
        projectNameSaveButton.disabled = false;
    }

    projectNameInput.focus();
    projectNameInput.select();
}

function closeProjectNameModal() {
    if (projectNameModal) {
        projectNameModal.hidden = true;
    }

    projectNameAction = null;
    projectNameSaving = false;

    if (projectNameSaveButton) {
        projectNameSaveButton.disabled = false;
    }
}

async function submitProjectName() {
    if (projectNameSaving) return;

    const name = projectNameInput?.value.trim();

    if (!name) {
        alert('Please enter a project name.');
        projectNameInput?.focus();
        return;
    }

    if (typeof projectNameAction !== 'function') {
        console.error('Project name action is missing.');

        alert(
            'Unable to continue because the project action was not initialized. Please close the dialog and try again.'
        );

        return;
    }

    const action = projectNameAction;

    projectNameSaving = true;

    if (projectNameSaveButton) {
        projectNameSaveButton.disabled = true;
        projectNameSaveButton.textContent = 'Saving...';
    }

    try {
        await action(name);

        closeProjectNameModal();
    } catch (error) {
        console.error('Project name action failed:', error);

        alert(`Unable to complete operation:\n${error.message || error}`);

        projectNameSaving = false;

        if (projectNameSaveButton) {
            projectNameSaveButton.disabled = false;
            projectNameSaveButton.textContent = 'Save';
        }
    }
}

if (projectNameCancelButton) {
    projectNameCancelButton.addEventListener('click', closeProjectNameModal);
}

if (projectNameCancelAction) {
    projectNameCancelAction.addEventListener('click', closeProjectNameModal);
}

if (projectNameSaveButton) {
    projectNameSaveButton.addEventListener('click', event => {
        event.preventDefault();
        event.stopPropagation();

        console.log('Veggix Motion: Project Name Save clicked.');

        submitProjectName();
    });
} else {
    console.error('Project Name Save button was not found in HTML.');
}

if (projectNameInput) {
    projectNameInput.addEventListener('keydown', event => {
        if (event.key === 'Enter') {
            event.preventDefault();
            submitProjectName();
        }

        if (event.key === 'Escape') {
            event.preventDefault();
            closeProjectNameModal();
        }
    });
}

// ========================================
// SAVE PROJECT
// ========================================

async function saveCurrentProject() {
    if (!currentImagePath) {
        alert('Please upload an image before saving your project.');
        return;
    }

    let existingName = '';

    if (currentProjectId) {
        try {
            const projects = await window.veggixMotion.getProjects();

            existingName = projects.find(
                project => project.id === currentProjectId
            )?.name || '';
        } catch (error) {
            console.error('Unable to read current project:', error);
        }
    }

    openProjectNameModal(
        currentProjectId ? 'Save Project' : 'New Project',
        existingName,
        async name => {
            const result = await window.veggixMotion.saveProject({
                id: currentProjectId,
                name,
                imagePath: currentImagePath,
                settings: getEditorSettings()
            });

            if (!result || !result.success || !result.project) {
                throw new Error(result?.message || 'Unable to save project.');
            }

            currentProjectId = result.project.id;

            setFooterStatus(`Project saved: ${name}`);

            await loadProjects();

            alert('Project saved successfully.');
        }
    );
}

const saveProjectButton = document.getElementById('saveProjectButton');

if (saveProjectButton) {
    saveProjectButton.addEventListener('click', saveCurrentProject);
}

// ========================================
// NEW PROJECT
// ========================================

function createNewProject() {
    if (isGenerating) {
        alert('Please wait until video generation is complete.');
        return;
    }

    const hasContent = Boolean(currentImagePath || currentProjectId);

    if (hasContent && !confirm('Start a new project? Unsaved changes may be lost.')) {
        return;
    }

    stopPreview();

    currentImagePath = null;
    currentProjectId = null;

    clearImagePreview();

    if (imageInput) imageInput.value = '';

    applyEditorSettings(currentSettings);

    if (previewButton) {
        previewButton.disabled = true;
    }

    showProgress(false);

    navigateToPage('editor');
    selectMode('local');

    setFooterStatus('New project');
}

if (newProjectButton) {
    newProjectButton.addEventListener('click', createNewProject);
}

if (projectsNewButton) {
    projectsNewButton.addEventListener('click', createNewProject);
}

// ========================================
// LOAD PROJECTS
// ========================================

async function loadProjects() {
    if (!projectsList) return;

    try {
        const projects = await window.veggixMotion.getProjects();

        projectsList.innerHTML = '';

        if (!Array.isArray(projects) || projects.length === 0) {
            if (projectsEmpty) projectsEmpty.hidden = false;
            return;
        }

        if (projectsEmpty) projectsEmpty.hidden = true;

        projects.forEach(project => {
            const card = document.createElement('article');
            card.className = 'list-card project-card';

            const thumbnail = document.createElement('div');
            thumbnail.className = 'project-thumbnail';

            if (project.thumbnailData) {
                const image = document.createElement('img');
                image.src = project.thumbnailData;
                image.alt = `${project.name} thumbnail`;
                thumbnail.appendChild(image);
            } else {
                thumbnail.textContent = '🎬';
                thumbnail.classList.add('project-thumbnail-empty');
            }

            const info = document.createElement('div');
            info.className = 'list-card-info';

            const name = document.createElement('h3');
            name.textContent = project.name || 'Untitled Project';

            const date = document.createElement('p');
            date.textContent = `Updated: ${formatDate(project.updatedAt || project.createdAt)}`;

            info.append(name, date);

            const actions = document.createElement('div');
            actions.className = 'list-card-actions';

            const openButton = createActionButton('Open', 'open');
            const renameButton = createActionButton('Rename', 'rename');
            const deleteButton = createActionButton('Delete', 'delete');

            openButton.addEventListener('click', () => openProject(project));
            renameButton.addEventListener('click', () => renameProject(project));
            deleteButton.addEventListener('click', () => deleteProject(project));

            actions.append(openButton, renameButton, deleteButton);
            card.append(thumbnail, info, actions);

            projectsList.appendChild(card);
        });
    } catch (error) {
        console.error('Unable to load projects:', error);
        setFooterStatus('Unable to load projects');
    }
}

function createActionButton(label, action) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = `list-action ${action}`;
    button.textContent = label;
    return button;
}

// ========================================
// OPEN PROJECT
// ========================================

async function openProject(project) {
    if (!project?.imagePath) {
        alert('This project does not contain an image path.');
        return;
    }

    try {
        const imageData = await window.veggixMotion.loadImageData(project.imagePath);

        if (!imageData) {
            throw new Error('Unable to read the project image.');
        }

        stopPreview();

        currentImagePath = project.imagePath;
        currentProjectId = project.id;

        if (currentImageUrl) {
            URL.revokeObjectURL(currentImageUrl);
            currentImageUrl = null;
        }

        setImagePreview(imageData);

        if (previewButton) {
            previewButton.disabled = false;
        }

        applyEditorSettings(project.settings || DEFAULT_SETTINGS);

        navigateToPage('editor');
        selectMode('local');

        setFooterStatus(`Project opened: ${project.name}`);
    } catch (error) {
        console.error('Open project failed:', error);
        alert(`Unable to open project:\n${error.message}`);
    }
}

// ========================================
// RENAME PROJECT
// ========================================

async function renameProject(project) {
    openProjectNameModal(
        'Rename Project',
        project.name,
        async name => {
            const result = await window.veggixMotion.renameProject(
                project.id,
                name
            );

            if (!result || !result.success) {
                throw new Error(result?.message || 'Rename failed.');
            }

            await loadProjects();

            setFooterStatus(`Project renamed: ${name}`);
        }
    );
}

// ========================================
// DELETE PROJECT
// ========================================

async function deleteProject(project) {
    if (!confirm(`Delete project "${project.name}"?`)) {
        return;
    }

    try {
        const result = await window.veggixMotion.deleteProject(project.id);

        if (!result || !result.success) {
            throw new Error(result?.message || 'Delete failed.');
        }

        if (currentProjectId === project.id) {
            currentProjectId = null;
        }

        await loadProjects();

        setFooterStatus('Project deleted');
    } catch (error) {
        console.error('Delete project failed:', error);
        alert(`Unable to delete project:\n${error.message}`);
    }
}

// ========================================
// LOAD EXPORT HISTORY
// ========================================

async function loadExports() {
    if (!exportsList) return;

    try {
        const exports = await window.veggixMotion.getRecentExports();

        exportsList.innerHTML = '';

        if (!Array.isArray(exports) || exports.length === 0) {
            if (exportsEmpty) exportsEmpty.hidden = false;
            if (clearExportsButton) clearExportsButton.disabled = true;
            return;
        }

        if (exportsEmpty) exportsEmpty.hidden = true;
        if (clearExportsButton) clearExportsButton.disabled = false;

        exports.forEach(item => {
            const card = document.createElement('article');
            card.className = 'list-card export-card';

            const icon = document.createElement('div');
            icon.className = 'list-card-icon';
            icon.textContent = '🎞️';

            const info = document.createElement('div');
            info.className = 'list-card-info';

            const name = document.createElement('h3');
            name.textContent = item.name || 'Video Export';

            const details = document.createElement('p');
            details.textContent = [
                item.resolution,
                item.duration ? `${item.duration}s` : '',
                formatDate(item.createdAt)
            ].filter(Boolean).join(' • ');

            info.append(name, details);

            const actions = document.createElement('div');
            actions.className = 'list-card-actions';

            const openButton = createActionButton('Open', 'open');
            const folderButton = createActionButton('Show in Folder', 'show');
            const deleteButton = createActionButton('Delete', 'delete');

            openButton.addEventListener('click', async () => {
                try {
                    await window.veggixMotion.openLocalFile(item.path);
                } catch (error) {
                    alert(`Unable to open video:\n${error.message}`);
                }
            });

            folderButton.addEventListener('click', async () => {
                try {
                    await window.veggixMotion.showInFolder(item.path);
                } catch (error) {
                    alert(`Unable to show file:\n${error.message}`);
                }
            });

            deleteButton.addEventListener('click', () => deleteExport(item));

            actions.append(openButton, folderButton, deleteButton);
            card.append(icon, info, actions);

            exportsList.appendChild(card);
        });
    } catch (error) {
        console.error('Unable to load exports:', error);
        setFooterStatus('Unable to load export history');
    }
}

// ========================================
// DELETE SINGLE EXPORT HISTORY ENTRY
// ========================================

async function deleteExport(item) {
    if (!confirm(`Remove "${item.name}" from export history?\n\nThe video file itself will not be deleted.`)) {
        return;
    }

    try {
        const result = await window.veggixMotion.deleteExport(item.id);

        if (!result || !result.success) {
            throw new Error(result?.message || 'Unable to remove export.');
        }

        await loadExports();
        setFooterStatus('Export removed from history');
    } catch (error) {
        console.error('Delete export failed:', error);
        alert(`Unable to remove export:\n${error.message}`);
    }
}

// ========================================
// CLEAR EXPORT HISTORY
// ========================================

if (clearExportsButton) {
    clearExportsButton.addEventListener('click', async () => {
        if (!confirm(
            'Clear the entire export history?\n\nYour exported video files will not be deleted.'
        )) {
            return;
        }

        try {
            const result = await window.veggixMotion.clearExportHistory();

            if (!result || !result.success) {
                throw new Error(result?.message || 'Unable to clear history.');
            }

            await loadExports();
            setFooterStatus('Export history cleared');
        } catch (error) {
            console.error('Clear export history failed:', error);
            alert(`Unable to clear export history:\n${error.message}`);
        }
    });
}

// ========================================
// SETTINGS MODAL
// ========================================

function openSettings() {
    if (!settingsModal) return;

    settingsModal.hidden = false;

    if (settingsFFmpegStatus) {
        settingsFFmpegStatus.textContent = ffmpegAvailable
            ? 'Installed and ready'
            : 'Not detected';
    }

    loadSettingsIntoModal();
}

function closeSettings() {
    if (settingsModal) {
        settingsModal.hidden = true;
    }
}

async function loadSettingsIntoModal() {
    try {
        const settings = await window.veggixMotion.getAppSettings();

        currentSettings = { ...DEFAULT_SETTINGS, ...settings };

        if (settingsDurationSelect) {
            settingsDurationSelect.value = currentSettings.duration;
        }

        if (settingsResolutionSelect) {
            settingsResolutionSelect.value = currentSettings.resolution;
        }

        if (settingsFpsSelect) {
            settingsFpsSelect.value = currentSettings.fps;
        }

        if (settingsEffectSelect) {
            settingsEffectSelect.value = currentSettings.effect;
        }

        if (settingsSpeedSelect) {
            settingsSpeedSelect.value = currentSettings.motionSpeed;
        }
    } catch (error) {
        console.error('Unable to load settings:', error);
    }
}

function getSettingsFromModal() {
    return {
        duration: settingsDurationSelect?.value || DEFAULT_SETTINGS.duration,
        resolution: settingsResolutionSelect?.value || DEFAULT_SETTINGS.resolution,
        fps: settingsFpsSelect?.value || DEFAULT_SETTINGS.fps,
        effect: settingsEffectSelect?.value || DEFAULT_SETTINGS.effect,
        motionSpeed: settingsSpeedSelect?.value || DEFAULT_SETTINGS.motionSpeed
    };
}

async function saveSettings() {
    const settings = getSettingsFromModal();

    try {
        const result = await window.veggixMotion.saveAppSettings(settings);

        if (!result || !result.success) {
            throw new Error(result?.message || 'Unable to save settings.');
        }

        currentSettings = { ...DEFAULT_SETTINGS, ...settings };
        applyEditorSettings(currentSettings);

        closeSettings();
        setFooterStatus('Settings saved');

        alert('Settings saved successfully.');
    } catch (error) {
        console.error('Save settings failed:', error);
        alert(`Unable to save settings:\n${error.message}`);
    }
}

async function resetSettings() {
    if (!confirm('Restore the default application settings?')) {
        return;
    }

    if (settingsDurationSelect) {
        settingsDurationSelect.value = DEFAULT_SETTINGS.duration;
    }

    if (settingsResolutionSelect) {
        settingsResolutionSelect.value = DEFAULT_SETTINGS.resolution;
    }

    if (settingsFpsSelect) {
        settingsFpsSelect.value = DEFAULT_SETTINGS.fps;
    }

    if (settingsEffectSelect) {
        settingsEffectSelect.value = DEFAULT_SETTINGS.effect;
    }

    if (settingsSpeedSelect) {
        settingsSpeedSelect.value = DEFAULT_SETTINGS.motionSpeed;
    }

    await saveSettings();
}

if (settingsButton) {
    settingsButton.addEventListener('click', openSettings);
}

if (closeSettingsButton) {
    closeSettingsButton.addEventListener('click', closeSettings);
}

if (closeSettingsAction) {
    closeSettingsAction.addEventListener('click', closeSettings);
}

if (saveSettingsButton) {
    saveSettingsButton.addEventListener('click', saveSettings);
}

if (resetSettingsButton) {
    resetSettingsButton.addEventListener('click', resetSettings);
}

if (settingsModal) {
    settingsModal.addEventListener('click', event => {
        if (event.target === settingsModal) {
            closeSettings();
        }
    });
}

if (projectNameModal) {
    projectNameModal.addEventListener('click', event => {
        if (event.target === projectNameModal) {
            closeProjectNameModal();
        }
    });
}

// ========================================
// INITIALIZATION
// ========================================

async function initializeApp() {
    applyEditorSettings(DEFAULT_SETTINGS);

    try {
        const savedSettings = await window.veggixMotion.getAppSettings();

        currentSettings = {
            ...DEFAULT_SETTINGS,
            ...(savedSettings || {})
        };

        applyEditorSettings(currentSettings);
    } catch (error) {
        console.error('Unable to load saved application settings:', error);
    }

    await initializeFFmpeg();

    await loadProjects();
    await loadExports();

    navigateToPage('editor');
    selectMode('local');

    if (previewButton) {
        previewButton.disabled = true;
    }

    showProgress(false);

    setFooterStatus('Veggix Motion is ready');
}

initializeApp();
