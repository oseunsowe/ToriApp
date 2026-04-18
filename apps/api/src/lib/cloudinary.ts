import { v2 as cloudinary } from 'cloudinary';
import sharp from 'sharp';

cloudinary.config({
  cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
  api_key: process.env.CLOUDINARY_API_KEY,
  api_secret: process.env.CLOUDINARY_API_SECRET,
  secure: true,
});

/**
 * Upload a user avatar.
 * Resizes to 256×256, converts to WebP, returns the CDN URL.
 */
export async function uploadAvatar(userId: string, buffer: Buffer, _mimeType: string): Promise<string> {
  // Compress with sharp before upload
  const compressed = await sharp(buffer)
    .resize(256, 256, { fit: 'cover', position: 'centre' })
    .webp({ quality: 85 })
    .toBuffer();

  return new Promise((resolve, reject) => {
    const uploadStream = cloudinary.uploader.upload_stream(
      {
        folder: 'toriapp/avatars',
        public_id: `user_${userId}`,
        overwrite: true,
        resource_type: 'image',
        format: 'webp',
        transformation: [{ quality: 'auto', fetch_format: 'auto' }],
      },
      (err, result) => {
        if (err || !result) return reject(err ?? new Error('Upload failed'));
        resolve(result.secure_url);
      }
    );
    uploadStream.end(compressed);
  });
}

/**
 * Upload any media (images, video thumbnails).
 * Returns { url, thumbnailUrl } for media types.
 */
export async function uploadMedia(
  userId: string,
  buffer: Buffer,
  mimeType: string,
  conversationId: string
): Promise<{ url: string; thumbnailUrl?: string }> {
  const resourceType = mimeType.startsWith('video/') ? 'video' : 'image';

  return new Promise((resolve, reject) => {
    const uploadStream = cloudinary.uploader.upload_stream(
      {
        folder: `toriapp/media/${conversationId}`,
        public_id: `${userId}_${Date.now()}`,
        resource_type: resourceType,
        format: mimeType.startsWith('video/') ? undefined : 'webp',
        transformation: mimeType.startsWith('image/')
          ? [{ quality: 'auto', fetch_format: 'auto', width: 1200, crop: 'limit' }]
          : undefined,
      },
      (err, result) => {
        if (err || !result) return reject(err ?? new Error('Upload failed'));
        resolve({
          url: result.secure_url,
          thumbnailUrl: resourceType === 'video'
            ? cloudinary.url(result.public_id, { resource_type: 'video', format: 'jpg', transformation: [{ width: 400, height: 300, crop: 'fill' }] })
            : undefined,
        });
      }
    );
    uploadStream.end(buffer);
  });
}
