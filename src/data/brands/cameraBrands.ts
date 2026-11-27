export type CameraBrandId =
  | 'auto'
  | 'none'
  | 'generic'
  // Smartphones
  | 'apple'
  | 'samsung'
  | 'google-pixel'
  | 'xiaomi'
  | 'huawei'
  | 'oppo'
  | 'vivo'
  | 'oneplus'
  | 'motorola'
  | 'honor'
  | 'nothing'
  | 'sony-xperia'
  | 'redmi'
  | 'poco'
  | 'realme'
  | 'iqoo'
  | 'tecno'
  | 'infinix'
  | 'asus'
  | 'nokia'
  | 'lenovo'
  | 'lava'
  | 'micromax'
  | 'htc'
  // Cameras & Optics
  | 'canon'
  | 'nikon'
  | 'sony'
  | 'fujifilm'
  | 'leica'
  | 'panasonic'
  | 'olympus'
  | 'om-system'
  | 'hasselblad'
  | 'ricoh'
  | 'pentax'
  | 'sigma'
  | 'kodak'
  | 'polaroid'
  | 'gopro'
  | 'dji'
  | 'insta360'
  | 'blackmagic-design'
  | 'red-digital-cinema'
  | 'zeiss'
  | 'tamron'
  | 'tokina'
  | 'samyang'
  | 'laowa'
  | 'yashica'
  | 'konica-minolta';

export interface CameraBrandDefinition {
  id: Exclude<CameraBrandId, 'auto' | 'none'>;
  name: string;
  shortLabel: string;
  category: 'smartphone' | 'camera' | 'generic';
  pngPath: string;
}

const S = (id: string) => `/assets/camera-brands/smartphones/${id}.png`;
const C = (id: string) => `/assets/camera-brands/cameras/${id}.png`;

export const CAMERA_BRANDS: Record<
  Exclude<CameraBrandId, 'auto' | 'none'>,
  CameraBrandDefinition
