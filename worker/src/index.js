/**
 * R2 URL Import Worker
 *
 * This worker fetches files from external URLs and uploads them directly to R2
 * without the data passing through the user's browser.
 *
 * It accepts R2 credentials from the request, so no hardcoded bucket configuration
 * is needed. Deploy once, use with any bucket.
 *
 * Uses streaming to handle large files without memory limits.
 */

export default {
  async fetch(request, env, ctx) {
    // Handle CORS preflight
    if (request.method === 'OPTIONS') {
      return handleCORS(request, env);
    }

    // Only allow POST requests
    if (request.method !== 'POST') {
      return jsonResponse({ error: 'Method not allowed' }, 405, request, env);
    }

    // Optional: Check auth token if configured in Worker
    if (env.AUTH_TOKEN) {
      const authHeader = request.headers.get('Authorization');
      const token = authHeader?.replace('Bearer ', '');
      if (token !== env.AUTH_TOKEN) {
        return jsonResponse({ error: 'Unauthorized' }, 401, request, env);
      }
    }

    try {
      const body = await request.json();
      const {
        sourceUrl,
        destinationKey,
        // R2 credentials from the extension
        accountId,
        accessKeyId,
        secretAccessKey,
        bucketName
      } = body;

      // Validate required fields
      if (!sourceUrl || !destinationKey) {
        return jsonResponse({
          error: 'Missing required fields: sourceUrl and destinationKey'
        }, 400, request, env);
      }

      if (!accountId || !accessKeyId || !secretAccessKey || !bucketName) {
        return jsonResponse({
          error: 'Missing R2 credentials: accountId, accessKeyId, secretAccessKey, bucketName'
        }, 400, request, env);
      }

      // Validate URL
      let url;
      try {
        url = new URL(sourceUrl);
      } catch {
        return jsonResponse({ error: 'Invalid source URL' }, 400, request, env);
      }

      // Fetch the source file
      const sourceResponse = await fetch(sourceUrl, {
        headers: {
          'User-Agent': 'R2-URL-Import-Worker/1.0'
        }
      });

      if (!sourceResponse.ok) {
        return jsonResponse({
          error: `Failed to fetch source: HTTP ${sourceResponse.status}`
        }, 502, request, env);
      }

      const contentType = sourceResponse.headers.get('content-type') || 'application/octet-stream';
      const contentLength = sourceResponse.headers.get('content-length');

      // Stream upload to R2 using S3-compatible API with AWS Signature V4
      // Using UNSIGNED-PAYLOAD to allow streaming without buffering
      const r2Endpoint = `https://${accountId}.r2.cloudflarestorage.com`;
      const uploadResult = await streamUploadToR2({
        endpoint: r2Endpoint,
        bucket: bucketName,
        key: destinationKey,
        body: sourceResponse.body,
        contentType: contentType,
        contentLength: contentLength,
        accessKeyId: accessKeyId,
        secretAccessKey: secretAccessKey
      });

      if (!uploadResult.success) {
        return jsonResponse({
          error: uploadResult.error || 'Failed to upload to R2'
        }, 500, request, env);
      }

      return jsonResponse({
        success: true,
        key: destinationKey,
        size: contentLength ? parseInt(contentLength) : null,
        contentType: contentType
      }, 200, request, env);

    } catch (error) {
      console.error('Import error:', error);
      return jsonResponse({
        error: error.message || 'Internal server error'
      }, 500, request, env);
    }
  }
};

/**
 * Stream upload file to R2 using AWS Signature V4 with UNSIGNED-PAYLOAD
 * This allows streaming without loading the entire file into memory
 */
