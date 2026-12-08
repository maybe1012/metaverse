import { useMemo } from 'react';
import { useTexture } from '@react-three/drei';
import { RepeatWrapping, SRGBColorSpace } from 'three';

export function usePbrTextureSet(
  folder: 'asphalt' | 'pavement' | 'concrete' | 'wood',
  repeatX = 6,
  repeatY = 6
) {
  const textures = useTexture({
    map: `/assets/textures/${folder}/diff.jpg`,
    normalMap: `/assets/textures/${folder}/nor.jpg`,
    roughnessMap: `/assets/textures/${folder}/arm.jpg`
  });

  return useMemo(() => {
    textures.map.colorSpace = SRGBColorSpace;
    for (const tex of [textures.map, textures.normalMap, textures.roughnessMap]) {
      tex.wrapS = RepeatWrapping;
      tex.wrapT = RepeatWrapping;
      tex.repeat.set(repeatX, repeatY);
      tex.anisotropy = 8;
      tex.needsUpdate = true;
    }
    return textures;
  }, [repeatX, repeatY, textures]);
}