> = {
  // Smartphones (Global)
  'apple': { id: 'apple', name: 'Apple iPhone', shortLabel: 'Apple', category: 'smartphone', pngPath: S('apple') },
  'samsung': { id: 'samsung', name: 'Samsung Galaxy', shortLabel: 'Samsung', category: 'smartphone', pngPath: S('samsung') },
  'google-pixel': { id: 'google-pixel', name: 'Google Pixel', shortLabel: 'Google Pixel', category: 'smartphone', pngPath: S('google-pixel') },
  'xiaomi': { id: 'xiaomi', name: 'Xiaomi', shortLabel: 'Xiaomi', category: 'smartphone', pngPath: S('xiaomi') },
  'huawei': { id: 'huawei', name: 'Huawei', shortLabel: 'Huawei', category: 'smartphone', pngPath: S('huawei') },
  'oppo': { id: 'oppo', name: 'OPPO', shortLabel: 'OPPO', category: 'smartphone', pngPath: S('oppo') },
  'vivo': { id: 'vivo', name: 'Vivo', shortLabel: 'Vivo', category: 'smartphone', pngPath: S('vivo') },
  'oneplus': { id: 'oneplus', name: 'OnePlus', shortLabel: 'OnePlus', category: 'smartphone', pngPath: S('oneplus') },
  'motorola': { id: 'motorola', name: 'Motorola', shortLabel: 'Motorola', category: 'smartphone', pngPath: S('motorola') },
  'honor': { id: 'honor', name: 'Honor', shortLabel: 'Honor', category: 'smartphone', pngPath: S('honor') },
  'nothing': { id: 'nothing', name: 'Nothing', shortLabel: 'Nothing', category: 'smartphone', pngPath: S('nothing') },
  'sony-xperia': { id: 'sony-xperia', name: 'Sony Xperia', shortLabel: 'Xperia', category: 'smartphone', pngPath: S('sony-xperia') },
  // Smartphones (India & Asia)
  'redmi': { id: 'redmi', name: 'Redmi', shortLabel: 'Redmi', category: 'smartphone', pngPath: S('redmi') },
  'poco': { id: 'poco', name: 'POCO', shortLabel: 'POCO', category: 'smartphone', pngPath: S('poco') },
  'realme': { id: 'realme', name: 'Realme', shortLabel: 'Realme', category: 'smartphone', pngPath: S('realme') },
  'iqoo': { id: 'iqoo', name: 'iQOO', shortLabel: 'iQOO', category: 'smartphone', pngPath: S('iqoo') },
  'tecno': { id: 'tecno', name: 'Tecno', shortLabel: 'Tecno', category: 'smartphone', pngPath: S('tecno') },
  'infinix': { id: 'infinix', name: 'Infinix', shortLabel: 'Infinix', category: 'smartphone', pngPath: S('infinix') },
  'asus': { id: 'asus', name: 'ASUS', shortLabel: 'ASUS', category: 'smartphone', pngPath: S('asus') },
  'nokia': { id: 'nokia', name: 'Nokia', shortLabel: 'Nokia', category: 'smartphone', pngPath: S('nokia') },
  'lenovo': { id: 'lenovo', name: 'Lenovo', shortLabel: 'Lenovo', category: 'smartphone', pngPath: S('lenovo') },
  'lava': { id: 'lava', name: 'Lava', shortLabel: 'Lava', category: 'smartphone', pngPath: S('lava') },
  'micromax': { id: 'micromax', name: 'Micromax', shortLabel: 'Micromax', category: 'smartphone', pngPath: S('micromax') },
  'htc': { id: 'htc', name: 'HTC', shortLabel: 'HTC', category: 'smartphone', pngPath: S('htc') },

  // Major Cameras
  'canon': { id: 'canon', name: 'Canon', shortLabel: 'Canon', category: 'camera', pngPath: C('canon') },
  'nikon': { id: 'nikon', name: 'Nikon', shortLabel: 'Nikon', category: 'camera', pngPath: C('nikon') },
  'sony': { id: 'sony', name: 'Sony α', shortLabel: 'Sony', category: 'camera', pngPath: C('sony') },
  'fujifilm': { id: 'fujifilm', name: 'Fujifilm', shortLabel: 'Fujifilm', category: 'camera', pngPath: C('fujifilm') },
  'leica': { id: 'leica', name: 'Leica', shortLabel: 'Leica', category: 'camera', pngPath: C('leica') },
  'panasonic': { id: 'panasonic', name: 'Panasonic Lumix', shortLabel: 'Lumix', category: 'camera', pngPath: C('panasonic') },
  'olympus': { id: 'olympus', name: 'Olympus', shortLabel: 'Olympus', category: 'camera', pngPath: C('olympus') },
  'om-system': { id: 'om-system', name: 'OM System', shortLabel: 'OM System', category: 'camera', pngPath: C('om-system') },
  'hasselblad': { id: 'hasselblad', name: 'Hasselblad', shortLabel: 'Hasselblad', category: 'camera', pngPath: C('hasselblad') },
  'ricoh': { id: 'ricoh', name: 'Ricoh', shortLabel: 'Ricoh', category: 'camera', pngPath: C('ricoh') },
  'pentax': { id: 'pentax', name: 'Pentax', shortLabel: 'Pentax', category: 'camera', pngPath: C('pentax') },

  // Additional Photography & Cinema Brands
  'sigma': { id: 'sigma', name: 'Sigma', shortLabel: 'Sigma', category: 'camera', pngPath: C('sigma') },
  'kodak': { id: 'kodak', name: 'Kodak', shortLabel: 'Kodak', category: 'camera', pngPath: C('kodak') },
  'polaroid': { id: 'polaroid', name: 'Polaroid', shortLabel: 'Polaroid', category: 'camera', pngPath: C('polaroid') },
  'gopro': { id: 'gopro', name: 'GoPro', shortLabel: 'GoPro', category: 'camera', pngPath: C('gopro') },
  'dji': { id: 'dji', name: 'DJI', shortLabel: 'DJI', category: 'camera', pngPath: C('dji') },
  'insta360': { id: 'insta360', name: 'Insta360', shortLabel: 'Insta360', category: 'camera', pngPath: C('insta360') },
  'blackmagic-design': { id: 'blackmagic-design', name: 'Blackmagic Design', shortLabel: 'Blackmagic', category: 'camera', pngPath: C('blackmagic-design') },
  'red-digital-cinema': { id: 'red-digital-cinema', name: 'RED Digital Cinema', shortLabel: 'RED', category: 'camera', pngPath: C('red-digital-cinema') },
  'zeiss': { id: 'zeiss', name: 'ZEISS', shortLabel: 'ZEISS', category: 'camera', pngPath: C('zeiss') },
  'tamron': { id: 'tamron', name: 'Tamron', shortLabel: 'Tamron', category: 'camera', pngPath: C('tamron') },
  'tokina': { id: 'tokina', name: 'Tokina', shortLabel: 'Tokina', category: 'camera', pngPath: C('tokina') },
  'samyang': { id: 'samyang', name: 'Samyang (Generic Fallback)', shortLabel: 'Samyang', category: 'camera', pngPath: '/assets/camera-brands/generic-camera.png' },
  'laowa': { id: 'laowa', name: 'Laowa', shortLabel: 'Laowa', category: 'camera', pngPath: C('laowa') },
  'yashica': { id: 'yashica', name: 'Yashica', shortLabel: 'Yashica', category: 'camera', pngPath: C('yashica') },
  'konica-minolta': { id: 'konica-minolta', name: 'Konica Minolta', shortLabel: 'Konica Minolta', category: 'camera', pngPath: C('konica-minolta') },

  'generic': { id: 'generic', name: 'Generic Camera', shortLabel: 'Camera', category: 'generic', pngPath: '/assets/camera-brands/generic-camera.png' },
};

