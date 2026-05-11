import { supabase } from './supabase';

/**
 * Uploads a file to Supabase Storage
 * @param file The file to upload
 * @param bucket The bucket name (e.g., 'avatars', 'chat')
 * @param path The path within the bucket (e.g., 'user-id/filename.jpg')
 * @returns The public URL of the uploaded file
 */
export async function uploadFile(file: File, bucket: string, path: string): Promise<string> {
  try {
    // 1. Upload the file
    const { data, error: uploadError } = await supabase.storage
      .from(bucket)
      .upload(path, file, {
        upsert: true,
        cacheControl: '3600',
      });

    if (uploadError) {
      console.error('Upload error:', uploadError);
      if (uploadError.message.includes('Bucket not found')) {
        throw new Error(`O bucket '${bucket}' não foi encontrado. Por favor, crie o bucket '${bucket}' no painel de Storage do seu Supabase e certifique-se de que ele seja público.`);
      }
      throw new Error(`Erro ao fazer upload: ${uploadError.message}`);
    }

    // 2. Get the public URL
    const { data: { publicUrl } } = supabase.storage
      .from(bucket)
      .getPublicUrl(path);

    return publicUrl;
  } catch (error: any) {
    console.error('Storage error:', error);
    throw error;
  }
}
