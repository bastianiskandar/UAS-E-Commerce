/** Values shared by client and server code. */

export const PASSWORD_MIN_LENGTH = 8;

/** Product photos: what uploads accept. */
export const IMAGE_MAX_BYTES = 3 * 1024 * 1024;
export const IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp'] as const;
