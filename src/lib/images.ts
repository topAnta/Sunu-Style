import { supabase } from './supabase'

export const BUCKET = 'product-images'

export function publicImageUrl(storagePath: string) {
  if (!supabase) return ''
  return supabase.storage.from(BUCKET).getPublicUrl(storagePath).data.publicUrl
}

/** Réduit une photo de téléphone (souvent 4–12 Mo) à 1600 px max en JPEG, sous la limite de 5 Mo. */
export async function shrinkImage(file: File, maxSide = 1600, quality = 0.85): Promise<Blob> {
  try {
    const bitmap = await createImageBitmap(file)
    const scale = Math.min(1, maxSide / Math.max(bitmap.width, bitmap.height))
    const canvas = document.createElement('canvas')
    canvas.width = Math.round(bitmap.width * scale)
    canvas.height = Math.round(bitmap.height * scale)
    canvas.getContext('2d')!.drawImage(bitmap, 0, 0, canvas.width, canvas.height)
    bitmap.close()
    const blob = await new Promise<Blob | null>(resolve => canvas.toBlob(resolve, 'image/jpeg', quality))
    return blob ?? file
  } catch {
    return file
  }
}

/** Supprime les fichiers d'un produit dans le stockage (best effort). */
export async function removeStorageFiles(paths: string[]) {
  if (!supabase || paths.length === 0) return
  await supabase.storage.from(BUCKET).remove(paths)
}
