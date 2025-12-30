/**
 * R2 Explorer - Side Panel UI Controller
 */

class R2Explorer {
  constructor() {
    this.client = new R2Client();
    this.currentPath = '';
    this.items = [];
    this.selectedItem = null;
    this.searchQuery = '';

    this.initElements();
    this.bindEvents();
    this.init();
  }

  initElements() {
    // Theme toggle
    this.themeToggleBtn = document.getElementById('themeToggleBtn');

    // Bucket selector
    this.bucketSelect = document.getElementById('bucketSelect');
    this.addBucketBtn = document.getElementById('addBucketBtn');

    // Status
    this.connectionStatus = document.getElementById('connectionStatus');
    this.statusIndicator = this.connectionStatus.querySelector('.status-indicator');
    this.statusText = this.connectionStatus.querySelector('.status-text');

    // Containers
    this.fileList = document.getElementById('fileList');
    this.emptyState = document.getElementById('emptyState');
    this.loadingState = document.getElementById('loadingState');
    this.setupState = document.getElementById('setupState');

    // Breadcrumb
    this.breadcrumb = document.getElementById('breadcrumb');

    // Buttons
    this.settingsBtn = document.getElementById('settingsBtn');
    this.refreshBtn = document.getElementById('refreshBtn');
    this.newFolderBtn = document.getElementById('newFolderBtn');
    this.uploadBtn = document.getElementById('uploadBtn');
    this.openSettingsBtn = document.getElementById('openSettingsBtn');

    // Search
    this.searchInput = document.getElementById('searchInput');

    // File input
    this.fileInput = document.getElementById('fileInput');

    // Context menu
    this.contextMenu = document.getElementById('contextMenu');

    // Upload progress
    this.uploadProgress = document.getElementById('uploadProgress');
    this.uploadProgressFill = document.getElementById('uploadProgressFill');
    this.uploadProgressText = document.getElementById('uploadProgressText');
    this.closeUploadProgress = document.getElementById('closeUploadProgress');

    // Toast container
    this.toastContainer = document.getElementById('toastContainer');

    // Modal
    this.modalOverlay = document.getElementById('modalOverlay');
    this.modalTitle = document.getElementById('modalTitle');
    this.modalInput = document.getElementById('modalInput');
    this.modalConfirm = document.getElementById('modalConfirm');
    this.modalCancel = document.getElementById('modalCancel');
    this.closeModal = document.getElementById('closeModal');

    // Delete modal
    this.deleteModalOverlay = document.getElementById('deleteModalOverlay');
    this.deleteModalText = document.getElementById('deleteModalText');
    this.deleteModalConfirm = document.getElementById('deleteModalConfirm');
    this.deleteModalCancel = document.getElementById('deleteModalCancel');
    this.closeDeleteModal = document.getElementById('closeDeleteModal');

    // Import URL modal
    this.importUrlBtn = document.getElementById('importUrlBtn');
    this.importUrlModalOverlay = document.getElementById('importUrlModalOverlay');
    this.importUrlInput = document.getElementById('importUrlInput');
    this.importFileNameInput = document.getElementById('importFileNameInput');
    this.importStatus = document.getElementById('importStatus');
    this.importStatusText = document.getElementById('importStatusText');
    this.importStatusSize = document.getElementById('importStatusSize');
    this.importUrlConfirm = document.getElementById('importUrlConfirm');
    this.importUrlCancel = document.getElementById('importUrlCancel');
    this.closeImportUrlModal = document.getElementById('closeImportUrlModal');
  }