async function streamUploadToR2({ endpoint, bucket, key, body, contentType, contentLength, accessKeyId, secretAccessKey }) {
  const url = `${endpoint}/${bucket}/${encodeURIComponent(key).replace(/%2F/g, '/')}`;
  const method = 'PUT';
  const region = 'auto';
  const service = 's3';

  const now = new Date();
  const amzDate = now.toISOString().replace(/[:-]|\.\d{3}/g, '');
  const dateStamp = amzDate.slice(0, 8);

  // Create canonical request
  const urlObj = new URL(url);
  const canonicalUri = urlObj.pathname;
  const canonicalQueryString = '';

  // Use UNSIGNED-PAYLOAD for streaming - R2 supports this
  const payloadHash = 'UNSIGNED-PAYLOAD';

  const headers = {
    'host': urlObj.host,
    'x-amz-date': amzDate,
    'x-amz-content-sha256': payloadHash,
    'content-type': contentType
  };

  // Add content-length if known (helps R2 allocate resources)
  if (contentLength) {
    headers['content-length'] = contentLength;
  }

  const signedHeaders = Object.keys(headers).sort().join(';');
  const canonicalHeaders = Object.keys(headers)
    .sort()
    .map(k => `${k}:${headers[k]}\n`)
    .join('');

  const canonicalRequest = [
    method,
    canonicalUri,
    canonicalQueryString,
    canonicalHeaders,
    signedHeaders,
    payloadHash
  ].join('\n');

  // Create string to sign
  const algorithm = 'AWS4-HMAC-SHA256';
  const credentialScope = `${dateStamp}/${region}/${service}/aws4_request`;
  const stringToSign = [
    algorithm,
    amzDate,
    credentialScope,
    await sha256Hex(canonicalRequest)
  ].join('\n');

  // Calculate signature
  const signingKey = await getSignatureKey(secretAccessKey, dateStamp, region, service);
  const signature = await hmacHex(signingKey, stringToSign);

  // Create authorization header
  const authorization = `${algorithm} Credential=${accessKeyId}/${credentialScope}, SignedHeaders=${signedHeaders}, Signature=${signature}`;

  // Build request headers
  const requestHeaders = {
    'Authorization': authorization,
    'x-amz-date': amzDate,
    'x-amz-content-sha256': payloadHash,
    'Content-Type': contentType,
    'Host': urlObj.host
  };

  if (contentLength) {
    requestHeaders['Content-Length'] = contentLength;
  }

  // Make the request with streaming body
  try {
    const response = await fetch(url, {
      method: method,
      headers: requestHeaders,
      body: body,
      duplex: 'half' // Required for streaming request bodies
    });

    if (!response.ok) {
      const errorText = await response.text();
      console.error('R2 upload failed:', response.status, errorText);
      return { success: false, error: `R2 upload failed: HTTP ${response.status}` };
    }

    return { success: true };
  } catch (error) {
    console.error('R2 upload error:', error);
    return { success: false, error: error.message };
  }
}

/**
 * SHA256 hash as hex string
 */
async function sha256Hex(data) {
  const buffer = typeof data === 'string'
    ? new TextEncoder().encode(data)
    : data;
  const hash = await crypto.subtle.digest('SHA-256', buffer);
  return Array.from(new Uint8Array(hash))
    .map(b => b.toString(16).padStart(2, '0'))
    .join('');
}

/**
 * HMAC-SHA256
 */
async function hmac(key, data) {
  const keyBuffer = typeof key === 'string'
    ? new TextEncoder().encode(key)
    : key;
  const dataBuffer = typeof data === 'string'
    ? new TextEncoder().encode(data)
    : data;

  const cryptoKey = await crypto.subtle.importKey(
    'raw',
    keyBuffer,
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign']
  );

  return await crypto.subtle.sign('HMAC', cryptoKey, dataBuffer);
}

/**
 * HMAC-SHA256 as hex string
 */
async function hmacHex(key, data) {
  const result = await hmac(key, data);
  return Array.from(new Uint8Array(result))
    .map(b => b.toString(16).padStart(2, '0'))
    .join('');
}

/**
 * Get AWS Signature V4 signing key
 */
async function getSignatureKey(secretKey, dateStamp, region, service) {
  const kDate = await hmac('AWS4' + secretKey, dateStamp);
  const kRegion = await hmac(kDate, region);
  const kService = await hmac(kRegion, service);
  const kSigning = await hmac(kService, 'aws4_request');
  return kSigning;
}

/**
 * Handle CORS preflight request
 */
function handleCORS(request, env) {
  const origin = request.headers.get('Origin') || '*';
  const allowedOrigins = env.ALLOWED_ORIGINS || '*';

  const isAllowed = allowedOrigins === '*' ||
    allowedOrigins.split(',').map(o => o.trim()).includes(origin);

  return new Response(null, {
    status: 204,
    headers: {
      'Access-Control-Allow-Origin': isAllowed ? origin : '',
      'Access-Control-Allow-Methods': 'POST, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type, Authorization',
      'Access-Control-Max-Age': '86400'
    }
  });
}

/**
 * Create JSON response with CORS headers
 */
function jsonResponse(data, status, request, env) {
  const origin = request?.headers?.get('Origin') || '*';
  const allowedOrigins = env?.ALLOWED_ORIGINS || '*';

  const isAllowed = allowedOrigins === '*' ||
    allowedOrigins.split(',').map(o => o.trim()).includes(origin);

  return new Response(JSON.stringify(data), {
    status,
    headers: {
      'Content-Type': 'application/json',
      'Access-Control-Allow-Origin': isAllowed ? origin : '*',
      'Access-Control-Allow-Methods': 'POST, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type, Authorization'
    }
  });
}
