/**
 * R2 Client - Cloudflare R2 API integration using S3-compatible API
 */
class R2Client {
  constructor() {
    this.accountId = null;
    this.accessKeyId = null;
    this.secretAccessKey = null;
    this.bucketName = null;
    this.endpoint = null;
    this.publicUrl = null;
    this.buckets = [];
    this.currentBucketId = null;
  }

  /**
   * Initialize the client with credentials from storage
   */
  async init() {
    const config = await this.getConfig();
    this.buckets = config.buckets || [];
    this.currentBucketId = config.currentBucketId || null;

    // If we have buckets, use the current one or the first one
    if (this.buckets.length > 0) {
      const bucket = this.currentBucketId
        ? this.buckets.find(b => b.id === this.currentBucketId)
        : this.buckets[0];

      if (bucket) {
        return this.setBucket(bucket.id);
      }
    }

    // Legacy support: check for old single-bucket config
    if (config.accountId && config.accessKeyId && config.secretAccessKey && config.bucketName) {
      // Migrate to new format
      const legacyBucket = {
        id: 'legacy-' + Date.now(),
        name: config.bucketName,
        accountId: config.accountId,
        accessKeyId: config.accessKeyId,
        secretAccessKey: config.secretAccessKey,
        bucketName: config.bucketName,
        publicUrl: config.publicUrl || ''
      };
      this.buckets = [legacyBucket];
      await this.saveBuckets();
      return this.setBucket(legacyBucket.id);
    }

    return false;
  }

  /**
   * Get all configured buckets
   */
  getBuckets() {
    return this.buckets;
  }

  /**
   * Get current bucket config
   */
  getCurrentBucket() {
    if (!this.currentBucketId) return null;
    return this.buckets.find(b => b.id === this.currentBucketId) || null;
  }

  /**
   * Set the active bucket
   */
  async setBucket(bucketId) {
    const bucket = this.buckets.find(b => b.id === bucketId);
    if (!bucket) return false;

    this.currentBucketId = bucketId;
    this.accountId = bucket.accountId;
    this.accessKeyId = bucket.accessKeyId;
    this.secretAccessKey = bucket.secretAccessKey;
    this.bucketName = bucket.bucketName;
    this.endpoint = `https://${bucket.accountId}.r2.cloudflarestorage.com`;
    this.publicUrl = bucket.publicUrl || null;

    // Save current bucket selection
    await new Promise(resolve => {
      chrome.storage.local.set({ currentBucketId: bucketId }, resolve);
    });

    return true;
  }

  /**
   * Add a new bucket configuration
   */
  async addBucket(bucketConfig) {
    const bucket = {
      id: 'bucket-' + Date.now(),
      ...bucketConfig
    };
    this.buckets.push(bucket);
    await this.saveBuckets();
    return bucket;
  }

  /**
   * Update an existing bucket configuration
   */
  async updateBucket(bucketId, bucketConfig) {
    const index = this.buckets.findIndex(b => b.id === bucketId);
    if (index === -1) return false;

    this.buckets[index] = { ...this.buckets[index], ...bucketConfig };
    await this.saveBuckets();

    // If this is the current bucket, update the active config
    if (this.currentBucketId === bucketId) {
      await this.setBucket(bucketId);
    }

    return true;
  }

  /**
   * Remove a bucket configuration
   */
  async removeBucket(bucketId) {
    this.buckets = this.buckets.filter(b => b.id !== bucketId);
    await this.saveBuckets();

    // If we removed the current bucket, switch to another one
    if (this.currentBucketId === bucketId) {
      if (this.buckets.length > 0) {
        await this.setBucket(this.buckets[0].id);
      } else {
        this.currentBucketId = null;
        this.accountId = null;
        this.accessKeyId = null;
        this.secretAccessKey = null;
        this.bucketName = null;
        this.endpoint = null;
        this.publicUrl = null;
      }
    }

    return true;
  }

  /**
   * Save buckets to storage
   */
  async saveBuckets() {
    return new Promise(resolve => {
      chrome.storage.local.set({ buckets: this.buckets }, resolve);
    });
  }

  /**
   * Get configuration from Chrome storage
   */
  async getConfig() {
    return new Promise((resolve) => {
      chrome.storage.local.get(
        ['accountId', 'accessKeyId', 'secretAccessKey', 'bucketName', 'publicUrl', 'buckets', 'currentBucketId'],
        (result) => resolve(result)
      );
    });
  }

