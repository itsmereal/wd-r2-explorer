/**
 * WD R2 Explorer - Options Page Controller
 */

class OptionsController {
  constructor() {
    this.buckets = [];
    this.editingBucketId = null;
    this.deletingBucketId = null;

    this.initElements();
    this.bindEvents();
    this.loadTheme();
    this.loadBuckets();
    this.loadWorkerSettings();
  }

  initElements() {
    // Theme toggle
    this.themeToggleBtn = document.getElementById('themeToggleBtn');

    // Bucket list
    this.bucketList = document.getElementById('bucketList');
    this.emptyBuckets = document.getElementById('emptyBuckets');
    this.addBucketBtn = document.getElementById('addBucketBtn');

    // Bucket modal
    this.bucketModal = document.getElementById('bucketModal');
    this.modalTitle = document.getElementById('modalTitle');
    this.closeModal = document.getElementById('closeModal');
    this.bucketId = document.getElementById('bucketId');
    this.displayName = document.getElementById('displayName');
    this.accountId = document.getElementById('accountId');
    this.bucketName = document.getElementById('bucketName');
    this.accessKeyId = document.getElementById('accessKeyId');
    this.secretAccessKey = document.getElementById('secretAccessKey');
    this.publicUrl = document.getElementById('publicUrl');
    this.statusMessage = document.getElementById('statusMessage');
    this.testConnectionBtn = document.getElementById('testConnectionBtn');
    this.saveBucketBtn = document.getElementById('saveBucketBtn');

    // Delete modal
    this.deleteModal = document.getElementById('deleteModal');
    this.closeDeleteModal = document.getElementById('closeDeleteModal');
    this.cancelDeleteBtn = document.getElementById('cancelDeleteBtn');
    this.confirmDeleteBtn = document.getElementById('confirmDeleteBtn');

    // Worker settings
    this.workerUrl = document.getElementById('workerUrl');
    this.workerToken = document.getElementById('workerToken');
    this.saveWorkerSettingsBtn = document.getElementById('saveWorkerSettings');

    // Export/Import
    this.exportBtn = document.getElementById('exportBtn');
    this.importBtn = document.getElementById('importBtn');
    this.exportImportModal = document.getElementById('exportImportModal');
    this.exportImportTitle = document.getElementById('exportImportTitle');
    this.exportImportData = document.getElementById('exportImportData');
    this.exportImportHint = document.getElementById('exportImportHint');
    this.exportImportStatus = document.getElementById('exportImportStatus');
    this.closeExportImportModal = document.getElementById('closeExportImportModal');
    this.copyExportBtn = document.getElementById('copyExportBtn');
    this.confirmImportBtn = document.getElementById('confirmImportBtn');
  }