  bindEvents() {
    // Theme toggle
    this.themeToggleBtn.addEventListener('click', () => this.toggleTheme());

    // Bucket selector
    this.bucketSelect.addEventListener('change', (e) => this.handleBucketChange(e.target.value));
    this.addBucketBtn.addEventListener('click', () => this.openSettings());

    // Settings
    this.settingsBtn.addEventListener('click', () => this.openSettings());
    this.openSettingsBtn.addEventListener('click', () => this.openSettings());

    // Refresh
    this.refreshBtn.addEventListener('click', () => this.loadDirectory());

    // New folder
    this.newFolderBtn.addEventListener('click', () => this.showNewFolderModal());

    // Upload
    this.uploadBtn.addEventListener('click', () => this.fileInput.click());
    this.fileInput.addEventListener('change', (e) => this.handleFileSelect(e));

    // Search
    this.searchInput.addEventListener('input', (e) => this.handleSearch(e.target.value));

    // Close upload progress
    this.closeUploadProgress.addEventListener('click', () => {
      this.uploadProgress.style.display = 'none';
    });

    // Modal events
    this.closeModal.addEventListener('click', () => this.hideModal());
    this.modalCancel.addEventListener('click', () => this.hideModal());
    this.modalOverlay.addEventListener('click', (e) => {
      if (e.target === this.modalOverlay) this.hideModal();
    });
    this.modalInput.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') this.modalConfirm.click();
      if (e.key === 'Escape') this.hideModal();
    });

    // Delete modal events
    this.closeDeleteModal.addEventListener('click', () => this.hideDeleteModal());
    this.deleteModalCancel.addEventListener('click', () => this.hideDeleteModal());
    this.deleteModalOverlay.addEventListener('click', (e) => {
      if (e.target === this.deleteModalOverlay) this.hideDeleteModal();
    });

    // Import URL modal events
    this.importUrlBtn.addEventListener('click', () => this.showImportUrlModal());
    this.closeImportUrlModal.addEventListener('click', () => this.hideImportUrlModal());
    this.importUrlCancel.addEventListener('click', () => this.hideImportUrlModal());
    this.importUrlModalOverlay.addEventListener('click', (e) => {
      if (e.target === this.importUrlModalOverlay) this.hideImportUrlModal();
    });
    this.importUrlConfirm.addEventListener('click', () => this.importFromUrl());
    this.importUrlInput.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') this.importFromUrl();
      if (e.key === 'Escape') this.hideImportUrlModal();
    });

    // Context menu - close on click outside
    document.addEventListener('click', (e) => {
      if (!this.contextMenu.contains(e.target)) {
        this.hideContextMenu();
      }
    });

    // Drag and drop
    document.body.addEventListener('dragover', (e) => this.handleDragOver(e));
    document.body.addEventListener('dragleave', (e) => this.handleDragLeave(e));
    document.body.addEventListener('drop', (e) => this.handleDrop(e));

    // Keyboard shortcuts
    document.addEventListener('keydown', (e) => this.handleKeyboard(e));
  }

  async init() {
    // Load saved theme
    await this.loadTheme();

    const configured = await this.client.init();

    // Populate bucket selector
    this.updateBucketSelector();

    if (configured) {
      this.setConnectionStatus('connected', `Connected to ${this.client.bucketName}`);
      await this.loadDirectory();
    } else {
      this.setConnectionStatus('disconnected', 'Not connected');
      this.showSetupState();
    }
  }

  async loadTheme() {
    const result = await new Promise(resolve => {
      chrome.storage.local.get(['theme'], resolve);
    });
    const theme = result.theme || 'dark';
    this.setTheme(theme);
  }

  setTheme(theme) {
    if (theme === 'light') {
      document.documentElement.setAttribute('data-theme', 'light');
    } else {
      document.documentElement.removeAttribute('data-theme');
    }
  }

  async toggleTheme() {
    const isLight = document.documentElement.getAttribute('data-theme') === 'light';
    const newTheme = isLight ? 'dark' : 'light';
    this.setTheme(newTheme);
    await new Promise(resolve => {
      chrome.storage.local.set({ theme: newTheme }, resolve);
    });
  }

  updateBucketSelector() {
    const buckets = this.client.getBuckets();
    const currentBucket = this.client.getCurrentBucket();

    this.bucketSelect.innerHTML = '';

    if (buckets.length === 0) {
      this.bucketSelect.innerHTML = '<option value="">No buckets configured</option>';
      return;
    }

    buckets.forEach(bucket => {
      const option = document.createElement('option');
      option.value = bucket.id;
      option.textContent = bucket.name || bucket.bucketName;
      if (currentBucket && bucket.id === currentBucket.id) {
        option.selected = true;
      }
      this.bucketSelect.appendChild(option);
    });
  }

  async handleBucketChange(bucketId) {
    if (!bucketId) return;

    const success = await this.client.setBucket(bucketId);
    if (success) {
      this.currentPath = '';
      this.setConnectionStatus('connected', `Connected to ${this.client.bucketName}`);
      await this.loadDirectory();
    } else {
      this.showToast('Failed to switch bucket', 'error');
    }
  }

  setConnectionStatus(status, text) {
    this.statusIndicator.className = `status-indicator ${status}`;
    this.statusText.textContent = text;
  }

  showSetupState() {
    this.fileList.style.display = 'none';
    this.emptyState.style.display = 'none';
    this.loadingState.style.display = 'none';
    this.setupState.style.display = 'flex';
  }

  showLoadingState() {
    this.fileList.style.display = 'none';
    this.emptyState.style.display = 'none';
    this.setupState.style.display = 'none';
    this.loadingState.style.display = 'flex';
  }

  showEmptyState() {
    this.fileList.style.display = 'none';
    this.loadingState.style.display = 'none';
    this.setupState.style.display = 'none';
    this.emptyState.style.display = 'flex';
  }

  showFileList() {
    this.loadingState.style.display = 'none';
    this.emptyState.style.display = 'none';
    this.setupState.style.display = 'none';
    this.fileList.style.display = 'block';
  }

  async loadDirectory(path = this.currentPath) {
    if (!this.client.isConfigured()) {
      this.showSetupState();
      return;
    }

    this.showLoadingState();
    this.currentPath = path;
    this.updateBreadcrumb();

    try {
      this.items = await this.client.listObjects(path);
      this.renderFileList();
    } catch (error) {
      console.error('Failed to load directory:', error);
      this.setConnectionStatus('error', 'Connection error');
      this.showToast('Failed to load directory: ' + error.message, 'error');
      this.showEmptyState();
    }
  }

  updateBreadcrumb() {
    const parts = this.currentPath.split('/').filter(Boolean);
    let html = '<button class="breadcrumb-item" data-path="">Root</button>';

    let accumulatedPath = '';
    for (const part of parts) {
      accumulatedPath += part + '/';
      html += `<span class="breadcrumb-separator">/</span>`;
      html += `<button class="breadcrumb-item" data-path="${accumulatedPath}">${part}</button>`;
    }

    this.breadcrumb.innerHTML = html;

    // Bind click events
    this.breadcrumb.querySelectorAll('.breadcrumb-item').forEach(btn => {
      btn.addEventListener('click', () => {
        this.loadDirectory(btn.dataset.path);
      });
    });
  }

  renderFileList() {
    let items = this.items;

    // Apply search filter
    if (this.searchQuery) {
      const query = this.searchQuery.toLowerCase();
      items = items.filter(item => item.name.toLowerCase().includes(query));
    }

    if (items.length === 0) {
      this.showEmptyState();
      return;
    }

    this.showFileList();

    // Sort: folders first, then by name
    items.sort((a, b) => {
      if (a.type !== b.type) {
        return a.type === 'folder' ? -1 : 1;
      }
      return a.name.localeCompare(b.name);
    });

    this.fileList.innerHTML = items.map(item => this.renderFileItem(item)).join('');

    // Bind events
    this.fileList.querySelectorAll('.file-item').forEach(el => {
      const key = el.dataset.key;
      const item = items.find(i => i.key === key);

      // Double click to open folder or download file
      el.addEventListener('dblclick', () => {
        if (item.type === 'folder') {
          this.loadDirectory(item.key);
        } else {
          this.downloadFile(item);
        }
      });

      // Single click to select
      el.addEventListener('click', (e) => {
        if (!e.target.closest('.file-item-action')) {
          this.selectItem(el, item);
        }
      });

      // Right click for context menu
      el.addEventListener('contextmenu', (e) => {
        e.preventDefault();
        this.selectItem(el, item);
        this.showContextMenu(e, item);
      });

      // Action buttons
      el.querySelector('[data-action="download"]')?.addEventListener('click', (e) => {
        e.stopPropagation();
        this.downloadFile(item);
      });

      el.querySelector('[data-action="delete"]')?.addEventListener('click', (e) => {
        e.stopPropagation();
        this.confirmDelete(item);
      });
    });
  }

  renderFileItem(item) {
    const icon = item.type === 'folder' ? this.getFolderIcon() : this.getFileIcon(item.name);
    const iconClass = item.type === 'folder' ? 'folder' : '';
    const meta = item.type === 'folder' ? '' : `
      <div class="file-item-meta">
        <span>${this.formatSize(item.size)}</span>
        <span>${this.formatDate(item.lastModified)}</span>
      </div>
    `;

    const actions = item.type === 'folder' ? '' : `
      <div class="file-item-actions">
        <button class="file-item-action" data-action="download" title="Download">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"></path>
            <polyline points="7 10 12 15 17 10"></polyline>
            <line x1="12" y1="15" x2="12" y2="3"></line>
          </svg>
        </button>
        <button class="file-item-action" data-action="delete" title="Delete">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <polyline points="3 6 5 6 21 6"></polyline>
            <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path>
          </svg>
        </button>
      </div>
    `;

    return `
      <div class="file-item" data-key="${item.key}" data-type="${item.type}">
        <div class="file-item-icon ${iconClass}">${icon}</div>
        <div class="file-item-info">
          <div class="file-item-name">${item.name}</div>
          ${meta}
        </div>
        ${actions}
      </div>
    `;
  }

  getFolderIcon() {
    return `<svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" stroke="none">
      <path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z"></path>
    </svg>`;
  }

  getFileIcon(filename) {
    const ext = filename.split('.').pop()?.toLowerCase();
    const iconMap = {
      // Images
      jpg: 'image', jpeg: 'image', png: 'image', gif: 'image', webp: 'image', svg: 'image',
      // Documents
      pdf: 'file-text', doc: 'file-text', docx: 'file-text', txt: 'file-text', md: 'file-text',
      // Code
      js: 'code', ts: 'code', jsx: 'code', tsx: 'code', html: 'code', css: 'code', json: 'code',
      // Archives
      zip: 'archive', rar: 'archive', tar: 'archive', gz: 'archive',
      // Video
      mp4: 'video', mov: 'video', avi: 'video', webm: 'video',
      // Audio
      mp3: 'music', wav: 'music', ogg: 'music', flac: 'music'
    };

    const type = iconMap[ext] || 'file';
    return this.getIconSvg(type);
  }

  getIconSvg(type) {
    const icons = {
      file: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
        <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"></path>
        <polyline points="14 2 14 8 20 8"></polyline>
      </svg>`,
      image: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
        <rect x="3" y="3" width="18" height="18" rx="2" ry="2"></rect>
        <circle cx="8.5" cy="8.5" r="1.5"></circle>
        <polyline points="21 15 16 10 5 21"></polyline>
      </svg>`,
      'file-text': `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
        <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"></path>
        <polyline points="14 2 14 8 20 8"></polyline>
        <line x1="16" y1="13" x2="8" y2="13"></line>
        <line x1="16" y1="17" x2="8" y2="17"></line>
      </svg>`,
      code: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
        <polyline points="16 18 22 12 16 6"></polyline>
        <polyline points="8 6 2 12 8 18"></polyline>
      </svg>`,
      archive: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
        <path d="M21 8v13H3V8"></path>
        <path d="M1 3h22v5H1z"></path>
        <path d="M10 12h4"></path>
      </svg>`,
      video: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
        <polygon points="23 7 16 12 23 17 23 7"></polygon>
        <rect x="1" y="5" width="15" height="14" rx="2" ry="2"></rect>
      </svg>`,
      music: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
        <path d="M9 18V5l12-2v13"></path>
        <circle cx="6" cy="18" r="3"></circle>
        <circle cx="18" cy="16" r="3"></circle>
      </svg>`
    };
    return icons[type] || icons.file;
  }

  selectItem(element, item) {
    // Deselect previous
    this.fileList.querySelectorAll('.file-item.selected').forEach(el => {
      el.classList.remove('selected');
    });

    element.classList.add('selected');
    this.selectedItem = item;
  }

  showContextMenu(e, item) {
    const menu = this.contextMenu;
    menu.style.display = 'block';

    // Position menu
    const x = Math.min(e.clientX, window.innerWidth - menu.offsetWidth - 10);
    const y = Math.min(e.clientY, window.innerHeight - menu.offsetHeight - 10);
    menu.style.left = x + 'px';
    menu.style.top = y + 'px';

    // Update menu items based on item type
    const downloadBtn = menu.querySelector('[data-action="download"]');
    const copyUrlBtn = menu.querySelector('[data-action="copy-url"]');

    if (item.type === 'folder') {
      downloadBtn.style.display = 'none';
      copyUrlBtn.style.display = 'none';
    } else {
      downloadBtn.style.display = 'flex';
      copyUrlBtn.style.display = 'flex';
    }

    // Rebind events
    menu.querySelectorAll('.context-menu-item').forEach(btn => {
      btn.onclick = () => {
        const action = btn.dataset.action;
        this.handleContextAction(action, item);
        this.hideContextMenu();
      };
    });
  }

  hideContextMenu() {
    this.contextMenu.style.display = 'none';
  }

  async handleContextAction(action, item) {
    switch (action) {
      case 'download':
        await this.downloadFile(item);
        break;
      case 'copy-url':
        await this.copyUrl(item);
        break;
      case 'rename':
        this.showRenameModal(item);
        break;
      case 'delete':
        this.confirmDelete(item);
        break;
    }
  }

  async downloadFile(item) {
    try {
      const url = await this.client.getDownloadUrl(item.key);
      const a = document.createElement('a');
      a.href = url;
      a.download = item.name;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      this.showToast('Download started', 'success');
    } catch (error) {
      this.showToast('Failed to download: ' + error.message, 'error');
    }
  }

  async copyUrl(item) {
    try {
      let url = this.client.getPublicUrl(item.key);
      if (!url) {
        url = await this.client.getDownloadUrl(item.key);
      }
      await navigator.clipboard.writeText(url);
      this.showToast('URL copied to clipboard', 'success');
    } catch (error) {
      this.showToast('Failed to copy URL: ' + error.message, 'error');
    }
  }

  confirmDelete(item) {
    this.deleteModalText.textContent = `Are you sure you want to delete "${item.name}"?`;
    this.deleteModalOverlay.style.display = 'flex';

    this.deleteModalConfirm.onclick = async () => {
      this.hideDeleteModal();
      await this.deleteItem(item);
    };
  }

  hideDeleteModal() {
    this.deleteModalOverlay.style.display = 'none';
  }

  showImportUrlModal() {
    if (!this.client.isConfigured()) {
      this.showToast('Please configure R2 credentials first', 'error');
      return;
    }
    this.importUrlInput.value = '';
    this.importFileNameInput.value = '';
    this.importStatus.style.display = 'none';
    this.importStatus.className = 'import-status';
    this.importUrlConfirm.disabled = false;
    this.importUrlModalOverlay.style.display = 'flex';
    this.importUrlInput.focus();
  }

  hideImportUrlModal() {
    this.importUrlModalOverlay.style.display = 'none';
  }

  async importFromUrl() {
    const url = this.importUrlInput.value.trim();
    if (!url) {
      this.showToast('Please enter a URL', 'error');
      return;
    }

    // Validate URL
    try {
      new URL(url);
    } catch {
      this.showToast('Please enter a valid URL', 'error');
      return;
    }

    // Get filename from URL or custom input
    let filename = this.importFileNameInput.value.trim();
    if (!filename) {
      try {
        const urlObj = new URL(url);
        filename = decodeURIComponent(urlObj.pathname.split('/').pop() || 'downloaded-file');
      } catch {
        filename = 'downloaded-file';
      }
    }

    // Show progress
    this.importStatus.style.display = 'flex';
    this.importStatus.className = 'import-status';
    this.importStatusText.textContent = 'Starting import...';
    this.importStatusSize.textContent = '';
    this.importUrlConfirm.disabled = true;

    try {
      // Check if Worker is configured
      const workerSettings = await new Promise(resolve => {
        chrome.storage.local.get(['workerUrl', 'workerToken'], resolve);
      });

      const destinationKey = this.currentPath + filename;

      if (workerSettings.workerUrl) {
        // Use Worker for server-side import
        await this.importViaWorker(url, destinationKey, workerSettings);
      } else {
        // Fallback to browser-based import
        await this.importViaBrowser(url, filename, destinationKey);
      }

      // Success
      this.importStatus.className = 'import-status success';
      this.importStatusText.textContent = 'Import complete!';

      this.showToast(`Imported "${filename}" successfully`, 'success');

      // Close modal after delay and refresh
      setTimeout(() => {
        this.hideImportUrlModal();
        this.loadDirectory();
      }, 1500);

    } catch (error) {
      console.error('Import failed:', error);
      this.importStatus.className = 'import-status error';
      this.importStatusText.textContent = 'Import failed';
      this.importStatusSize.textContent = error.message;
      this.importUrlConfirm.disabled = false;
      this.showToast('Failed to import: ' + error.message, 'error');
    }
  }

  async importViaWorker(sourceUrl, destinationKey, workerSettings) {
    this.importStatusText.textContent = 'Importing via Worker...';
    this.importStatusSize.textContent = 'Server-side transfer';

    const headers = {
      'Content-Type': 'application/json'
    };

    if (workerSettings.workerToken) {
      headers['Authorization'] = `Bearer ${workerSettings.workerToken}`;
    }

    const response = await fetch(workerSettings.workerUrl, {
      method: 'POST',
      headers,
      body: JSON.stringify({
        sourceUrl,
        destinationKey,
        // R2 credentials for the Worker to use
        accountId: this.client.accountId,
        accessKeyId: this.client.accessKeyId,
        secretAccessKey: this.client.secretAccessKey,
        bucketName: this.client.bucketName
      })
    });

    const result = await response.json();

    if (!response.ok || result.error) {
      throw new Error(result.error || `Worker error: HTTP ${response.status}`);
    }

    if (result.size) {
      this.importStatusSize.textContent = this.formatSize(result.size);
    }
  }

  async importViaBrowser(url, filename, destinationKey) {
    // Fetch the file from URL via background script (to bypass CORS)
    this.importStatusText.textContent = 'Fetching file...';
    this.importStatusSize.textContent = 'Browser download';

    const result = await new Promise((resolve) => {
      chrome.runtime.sendMessage({ action: 'fetchUrl', url }, resolve);
    });

    if (result.error) {
      throw new Error(result.error);
    }

    const contentType = result.contentType;
    this.importStatusSize.textContent = this.formatSize(result.size);

    this.importStatusText.textContent = 'Processing...';

    // Convert base64 back to blob
    const binaryString = atob(result.data);
    const bytes = new Uint8Array(binaryString.length);
    for (let i = 0; i < binaryString.length; i++) {
      bytes[i] = binaryString.charCodeAt(i);
    }
    const blob = new Blob([bytes], { type: contentType });

    // Create a File object
    const file = new File([blob], filename, { type: contentType });

    // Upload to R2
    this.importStatusText.textContent = 'Uploading to R2...';
    await this.client.uploadFile(destinationKey, file, (progress) => {
      this.importStatusText.textContent = `Uploading... ${Math.round(progress * 100)}%`;
    });
  }

  async deleteItem(item) {
    try {
      if (item.type === 'folder') {
        // For folders, we need to delete all contents first
        const contents = await this.client.listObjects(item.key, '');
        for (const child of contents) {
          await this.client.deleteObject(child.key);
        }
        await this.client.deleteObject(item.key);
      } else {
        await this.client.deleteObject(item.key);
      }
      this.showToast('Deleted successfully', 'success');
      await this.loadDirectory();
    } catch (error) {
      this.showToast('Failed to delete: ' + error.message, 'error');
    }
  }

  showNewFolderModal() {
    this.modalTitle.textContent = 'New Folder';
    this.modalInput.value = '';
    this.modalInput.placeholder = 'Folder name';
    this.modalConfirm.textContent = 'Create';
    this.modalOverlay.style.display = 'flex';
    this.modalInput.focus();

    this.modalConfirm.onclick = async () => {
      const name = this.modalInput.value.trim();
      if (name) {
        await this.createFolder(name);
        this.hideModal();
      }
    };
  }

  showRenameModal(item) {
    this.modalTitle.textContent = 'Rename';
    this.modalInput.value = item.name;
    this.modalInput.placeholder = 'New name';
    this.modalConfirm.textContent = 'Rename';
    this.modalOverlay.style.display = 'flex';
    this.modalInput.focus();
    this.modalInput.select();

    this.modalConfirm.onclick = async () => {
      const newName = this.modalInput.value.trim();
      if (newName && newName !== item.name) {
        await this.renameItem(item, newName);
        this.hideModal();
      }
    };
  }

  hideModal() {
    this.modalOverlay.style.display = 'none';
  }

  async createFolder(name) {
    try {
      const path = this.currentPath + name;
      await this.client.createFolder(path);
      this.showToast('Folder created', 'success');
      await this.loadDirectory();
    } catch (error) {
      this.showToast('Failed to create folder: ' + error.message, 'error');
    }
  }

  async renameItem(item, newName) {
    try {
      const oldKey = item.key;
      const basePath = this.currentPath;
      let newKey;

      if (item.type === 'folder') {
        newKey = basePath + newName + '/';
        // For folders, need to rename all contents
        const contents = await this.client.listObjects(oldKey, '');
        for (const child of contents) {
          const childNewKey = child.key.replace(oldKey, newKey);
          await this.client.renameObject(child.key, childNewKey);
        }
      } else {
        newKey = basePath + newName;
        await this.client.renameObject(oldKey, newKey);
      }

      this.showToast('Renamed successfully', 'success');
      await this.loadDirectory();
    } catch (error) {
      this.showToast('Failed to rename: ' + error.message, 'error');
    }
  }

  handleSearch(query) {
    this.searchQuery = query;
    this.renderFileList();
  }

  async handleFileSelect(e) {
    const files = Array.from(e.target.files);
    if (files.length > 0) {
      await this.uploadFiles(files);
    }
    this.fileInput.value = '';
  }

  handleDragOver(e) {
    e.preventDefault();
    e.stopPropagation();
    if (!document.querySelector('.drop-overlay')) {
      const overlay = document.createElement('div');
      overlay.className = 'drop-overlay';
      overlay.innerHTML = `
        <div class="drop-overlay-content">
          <svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"></path>
            <polyline points="17 8 12 3 7 8"></polyline>
            <line x1="12" y1="3" x2="12" y2="15"></line>
          </svg>
          <span>Drop files to upload</span>
        </div>
      `;
      document.body.appendChild(overlay);
    }
  }

  handleDragLeave(e) {
    e.preventDefault();
    e.stopPropagation();
    if (e.target === document.body || !document.body.contains(e.relatedTarget)) {
      document.querySelector('.drop-overlay')?.remove();
    }
  }

  async handleDrop(e) {
    e.preventDefault();
    e.stopPropagation();
    document.querySelector('.drop-overlay')?.remove();

    const files = Array.from(e.dataTransfer.files);
    if (files.length > 0) {
      await this.uploadFiles(files);
    }
  }

  async uploadFiles(files) {
    if (!this.client.isConfigured()) {
      this.showToast('Please configure R2 credentials first', 'error');
      return;
    }

    this.uploadProgress.style.display = 'block';
    this.uploadProgressFill.style.width = '0%';
    this.uploadProgressText.textContent = `0/${files.length} files`;

    let completed = 0;
    let failed = 0;

    for (const file of files) {
      try {
        const key = this.currentPath + file.name;
        await this.client.uploadFile(key, file, (progress) => {
          const fileProgress = (completed + progress) / files.length * 100;
          this.uploadProgressFill.style.width = `${fileProgress}%`;
        });
        completed++;
        this.uploadProgressText.textContent = `${completed}/${files.length} files`;
      } catch (error) {
        failed++;
        console.error('Upload failed:', error);
      }
    }

    this.uploadProgressFill.style.width = '100%';

    if (failed === 0) {
      this.showToast(`Uploaded ${completed} file${completed > 1 ? 's' : ''}`, 'success');
    } else {
      this.showToast(`Uploaded ${completed} files, ${failed} failed`, 'warning');
    }

    setTimeout(() => {
      this.uploadProgress.style.display = 'none';
    }, 2000);

    await this.loadDirectory();
  }

  handleKeyboard(e) {
    // Escape to deselect
    if (e.key === 'Escape') {
      this.hideContextMenu();
      this.hideModal();
      this.hideDeleteModal();
      this.hideImportUrlModal();
      this.selectedItem = null;
      this.fileList.querySelectorAll('.file-item.selected').forEach(el => {
        el.classList.remove('selected');
      });
    }

    // Delete selected item
    if (e.key === 'Delete' && this.selectedItem) {
      this.confirmDelete(this.selectedItem);
    }

    // Enter to open folder or download file
    if (e.key === 'Enter' && this.selectedItem) {
      if (this.selectedItem.type === 'folder') {
        this.loadDirectory(this.selectedItem.key);
      } else {
        this.downloadFile(this.selectedItem);
      }
    }

    // Backspace to go up
    if (e.key === 'Backspace' && !e.target.matches('input')) {
      e.preventDefault();
      this.navigateUp();
    }
  }

  navigateUp() {
    if (this.currentPath) {
      const parts = this.currentPath.split('/').filter(Boolean);
      parts.pop();
      const newPath = parts.length > 0 ? parts.join('/') + '/' : '';
      this.loadDirectory(newPath);
    }
  }

  openSettings() {
    chrome.runtime.openOptionsPage();
  }

  showToast(message, type = 'info') {
    const toast = document.createElement('div');
    toast.className = `toast ${type}`;
    toast.textContent = message;
    this.toastContainer.appendChild(toast);

    setTimeout(() => {
      toast.remove();
    }, 3000);
  }

  formatSize(bytes) {
    if (bytes === null || bytes === undefined) return '';
    if (bytes === 0) return '0 B';
    const k = 1024;
    const sizes = ['B', 'KB', 'MB', 'GB', 'TB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(1)) + ' ' + sizes[i];
  }

  formatDate(date) {
    if (!date) return '';
    const now = new Date();
    const diff = now - date;
    const days = Math.floor(diff / (1000 * 60 * 60 * 24));

    if (days === 0) {
      return 'Today';
    } else if (days === 1) {
      return 'Yesterday';
    } else if (days < 7) {
      return `${days} days ago`;
    } else {
      return date.toLocaleDateString();
    }
  }
}

// Initialize the explorer
document.addEventListener('DOMContentLoaded', () => {
  new R2Explorer();
});
