export interface ProfileEdit {
    name: string;
    picture: string;
    bio: string;
    tags: string[];
    private: boolean;
}

export const tagLimit = 12;
export const tagLength = 32;
export const bioLength = 400;

// In the editor an empty value follows Google. Removal explicitly opts out.
export const removedPhoto = 'none';
export const jpegPrefix = 'data:image/jpeg;base64,';
export const maxPhotoLength = 160_000;
