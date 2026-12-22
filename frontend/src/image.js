// Makes a photo small before it is sent: at most 1200 px on the long side, WebP (JPEG where the
// browser cannot write WebP). A 4 MB phone photo becomes ~150 KB, so the shop loads fast on a phone.
const MAX_SIDE = 1200

export async function shrinkImage(file, maxSide = MAX_SIDE) {
  if (!/^image\/(jpeg|png|webp|heic|heif)$/.test(file.type) && !/\.(jpe?g|png|webp|heic)$/i.test(file.name)) {
    throw new Error('Zgjidh një foto (JPEG, PNG ose WebP).')
  }
  let bitmap
  try {
    bitmap = await createImageBitmap(file)
  } catch {
    throw new Error('Kjo foto nuk u hap. Provo një tjetër, ose bëje JPEG.')
  }
  const scale = Math.min(1, maxSide / Math.max(bitmap.width, bitmap.height))
  const canvas = document.createElement('canvas')
  canvas.width = Math.round(bitmap.width * scale)
  canvas.height = Math.round(bitmap.height * scale)
  canvas.getContext('2d').drawImage(bitmap, 0, 0, canvas.width, canvas.height)
  bitmap.close?.()
  const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/webp', 0.82))
  if (blob?.type === 'image/webp') return blob
  return new Promise((resolve) => canvas.toBlob(resolve, 'image/jpeg', 0.85))
}
