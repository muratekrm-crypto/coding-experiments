/** How much memory a texture takes on the graphics card, roughly: good enough to keep the budget of docs/style.md 1.8. */
import { DepthTexture, FloatType, HalfFloatType, RedFormat, RedIntegerFormat, RGFormat, UnsignedIntType, UnsignedShortType, type Texture } from 'three';

export function textureBytes(texture: Texture | null): number {
  if (!texture) return 0;
  const image = texture.image as { width?: number; height?: number; depth?: number } | { width?: number; height?: number }[] | null;
  const [first] = Array.isArray(image) ? image : [image];
  const { width = 1, height = 1 } = first ?? {};
  const depth = Array.isArray(image) ? image.length : ((image as { depth?: number } | null)?.depth ?? 1);
  const channels = texture instanceof DepthTexture || texture.format === RedFormat || texture.format === RedIntegerFormat ? 1 : texture.format === RGFormat ? 2 : 4;
  const wide = texture.type === FloatType || texture.type === UnsignedIntType ? 4 : texture.type === HalfFloatType || texture.type === UnsignedShortType ? 2 : 1;
  return width * height * depth * channels * wide * (texture.generateMipmaps || texture.mipmaps.length > 1 ? 4 / 3 : 1);
}