  bindEvents() {
    // Theme toggle
    this.themeToggleBtn.addEventListener('click', () => this.toggleTheme());

    // Add bucket
    this.addBucketBtn.addEventListener('click', () => this.showAddBucketModal());

    // Modal close
    this.closeModal.addEventListener('click', () => this.hideModal());
    this.bucketModal.addEventListener('click', (e) => {
      if (e.target === this.bucketModal) this.hideModal();
    });

    // Save bucket
    this.saveBucketBtn.addEventListener('click', () => this.saveBucket());
    this.testConnectionBtn.addEventListener('click', () => this.testConnection());

    // Delete modal
    this.closeDeleteModal.addEventListener('click', () => this.hideDeleteModal());
    this.cancelDeleteBtn.addEventListener('click', () => this.hideDeleteModal());
    this.confirmDeleteBtn.addEventListener('click', () => this.confirmDelete());
    this.deleteModal.addEventListener('click', (e) => {
      if (e.target === this.deleteModal) this.hideDeleteModal();
    });

    // Enter key to save
    const inputs = [this.displayName, this.accountId, this.bucketName, this.accessKeyId, this.secretAccessKey, this.publicUrl];
    inputs.forEach(input => {
      input.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') this.saveBucket();
        if (e.key === 'Escape') this.hideModal();
      });
    });

    // Worker settings
    this.saveWorkerSettingsBtn.addEventListener('click', () => this.saveWorkerSettings());

    // Export/Import
    this.exportBtn.addEventListener('click', () => this.showExportModal());
    this.importBtn.addEventListener('click', () => this.showImportModal());
    this.closeExportImportModal.addEventListener('click', () => this.hideExportImportModal());
    this.exportImportModal.addEventListener('click', (e) => {
      if (e.target === this.exportImportModal) this.hideExportImportModal();
    });
    this.copyExportBtn.addEventListener('click', () => this.copyToClipboard());
    this.confirmImportBtn.addEventListener('click', () => this.confirmImport());
  }

  async loadBuckets() {
    const result = await new Promise(resolve => {
      chrome.storage.local.get(['buckets'], resolve);
    });
    this.buckets = result.buckets || [];
    this.renderBucketList();
  }

  async saveBucketsToStorage() {
    await new Promise(resolve => {
      chrome.storage.local.set({ buckets: this.buckets }, resolve);
    });
  }

  renderBucketList() {
    if (this.buckets.length === 0) {
      this.emptyBuckets.style.display = 'block';
      // Remove any bucket items
      const items = this.bucketList.querySelectorAll('.bucket-item');
      items.forEach(item => item.remove());
      return;
    }

    this.emptyBuckets.style.display = 'none';

    // Clear existing items
    const existingItems = this.bucketList.querySelectorAll('.bucket-item');
    existingItems.forEach(item => item.remove());

    // Render buckets
    this.buckets.forEach(bucket => {
      const item = document.createElement('div');
      item.className = 'bucket-item';
      item.innerHTML = `
        <div class="bucket-icon">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z"></path>
          </svg>
        </div>
        <div class="bucket-info">
          <div class="bucket-name">${bucket.name || bucket.bucketName}</div>
          <div class="bucket-details">${bucket.bucketName} - ${bucket.accountId.substring(0, 8)}...</div>
        </div>
        <div class="bucket-actions">
          <button class="btn-icon edit-btn" title="Edit">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <path d="M17 3a2.828 2.828 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5L17 3z"></path>
            </svg>
          </button>
          <button class="btn-icon btn-danger delete-btn" title="Delete">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <polyline points="3 6 5 6 21 6"></polyline>
              <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path>
            </svg>
          </button>
        </div>
      `;

      // Edit click
      item.querySelector('.edit-btn').addEventListener('click', (e) => {
        e.stopPropagation();
        this.showEditBucketModal(bucket);
      });

      // Delete click
      item.querySelector('.delete-btn').addEventListener('click', (e) => {
        e.stopPropagation();
        this.showDeleteModal(bucket.id);
      });

      // Click on item to edit
      item.addEventListener('click', () => this.showEditBucketModal(bucket));

      this.bucketList.insertBefore(item, this.emptyBuckets);
    });
  }

  showAddBucketModal() {
    this.editingBucketId = null;
    this.modalTitle.textContent = 'Add Bucket';
    this.saveBucketBtn.textContent = 'Add Bucket';

    // Clear form
    this.bucketId.value = '';
    this.displayName.value = '';
    this.accountId.value = '';
    this.bucketName.value = '';
    this.accessKeyId.value = '';
    this.secretAccessKey.value = '';
    this.publicUrl.value = '';
    this.clearStatus();

    this.bucketModal.classList.remove('hidden');
    this.displayName.focus();
  }

  showEditBucketModal(bucket) {
    this.editingBucketId = bucket.id;
    this.modalTitle.textContent = 'Edit Bucket';
    this.saveBucketBtn.textContent = 'Save Changes';

    // Fill form
    this.bucketId.value = bucket.id;
    this.displayName.value = bucket.name || '';
    this.accountId.value = bucket.accountId || '';
    this.bucketName.value = bucket.bucketName || '';
    this.accessKeyId.value = bucket.accessKeyId || '';
    this.secretAccessKey.value = bucket.secretAccessKey || '';
    this.publicUrl.value = bucket.publicUrl || '';
    this.clearStatus();

    this.bucketModal.classList.remove('hidden');
    this.displayName.focus();
  }

  hideModal() {
    this.bucketModal.classList.add('hidden');
    this.editingBucketId = null;
  }

  showDeleteModal(bucketId) {
    this.deletingBucketId = bucketId;
    this.deleteModal.classList.remove('hidden');
  }

  hideDeleteModal() {
    this.deleteModal.classList.add('hidden');
    this.deletingBucketId = null;
  }

  async confirmDelete() {
    if (!this.deletingBucketId) return;

    this.buckets = this.buckets.filter(b => b.id !== this.deletingBucketId);
    await this.saveBucketsToStorage();
    this.renderBucketList();
    this.hideDeleteModal();
  }

  async saveBucket() {
    const bucketData = {
      name: this.displayName.value.trim(),
      accountId: this.accountId.value.trim(),
      bucketName: this.bucketName.value.trim(),
      accessKeyId: this.accessKeyId.value.trim(),
      secretAccessKey: this.secretAccessKey.value.trim(),
      publicUrl: this.publicUrl.value.trim()
    };

    // Validate
    if (!bucketData.accountId || !bucketData.bucketName || !bucketData.accessKeyId || !bucketData.secretAccessKey) {
      this.showStatus('Please fill in all required fields', 'error');
      return;
    }

    // Use bucket name as display name if not provided
    if (!bucketData.name) {
      bucketData.name = bucketData.bucketName;
    }

    if (this.editingBucketId) {
      // Update existing
      const index = this.buckets.findIndex(b => b.id === this.editingBucketId);
      if (index !== -1) {
        this.buckets[index] = { ...this.buckets[index], ...bucketData };
      }
    } else {
      // Add new
      bucketData.id = 'bucket-' + Date.now();
      this.buckets.push(bucketData);
    }

    await this.saveBucketsToStorage();
    this.renderBucketList();
    this.hideModal();
  }

  async testConnection() {
    const accountId = this.accountId.value.trim();
    const bucketName = this.bucketName.value.trim();
    const accessKeyId = this.accessKeyId.value.trim();
    const secretAccessKey = this.secretAccessKey.value.trim();

    if (!accountId || !bucketName || !accessKeyId || !secretAccessKey) {
      this.showStatus('Please fill in all required fields first', 'error');
      return;
    }

    this.testConnectionBtn.disabled = true;
    this.testConnectionBtn.textContent = 'Testing...';
    this.clearStatus();

    try {
      const endpoint = `https://${accountId}.r2.cloudflarestorage.com`;
      const host = `${accountId}.r2.cloudflarestorage.com`;
      const service = 's3';
      const region = 'auto';
      const datetime = new Date().toISOString().replace(/[:-]|\.\d{3}/g, '');
      const date = datetime.substring(0, 8);

      const payloadHash = await this.sha256('');

      const signedHeaders = {
        host: host,
        'x-amz-content-sha256': payloadHash,
        'x-amz-date': datetime
      };

      const sortedHeaderKeys = Object.keys(signedHeaders).sort();
      const canonicalHeaders = sortedHeaderKeys
        .map(key => `${key.toLowerCase()}:${signedHeaders[key]}\n`)
        .join('');
      const signedHeadersString = sortedHeaderKeys.map(k => k.toLowerCase()).join(';');

      const canonicalQueryString = 'list-type=2&max-keys=1';

      const canonicalRequest = [
        'GET',
        `/${bucketName}`,
        canonicalQueryString,
        canonicalHeaders,
        signedHeadersString,
        payloadHash
      ].join('\n');

      const credentialScope = `${date}/${region}/${service}/aws4_request`;
      const stringToSign = [
        'AWS4-HMAC-SHA256',
        datetime,
        credentialScope,
        await this.sha256(canonicalRequest)
      ].join('\n');

      const signingKey = await this.getSignatureKey(secretAccessKey, date, region, service);
      const signature = await this.hmacHex(signingKey, stringToSign);

      const authorization = [
        `AWS4-HMAC-SHA256 Credential=${accessKeyId}/${credentialScope}`,
        `SignedHeaders=${signedHeadersString}`,
        `Signature=${signature}`
      ].join(', ');

      const response = await fetch(`${endpoint}/${bucketName}?${canonicalQueryString}`, {
        method: 'GET',
        headers: {
          Authorization: authorization,
          'x-amz-date': datetime,
          'x-amz-content-sha256': payloadHash,
          Host: host
        }
      });

      if (response.ok) {
        this.showStatus('Connection successful!', 'success');
      } else if (response.status === 403) {
        this.showStatus('Authentication failed. Check your credentials.', 'error');
      } else if (response.status === 404) {
        this.showStatus('Bucket not found. Check the bucket name.', 'error');
      } else {
        this.showStatus(`Connection failed: ${response.status}`, 'error');
      }
    } catch (error) {
      this.showStatus(`Connection failed: ${error.message}`, 'error');
    } finally {
      this.testConnectionBtn.disabled = false;
      this.testConnectionBtn.textContent = 'Test Connection';
    }
  }

  showStatus(message, type) {
    this.statusMessage.textContent = message;
    this.statusMessage.className = `status-message ${type}`;
  }

  clearStatus() {
    this.statusMessage.className = 'status-message';
    this.statusMessage.textContent = '';
  }

  async sha256(message) {
    const msgBuffer = new TextEncoder().encode(message);
    const hashBuffer = await crypto.subtle.digest('SHA-256', msgBuffer);
    return Array.from(new Uint8Array(hashBuffer))
      .map(b => b.toString(16).padStart(2, '0'))
      .join('');
  }

  async hmac(key, message) {
    const keyBuffer = typeof key === 'string' ? new TextEncoder().encode(key) : key;
    const msgBuffer = new TextEncoder().encode(message);

    const cryptoKey = await crypto.subtle.importKey(
      'raw',
      keyBuffer,
      { name: 'HMAC', hash: 'SHA-256' },
      false,
      ['sign']
    );

    return new Uint8Array(await crypto.subtle.sign('HMAC', cryptoKey, msgBuffer));
  }

  async hmacHex(key, message) {
    const result = await this.hmac(key, message);
    return Array.from(result)
      .map(b => b.toString(16).padStart(2, '0'))
      .join('');
  }

  async getSignatureKey(secretKey, date, region, service) {
    const kDate = await this.hmac('AWS4' + secretKey, date);
    const kRegion = await this.hmac(kDate, region);
    const kService = await this.hmac(kRegion, service);
    const kSigning = await this.hmac(kService, 'aws4_request');
    return kSigning;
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

  async loadWorkerSettings() {
    const result = await new Promise(resolve => {
      chrome.storage.local.get(['workerUrl', 'workerToken'], resolve);
    });
    this.workerUrl.value = result.workerUrl || '';
    this.workerToken.value = result.workerToken || '';
  }

  async saveWorkerSettings() {
    const workerUrl = this.workerUrl.value.trim();
    const workerToken = this.workerToken.value.trim();

    await new Promise(resolve => {
      chrome.storage.local.set({ workerUrl, workerToken }, resolve);
    });

    // Show feedback
    const btn = this.saveWorkerSettingsBtn;
    const originalText = btn.textContent;
    btn.textContent = 'Saved!';
    btn.disabled = true;
    setTimeout(() => {
      btn.textContent = originalText;
      btn.disabled = false;
    }, 1500);
  }

  async showExportModal() {
    this.exportImportTitle.textContent = 'Export Settings';
    this.exportImportHint.textContent = 'Copy this JSON to transfer your settings to another browser or computer.';
    this.copyExportBtn.classList.remove('hidden');
    this.confirmImportBtn.classList.add('hidden');
    this.exportImportData.readOnly = true;
    this.clearExportImportStatus();

    // Get all settings
    const result = await new Promise(resolve => {
      chrome.storage.local.get(['buckets', 'workerUrl', 'workerToken'], resolve);
    });

    const exportData = {
      version: 1,
      exportedAt: new Date().toISOString(),
      buckets: result.buckets || [],
      workerUrl: result.workerUrl || '',
      workerToken: result.workerToken || ''
    };

    this.exportImportData.value = JSON.stringify(exportData, null, 2);
    this.exportImportModal.classList.remove('hidden');
    this.exportImportData.focus();
    this.exportImportData.select();
  }

  showImportModal() {
    this.exportImportTitle.textContent = 'Import Settings';
    this.exportImportHint.textContent = 'Paste your configuration JSON below. This will replace your current settings.';
    this.copyExportBtn.classList.add('hidden');
    this.confirmImportBtn.classList.remove('hidden');
    this.exportImportData.readOnly = false;
    this.exportImportData.value = '';
    this.clearExportImportStatus();

    this.exportImportModal.classList.remove('hidden');
    this.exportImportData.focus();
  }

  hideExportImportModal() {
    this.exportImportModal.classList.add('hidden');
  }

  async copyToClipboard() {
    try {
      await navigator.clipboard.writeText(this.exportImportData.value);
      this.showExportImportStatus('Copied to clipboard!', 'success');
    } catch (error) {
      this.showExportImportStatus('Failed to copy: ' + error.message, 'error');
    }
  }

  async confirmImport() {
    const jsonText = this.exportImportData.value.trim();

    if (!jsonText) {
      this.showExportImportStatus('Please paste your configuration JSON', 'error');
      return;
    }

    let importData;
    try {
      importData = JSON.parse(jsonText);
    } catch (error) {
      this.showExportImportStatus('Invalid JSON format', 'error');
      return;
    }

    // Validate structure
    if (!importData.buckets || !Array.isArray(importData.buckets)) {
      this.showExportImportStatus('Invalid configuration: missing buckets array', 'error');
      return;
    }

    // Validate each bucket has required fields
    for (const bucket of importData.buckets) {
      if (!bucket.accountId || !bucket.bucketName || !bucket.accessKeyId || !bucket.secretAccessKey) {
        this.showExportImportStatus('Invalid bucket configuration: missing required fields', 'error');
        return;
      }
      // Ensure each bucket has an ID
      if (!bucket.id) {
        bucket.id = 'bucket-' + Date.now() + '-' + Math.random().toString(36).substring(2, 11);
      }
    }

    // Save imported settings
    const saveData = {
      buckets: importData.buckets
    };

    if (importData.workerUrl) {
      saveData.workerUrl = importData.workerUrl;
      this.workerUrl.value = importData.workerUrl;
    }

    if (importData.workerToken) {
      saveData.workerToken = importData.workerToken;
      this.workerToken.value = importData.workerToken;
    }

    await new Promise(resolve => {
      chrome.storage.local.set(saveData, resolve);
    });

    this.buckets = importData.buckets;
    this.renderBucketList();

    this.showExportImportStatus(`Imported ${importData.buckets.length} bucket(s) successfully!`, 'success');

    // Close modal after delay
    setTimeout(() => {
      this.hideExportImportModal();
    }, 1500);
  }

  showExportImportStatus(message, type) {
    this.exportImportStatus.textContent = message;
    this.exportImportStatus.className = `status-message ${type}`;
  }

  clearExportImportStatus() {
    this.exportImportStatus.className = 'status-message';
    this.exportImportStatus.textContent = '';
  }
}

// Initialize
document.addEventListener('DOMContentLoaded', () => {
  new OptionsController();
});