export function detectCameraBrand(
  make: string | null,
  model: string | null
): Exclude<CameraBrandId, 'auto' | 'none'> {
  const combined = `${make ?? ''} ${model ?? ''}`.toLowerCase().trim();
  if (!combined) return 'generic';

  // Specific smartphone & sub-brand detection first
  if (combined.includes('google') || combined.includes('pixel')) return 'google-pixel';
  if (combined.includes('apple') || combined.includes('iphone')) return 'apple';
  if (combined.includes('samsung') || combined.includes('galaxy') || /\bsm-[a-z0-9]+/i.test(combined)) return 'samsung';
  if (combined.includes('redmi')) return 'redmi';
  if (combined.includes('poco')) return 'poco';
  if (combined.includes('xiaomi') || /\bmi\s*\d/i.test(combined)) return 'xiaomi';
  if (combined.includes('oneplus')) return 'oneplus';
  if (combined.includes('realme')) return 'realme';
  if (combined.includes('iqoo')) return 'iqoo';
  if (combined.includes('oppo')) return 'oppo';
  if (combined.includes('vivo')) return 'vivo';
  if (combined.includes('huawei')) return 'huawei';
  if (combined.includes('honor')) return 'honor';
  if (combined.includes('motorola') || /\bmoto\b/i.test(combined)) return 'motorola';
  if (combined.includes('nothing')) return 'nothing';
  if (combined.includes('xperia')) return 'sony-xperia';
  if (combined.includes('tecno')) return 'tecno';
  if (combined.includes('infinix')) return 'infinix';
  if (combined.includes('asus') || combined.includes('zenfone') || combined.includes('rog phone')) return 'asus';
  if (combined.includes('nokia') || combined.includes('hmd global')) return 'nokia';
  if (combined.includes('lenovo')) return 'lenovo';
  if (combined.includes('lava')) return 'lava';
  if (combined.includes('micromax')) return 'micromax';
  if (combined.includes('htc')) return 'htc';

  // Dedicated camera & optics manufacturers
  if (combined.includes('hasselblad')) return 'hasselblad';
  if (combined.includes('leica')) return 'leica';
  if (combined.includes('fujifilm') || combined.includes('fuji') || /\bx-[a-z0-9]+|\bgfx/i.test(combined)) return 'fujifilm';
  if (combined.includes('nikon')) return 'nikon';
  if (combined.includes('canon')) return 'canon';
  if (combined.includes('sony') || /\bilce-|\bdsc-|\bzv-/i.test(combined)) return 'sony';
  if (combined.includes('panasonic') || combined.includes('lumix') || /\bdc-[a-z0-9]+/i.test(combined)) return 'panasonic';
  if (combined.includes('om digital') || combined.includes('om system') || /\bom-1\b|\bom-5\b/i.test(combined)) return 'om-system';
  if (combined.includes('olympus')) return 'olympus';
  if (combined.includes('ricoh') || /\bgr\s*(ii|iii)/i.test(combined)) return 'ricoh';
  if (combined.includes('pentax')) return 'pentax';
  if (combined.includes('sigma')) return 'sigma';
  if (combined.includes('kodak')) return 'kodak';
  if (combined.includes('polaroid')) return 'polaroid';
  if (combined.includes('gopro') || /\bhero\d+/i.test(combined)) return 'gopro';
  if (combined.includes('dji') || combined.includes('mavic') || combined.includes('osmo')) return 'dji';
  if (combined.includes('insta360') || combined.includes('arashi')) return 'insta360';
  if (combined.includes('blackmagic') || combined.includes('bmpcc')) return 'blackmagic-design';
  if (combined.includes('red digital') || /\bred\b/i.test(make ?? '')) return 'red-digital-cinema';
  if (combined.includes('zeiss')) return 'zeiss';
  if (combined.includes('tamron')) return 'tamron';
  if (combined.includes('tokina')) return 'tokina';
  if (combined.includes('samyang') || combined.includes('rokinon')) return 'samyang';
  if (combined.includes('laowa') || combined.includes('venus optics')) return 'laowa';
  if (combined.includes('yashica')) return 'yashica';
  if (combined.includes('konica') || combined.includes('minolta')) return 'konica-minolta';

  return 'generic';
}

const brandImageCache = new Map<string, HTMLImageElement>();

export async function getBrandSvgImage(
  brandId: Exclude<CameraBrandId, 'auto' | 'none'>,
  _isDarkBackground: boolean
): Promise<HTMLImageElement | null> {
  const def = CAMERA_BRANDS[brandId];
  if (!def) return null;

  const cached = brandImageCache.get(def.pngPath);
  if (cached) return cached;

  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      brandImageCache.set(def.pngPath, img);
      resolve(img);
    };
    img.onerror = () => resolve(null);
    img.src = def.pngPath;
  });
}
