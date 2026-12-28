import { bioLength, jpegPrefix, maxPhotoLength, removedPhoto, tagLength, tagLimit, type ProfileEdit } from '../../shared/profile';

import { uniqueTags } from '../../shared/profile-tags';

export function parseProfile(input: unknown): ProfileEdit | null {
    if (!input || typeof input !== 'object') {
        return null;
    }

    const { name, picture, bio, tags, private: hidden } = input as Partial<ProfileEdit>;
    if (typeof name !== 'string' || !name.trim() || name.length > 80 ||
        typeof picture !== 'string' || picture.length > maxPhotoLength ||
        typeof bio !== 'string' || bio.length > bioLength || typeof hidden !== 'boolean' ||
        !Array.isArray(tags) || tags.length > tagLimit ||
        tags.some(tag => typeof tag !== 'string' || !tag.trim() || tag.length > tagLength)) {
        return null;
    }

    if (picture.startsWith(jpegPrefix)) {
        const encoded = picture.slice(jpegPrefix.length);
        if (!encoded.startsWith('/9j/') || encoded.length % 4 || !/^[A-Za-z0-9+/]+={0,2}$/.test(encoded)) {
            return null;
        }

        if (!atob(encoded).endsWith('\xff\xd9')) {
            return null;
        }
    } else if (picture && picture !== removedPhoto) {
        if (picture.length > 2048) {
            return null;
        }

        try {
            const url = new URL(picture.trim());
            if (url.protocol !== 'https:' || url.username || url.password) {
                return null;
            }
        } catch { return null; }
    }

    return { name: name.trim(), picture: picture.trim(), bio: bio.trim(), tags: uniqueTags(tags), private: hidden };
}