  /**
   * Check if client is configured
   */
  isConfigured() {
    return !!(this.accountId && this.accessKeyId && this.secretAccessKey && this.bucketName);
  }

  /**
   * Check if any buckets are configured
   */
  hasBuckets() {
    return this.buckets.length > 0;
  }

  /**
   * Generate AWS Signature Version 4 headers
   */
  async signRequest(method, path, headers = {}, payload = '') {
    const service = 's3';
    const region = 'auto';
    const host = `${this.accountId}.r2.cloudflarestorage.com`;
    const datetime = new Date().toISOString().replace(/[:-]|\.\d{3}/g, '');
    const date = datetime.substring(0, 8);

    // Create canonical request
    const canonicalUri = path;
    const canonicalQueryString = '';

    const payloadHash = await this.sha256(payload);

    const signedHeaders = {
      host: host,
      'x-amz-content-sha256': payloadHash,
      'x-amz-date': datetime,
      ...headers
    };

    const sortedHeaderKeys = Object.keys(signedHeaders).sort();
    const canonicalHeaders = sortedHeaderKeys
      .map(key => `${key.toLowerCase()}:${signedHeaders[key]}\n`)
      .join('');
    const signedHeadersString = sortedHeaderKeys.map(k => k.toLowerCase()).join(';');

    const canonicalRequest = [
      method,
      canonicalUri,
      canonicalQueryString,
      canonicalHeaders,
      signedHeadersString,
      payloadHash
    ].join('\n');

    // Create string to sign
    const credentialScope = `${date}/${region}/${service}/aws4_request`;
    const stringToSign = [
      'AWS4-HMAC-SHA256',
      datetime,
      credentialScope,
      await this.sha256(canonicalRequest)
    ].join('\n');

    // Calculate signature
    const signingKey = await this.getSignatureKey(date, region, service);
    const signature = await this.hmacHex(signingKey, stringToSign);

    // Create authorization header
    const authorization = [
      `AWS4-HMAC-SHA256 Credential=${this.accessKeyId}/${credentialScope}`,
      `SignedHeaders=${signedHeadersString}`,
      `Signature=${signature}`
    ].join(', ');

    return {
      Authorization: authorization,
      'x-amz-date': datetime,
      'x-amz-content-sha256': payloadHash,
      Host: host
    };
  }

  /**
   * SHA256 hash
   */
  async sha256(message) {
    const msgBuffer = new TextEncoder().encode(message);
    const hashBuffer = await crypto.subtle.digest('SHA-256', msgBuffer);
    return Array.from(new Uint8Array(hashBuffer))
      .map(b => b.toString(16).padStart(2, '0'))
      .join('');
  }

  /**
   * HMAC-SHA256
   */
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

  /**
   * HMAC-SHA256 returning hex string
   */
  async hmacHex(key, message) {
    const result = await this.hmac(key, message);
    return Array.from(result)
      .map(b => b.toString(16).padStart(2, '0'))
      .join('');
  }

  /**
   * Get signing key for AWS Signature V4
   */
  async getSignatureKey(date, region, service) {
    const kDate = await this.hmac('AWS4' + this.secretAccessKey, date);
    const kRegion = await this.hmac(kDate, region);
    const kService = await this.hmac(kRegion, service);
    const kSigning = await this.hmac(kService, 'aws4_request');
    return kSigning;
  }

  /**
   * Make an authenticated request to R2
   */
  async request(method, path, options = {}) {
    const url = `${this.endpoint}/${this.bucketName}${path}`;
    const headers = await this.signRequest(method, `/${this.bucketName}${path}`, options.headers || {}, options.body || '');

    const response = await fetch(url, {
      method,
      headers: {
        ...headers,
        ...options.headers
      },
      body: options.body
    });

    return response;
  }

