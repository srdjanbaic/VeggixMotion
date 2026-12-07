# Veggix Motion

**Turn your images into animated videos.**

Veggix Motion is a free and open-source desktop application designed to transform static images into videos using motion effects and cinematic camera movements.

Built with Electron, HTML, CSS, JavaScript and FFmpeg.

> **Development Release – Version 0.1.0**
>
> Veggix Motion is currently under active development. Features and functionality may change in future releases.

## Features

- Import images in supported formats.
- Generate videos using FFmpeg.
- Five motion effects:
  - Zoom In
  - Zoom Out
  - Pan Left
  - Pan Right
  - Cinematic
- Three motion speed settings:
  - Slow
  - Normal
  - Fast
- Preview animations before generating videos.
- Adjustable video duration.
- Multiple output resolutions.
- Configurable frame rates.
- Video generation progress indicator.
- Modern desktop interface.

## AI Image-to-Video

AI-powered image-to-video generation is planned for a future release.

The current version provides local video generation using FFmpeg. AI functionality is not yet implemented.

## Requirements

- Linux desktop environment.
- Node.js 22.12 or newer.
- npm.
- FFmpeg.
- Electron-compatible system libraries.

## Installation from Source

Clone the repository:

```bash
git clone https://github.com/srdjanbaic/VeggixMotion.git
```

Enter the project directory:

```bash
cd VeggixMotion
```

Install dependencies:

```bash
npm install
```

Start the application:

```bash
npm start
```

## FFmpeg

FFmpeg must be installed and available in your system PATH.

On Debian-based distributions:

```bash
sudo apt update
sudo apt install ffmpeg
```

Verify the installation:

```bash
ffmpeg -version
```

## Building

Build a Debian package:

```bash
npm run dist:deb
```

Build an AppImage:

```bash
npm run dist:appimage
```

Build both formats:

```bash
npm run dist:linux
```

Generated packages are placed in the `dist` directory.

## Technology Stack

- Electron
- JavaScript
- HTML5
- CSS3
- FFmpeg
- Sharp
- electron-builder

## Project Status

Veggix Motion is an independent open-source project currently in its early development stage.

Planned improvements include:

- AI-powered image-to-video generation.
- Additional animation effects.
- Improved video customization.
- Further interface improvements.
- Additional export options.

## License

Veggix Motion is released under the MIT License.

See the [LICENSE](LICENSE) file for details.

---

**Veggix Motion – Free. Open Source. Creative.**
