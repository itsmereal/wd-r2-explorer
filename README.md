# WD R2 Explorer

A Chrome extension for browsing and managing Cloudflare R2 bucket files directly from your browser's side panel.

![Chrome Extension](https://img.shields.io/badge/Chrome-Extension-green) ![Manifest V3](https://img.shields.io/badge/Manifest-V3-blue)

## Features

- Browse files and folders in your R2 buckets
- Upload files (drag & drop supported)
- Download files
- Import files from URL directly to R2
- Create folders
- Rename and delete files/folders
- Copy public URLs
- Search files
- Multi-bucket support
- Dark/Light theme toggle
- Persistent side panel (stays open while browsing)

## Installation

### From Source

1. Clone or download this repository
2. Open Chrome and navigate to `chrome://extensions/`
3. Enable "Developer mode" in the top right corner
4. Click "Load unpacked" and select the extension folder
5. The extension icon will appear in your toolbar

### Setup

1. Click the extension icon to open the side panel
2. Click the settings icon (gear) or the "+" button to add a bucket
3. Enter your R2 credentials:
   - **Display Name**: A friendly name for this bucket
   - **Account ID**: Your Cloudflare account ID
   - **Bucket Name**: The name of your R2 bucket
   - **Access Key ID**: R2 API token access key
   - **Secret Access Key**: R2 API token secret key
   - **Public URL** (optional): Custom domain for public file access

## Getting R2 API Credentials

1. Go to your [Cloudflare R2 dashboard](https://dash.cloudflare.com/?to=/:account/r2/api-tokens)
2. Click "Manage R2 API Tokens"
3. Click "Create API token"
4. Give it a name and select `Object Read & Write` permission
5. Select the bucket(s) to grant access to
6. Copy the Access Key ID and Secret Access Key

## Usage

### Browsing Files

- Click on folders to navigate into them
- Use the breadcrumb navigation to go back
- Click the refresh button to reload the current directory

### Uploading Files

- Click the upload button in the toolbar, or
- Drag and drop files directly into the side panel

### Import from URL

Download files from any public URL directly to your R2 bucket:

1. Click the link icon in the toolbar
2. Enter the source URL
3. Optionally specify a custom filename
4. Click "Import"

**Two import methods are available:**

- **Browser-based** (default): Downloads the file to your browser, then uploads to R2. Works without additional setup but uses more bandwidth.
- **Worker-based** (recommended): Streams directly from source to R2 server-side. Faster and more efficient for large files. Requires deploying the included Cloudflare Worker.

### File Actions

Right-click on any file or folder to:
- Download (files only)
- Copy URL (if public URL is configured)
- Rename
- Delete

### Keyboard Shortcuts

- `Escape` - Close modals/context menus
- `Enter` - Confirm modal actions

### Multiple Buckets

- Use the dropdown in the header to switch between buckets
- Click the "+" button or go to Settings to manage buckets
- Each bucket has its own credentials and can be from different accounts

### Theme

Click the sun/moon icon in the header to toggle between dark and light mode. Your preference is saved automatically.

## Permissions

This extension requires the following permissions:

- `storage` - Save bucket configurations and preferences locally
- `sidePanel` - Display the file explorer in Chrome's side panel
- Host permissions for `*.r2.cloudflarestorage.com` - Connect to R2 API
- Host permissions for `http://*/*` and `https://*/*` - Import files from external URLs

## Privacy

- All credentials are stored locally in your browser using Chrome's storage API
- No data is sent to any third-party servers
- The extension only communicates with Cloudflare R2 endpoints

## URL Import Worker Setup (Optional)

For faster, more efficient URL imports, deploy the included Cloudflare Worker. The Worker receives R2 credentials from the extension, so you only need to deploy it once - it works with any bucket on any computer.

### Prerequisites

- [Node.js](https://nodejs.org/) installed
- Cloudflare account

### Quick Setup

Run the setup script - it handles everything automatically:

```bash
cd worker
npm run setup
```

The script will:
1. Install dependencies
2. Log you into Cloudflare (if needed)
3. Generate a secure auth token
4. Deploy the Worker
5. Display the Worker URL and Auth Token to copy into the extension

### Manual Setup

If you prefer to set up manually:

1. Navigate to the worker directory:
   ```bash
   cd worker
   npm install
   ```

2. Login to Cloudflare:
   ```bash
   wrangler login
   ```

3. (Optional) Generate and set an auth token in `wrangler.toml`:
   ```bash
   # Generate token
   openssl rand -hex 32
   ```
   ```toml
   [vars]
   AUTH_TOKEN = "your-generated-token"
   ```

4. Deploy the Worker:
   ```bash
   npm run deploy
   ```

5. Copy the Worker URL and Auth Token into the extension settings

## Development

### Project Structure

```
wd-r2-explorer/
├── manifest.json        # Extension configuration
├── background.js        # Service worker for side panel
├── sidepanel.html       # Main UI
├── sidepanel.js         # Side panel controller
├── styles.css           # Styles with dark/light themes
├── r2-client.js         # R2 API client with AWS Sig V4
├── options.html         # Settings page
├── options.js           # Settings controller
├── icons/               # Extension icons
└── worker/              # Cloudflare Worker for URL imports
    ├── src/index.js     # Worker code
    ├── wrangler.toml    # Worker configuration
    └── package.json     # Worker dependencies
```

### Building Icons

The extension uses PNG icons generated from the SVG source:

```bash
# On macOS, generate PNGs from SVG
qlmanage -t -s 128 -o icons/ icons/icon.svg
sips -z 16 16 icons/icon.svg.png --out icons/icon16.png
sips -z 48 48 icons/icon.svg.png --out icons/icon48.png
sips -z 128 128 icons/icon.svg.png --out icons/icon128.png
```

## License

MIT License

## Contributing

Contributions are welcome! Please feel free to submit a Pull Request.