  /**
   * List objects in a prefix (folder)
   */
  async listObjects(prefix = '', delimiter = '/') {
    const params = new URLSearchParams();
    if (prefix) params.set('prefix', prefix);
    if (delimiter) params.set('delimiter', delimiter);
    params.set('list-type', '2');

    const path = `?${params.toString()}`;
    const url = `${this.endpoint}/${this.bucketName}${path}`;

    // For list operations, we need to sign with the full query string
    const host = `${this.accountId}.r2.cloudflarestorage.com`;
    const datetime = new Date().toISOString().replace(/[:-]|\.\d{3}/g, '');
    const date = datetime.substring(0, 8);
    const service = 's3';
    const region = 'auto';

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

    // Build canonical query string
    const sortedParams = [...params.entries()].sort((a, b) => a[0].localeCompare(b[0]));
    const canonicalQueryString = sortedParams
      .map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(v)}`)
      .join('&');

    const canonicalRequest = [
      'GET',
      `/${this.bucketName}`,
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

    const signingKey = await this.getSignatureKey(date, region, service);
    const signature = await this.hmacHex(signingKey, stringToSign);

    const authorization = [
      `AWS4-HMAC-SHA256 Credential=${this.accessKeyId}/${credentialScope}`,
      `SignedHeaders=${signedHeadersString}`,
      `Signature=${signature}`
    ].join(', ');

    const response = await fetch(url, {
      method: 'GET',
      headers: {
        Authorization: authorization,
        'x-amz-date': datetime,
        'x-amz-content-sha256': payloadHash,
        Host: host
      }
    });

    if (!response.ok) {
      const text = await response.text();
      throw new Error(`Failed to list objects: ${response.status} - ${text}`);
    }

    const text = await response.text();
    return this.parseListResponse(text, prefix);
  }

  /**
   * Parse XML response from list objects
   */
  parseListResponse(xmlText, currentPrefix) {
    const parser = new DOMParser();
    const doc = parser.parseFromString(xmlText, 'text/xml');

    const items = [];

    // Parse common prefixes (folders)
    const prefixes = doc.getElementsByTagName('CommonPrefixes');
    for (const prefix of prefixes) {
      const prefixValue = prefix.getElementsByTagName('Prefix')[0]?.textContent || '';
      const name = prefixValue.replace(currentPrefix, '').replace(/\/$/, '');
      if (name) {
        items.push({
          type: 'folder',
          name: name,
          key: prefixValue,
          size: null,
          lastModified: null
        });
      }
    }

    // Parse contents (files)
    const contents = doc.getElementsByTagName('Contents');
    for (const content of contents) {
      const key = content.getElementsByTagName('Key')[0]?.textContent || '';
      const name = key.replace(currentPrefix, '');

      // Skip if this is the "folder" marker
      if (!name || name.endsWith('/')) continue;

      const size = parseInt(content.getElementsByTagName('Size')[0]?.textContent || '0', 10);
      const lastModified = content.getElementsByTagName('LastModified')[0]?.textContent || '';

      items.push({
        type: 'file',
        name: name,
        key: key,
        size: size,
        lastModified: lastModified ? new Date(lastModified) : null
      });
    }

    return items;
  }

  /**
   * Upload a file
   */
  async uploadFile(key, file, onProgress) {
    const url = `${this.endpoint}/${this.bucketName}/${encodeURIComponent(key).replace(/%2F/g, '/')}`;
    const host = `${this.accountId}.r2.cloudflarestorage.com`;
    const datetime = new Date().toISOString().replace(/[:-]|\.\d{3}/g, '');
    const date = datetime.substring(0, 8);
    const service = 's3';
    const region = 'auto';

    // Read file content
    const arrayBuffer = await file.arrayBuffer();
    const uint8Array = new Uint8Array(arrayBuffer);

    // Calculate content hash
    const hashBuffer = await crypto.subtle.digest('SHA-256', uint8Array);
    const payloadHash = Array.from(new Uint8Array(hashBuffer))
      .map(b => b.toString(16).padStart(2, '0'))
      .join('');

    const contentType = file.type || 'application/octet-stream';

    const signedHeaders = {
      'content-type': contentType,
      host: host,
      'x-amz-content-sha256': payloadHash,
      'x-amz-date': datetime
    };

    const sortedHeaderKeys = Object.keys(signedHeaders).sort();
    const canonicalHeaders = sortedHeaderKeys
      .map(key => `${key.toLowerCase()}:${signedHeaders[key]}\n`)
      .join('');
    const signedHeadersString = sortedHeaderKeys.map(k => k.toLowerCase()).join(';');

    const canonicalRequest = [
      'PUT',
      `/${this.bucketName}/${encodeURIComponent(key).replace(/%2F/g, '/')}`,
      '',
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

    const signingKey = await this.getSignatureKey(date, region, service);
    const signature = await this.hmacHex(signingKey, stringToSign);

    const authorization = [
      `AWS4-HMAC-SHA256 Credential=${this.accessKeyId}/${credentialScope}`,
      `SignedHeaders=${signedHeadersString}`,
      `Signature=${signature}`
    ].join(', ');

    // Use XMLHttpRequest for progress tracking
    return new Promise((resolve, reject) => {
      const xhr = new XMLHttpRequest();
      xhr.open('PUT', url, true);
      xhr.setRequestHeader('Authorization', authorization);
      xhr.setRequestHeader('x-amz-date', datetime);
      xhr.setRequestHeader('x-amz-content-sha256', payloadHash);
      xhr.setRequestHeader('Host', host);
      xhr.setRequestHeader('Content-Type', contentType);

      xhr.upload.onprogress = (e) => {
        if (e.lengthComputable && onProgress) {
          onProgress(e.loaded / e.total);
        }
      };

      xhr.onload = () => {
        if (xhr.status >= 200 && xhr.status < 300) {
          resolve({ success: true });
        } else {
          reject(new Error(`Upload failed: ${xhr.status} - ${xhr.responseText}`));
        }
      };

      xhr.onerror = () => reject(new Error('Upload failed: Network error'));
      xhr.send(file);
    });
  }

  /**
   * Delete an object
   */
  async deleteObject(key) {
    const url = `${this.endpoint}/${this.bucketName}/${encodeURIComponent(key).replace(/%2F/g, '/')}`;
    const host = `${this.accountId}.r2.cloudflarestorage.com`;
    const datetime = new Date().toISOString().replace(/[:-]|\.\d{3}/g, '');
    const date = datetime.substring(0, 8);
    const service = 's3';
    const region = 'auto';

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

    const canonicalRequest = [
      'DELETE',
      `/${this.bucketName}/${encodeURIComponent(key).replace(/%2F/g, '/')}`,
      '',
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

    const signingKey = await this.getSignatureKey(date, region, service);
    const signature = await this.hmacHex(signingKey, stringToSign);

    const authorization = [
      `AWS4-HMAC-SHA256 Credential=${this.accessKeyId}/${credentialScope}`,
      `SignedHeaders=${signedHeadersString}`,
      `Signature=${signature}`
    ].join(', ');

    const response = await fetch(url, {
      method: 'DELETE',
      headers: {
        Authorization: authorization,
        'x-amz-date': datetime,
        'x-amz-content-sha256': payloadHash,
        Host: host
      }
    });

    if (!response.ok && response.status !== 204) {
      const text = await response.text();
      throw new Error(`Failed to delete: ${response.status} - ${text}`);
    }

    return { success: true };
  }

  /**
   * Get a pre-signed URL for downloading
   */
  async getDownloadUrl(key, expiresIn = 3600) {
    const host = `${this.accountId}.r2.cloudflarestorage.com`;
    const datetime = new Date().toISOString().replace(/[:-]|\.\d{3}/g, '');
    const date = datetime.substring(0, 8);
    const service = 's3';
    const region = 'auto';

    const credentialScope = `${date}/${region}/${service}/aws4_request`;
    const credential = `${this.accessKeyId}/${credentialScope}`;

    const params = new URLSearchParams();
    params.set('X-Amz-Algorithm', 'AWS4-HMAC-SHA256');
    params.set('X-Amz-Credential', credential);
    params.set('X-Amz-Date', datetime);
    params.set('X-Amz-Expires', expiresIn.toString());
    params.set('X-Amz-SignedHeaders', 'host');

    const sortedParams = [...params.entries()].sort((a, b) => a[0].localeCompare(b[0]));
    const canonicalQueryString = sortedParams
      .map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(v)}`)
      .join('&');

    const canonicalRequest = [
      'GET',
      `/${this.bucketName}/${encodeURIComponent(key).replace(/%2F/g, '/')}`,
      canonicalQueryString,
      `host:${host}\n`,
      'host',
      'UNSIGNED-PAYLOAD'
    ].join('\n');

    const stringToSign = [
      'AWS4-HMAC-SHA256',
      datetime,
      credentialScope,
      await this.sha256(canonicalRequest)
    ].join('\n');

    const signingKey = await this.getSignatureKey(date, region, service);
    const signature = await this.hmacHex(signingKey, stringToSign);

    params.set('X-Amz-Signature', signature);

    return `https://${host}/${this.bucketName}/${encodeURIComponent(key).replace(/%2F/g, '/')}?${params.toString()}`;
  }

  /**
   * Get public URL if configured
   */
  getPublicUrl(key) {
    if (this.publicUrl) {
      return `${this.publicUrl.replace(/\/$/, '')}/${key}`;
    }
    return null;
  }

  /**
   * Create a folder (empty object with trailing slash)
   */
  async createFolder(path) {
    const key = path.endsWith('/') ? path : path + '/';
    const url = `${this.endpoint}/${this.bucketName}/${encodeURIComponent(key).replace(/%2F/g, '/')}`;
    const host = `${this.accountId}.r2.cloudflarestorage.com`;
    const datetime = new Date().toISOString().replace(/[:-]|\.\d{3}/g, '');
    const date = datetime.substring(0, 8);
    const service = 's3';
    const region = 'auto';

    const payloadHash = await this.sha256('');

    const signedHeaders = {
      'content-length': '0',
      host: host,
      'x-amz-content-sha256': payloadHash,
      'x-amz-date': datetime
    };

    const sortedHeaderKeys = Object.keys(signedHeaders).sort();
    const canonicalHeaders = sortedHeaderKeys
      .map(key => `${key.toLowerCase()}:${signedHeaders[key]}\n`)
      .join('');
    const signedHeadersString = sortedHeaderKeys.map(k => k.toLowerCase()).join(';');

    const canonicalRequest = [
      'PUT',
      `/${this.bucketName}/${encodeURIComponent(key).replace(/%2F/g, '/')}`,
      '',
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

    const signingKey = await this.getSignatureKey(date, region, service);
    const signature = await this.hmacHex(signingKey, stringToSign);

    const authorization = [
      `AWS4-HMAC-SHA256 Credential=${this.accessKeyId}/${credentialScope}`,
      `SignedHeaders=${signedHeadersString}`,
      `Signature=${signature}`
    ].join(', ');

    const response = await fetch(url, {
      method: 'PUT',
      headers: {
        Authorization: authorization,
        'x-amz-date': datetime,
        'x-amz-content-sha256': payloadHash,
        'Content-Length': '0',
        Host: host
      }
    });

    if (!response.ok) {
      const text = await response.text();
      throw new Error(`Failed to create folder: ${response.status} - ${text}`);
    }

    return { success: true };
  }

  /**
   * Copy/rename an object
   */
  async copyObject(sourceKey, destinationKey) {
    const url = `${this.endpoint}/${this.bucketName}/${encodeURIComponent(destinationKey).replace(/%2F/g, '/')}`;
    const host = `${this.accountId}.r2.cloudflarestorage.com`;
    const datetime = new Date().toISOString().replace(/[:-]|\.\d{3}/g, '');
    const date = datetime.substring(0, 8);
    const service = 's3';
    const region = 'auto';

    const payloadHash = await this.sha256('');
    const copySource = `/${this.bucketName}/${encodeURIComponent(sourceKey).replace(/%2F/g, '/')}`;

    const signedHeaders = {
      host: host,
      'x-amz-content-sha256': payloadHash,
      'x-amz-copy-source': copySource,
      'x-amz-date': datetime
    };

    const sortedHeaderKeys = Object.keys(signedHeaders).sort();
    const canonicalHeaders = sortedHeaderKeys
      .map(key => `${key.toLowerCase()}:${signedHeaders[key]}\n`)
      .join('');
    const signedHeadersString = sortedHeaderKeys.map(k => k.toLowerCase()).join(';');

    const canonicalRequest = [
      'PUT',
      `/${this.bucketName}/${encodeURIComponent(destinationKey).replace(/%2F/g, '/')}`,
      '',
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

    const signingKey = await this.getSignatureKey(date, region, service);
    const signature = await this.hmacHex(signingKey, stringToSign);

    const authorization = [
      `AWS4-HMAC-SHA256 Credential=${this.accessKeyId}/${credentialScope}`,
      `SignedHeaders=${signedHeadersString}`,
      `Signature=${signature}`
    ].join(', ');

    const response = await fetch(url, {
      method: 'PUT',
      headers: {
        Authorization: authorization,
        'x-amz-date': datetime,
        'x-amz-content-sha256': payloadHash,
        'x-amz-copy-source': copySource,
        Host: host
      }
    });

    if (!response.ok) {
      const text = await response.text();
      throw new Error(`Failed to copy: ${response.status} - ${text}`);
    }

    return { success: true };
  }

  /**
   * Rename an object (copy + delete)
   */
  async renameObject(oldKey, newKey) {
    await this.copyObject(oldKey, newKey);
    await this.deleteObject(oldKey);
    return { success: true };
  }
}

// Export for use in other files
window.R2Client = R2Client;
