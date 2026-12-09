import { Suspense } from 'react';
import { Canvas } from '@react-three/fiber';
import { OrbitControls } from '@react-three/drei';
import { PastelAvatar, type AvatarProfile } from '../three/PastelAvatar';

interface AvatarStagePreviewProps {
  profile: AvatarProfile;
  heightClass?: string;
}

export function AvatarStagePreview({
  profile,
  heightClass = 'h-56 md:h-72'
}: AvatarStagePreviewProps) {
  return (
    <div
      className={`relative w-full overflow-hidden rounded-[24px] border border-white/80 bg-gradient-to-b from-[#FCEEF5] via-[#FFF8F3] to-[#EDE9FE] shadow-inner ${heightClass}`}
    >
      <Canvas
        camera={{ position: [0, 0.14, 2.55], fov: 40 }}
        dpr={[1, 1.5]}
        gl={{ antialias: true, preserveDrawingBuffer: true }}
      >
        <hemisphereLight args={['#FFFDF9', '#FDE2E8', 1.55]} />
        <directionalLight position={[1.2, 2.4, 3.2]} intensity={1.15} color="#FFF8F0" />
        <pointLight position={[-1.8, 1.2, 2.2]} intensity={0.65} color="#FFE4E6" />
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.82, 0]}>
          <circleGeometry args={[0.74, 32]} />
          <meshStandardMaterial color="#FFFDF9" roughness={0.5} />
        </mesh>
        <Suspense fallback={null}>
          <PastelAvatar
            profile={profile}
            position={[0, -0.8, 0]}
            hideAuraRing
            hideLabels
          />
        </Suspense>
        <OrbitControls
          enableZoom={false}
          enablePan={false}
          autoRotate
          autoRotateSpeed={1.5}
          minPolarAngle={Math.PI * 0.36}
          maxPolarAngle={Math.PI * 0.48}
          target={[0, 0.04, 0]}
        />
      </Canvas>
      <span className="pointer-events-none absolute bottom-2.5 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-full border border-white/75 bg-white/80 px-3 py-0.5 text-[10px] font-semibold text-[#6B574C] shadow-sm backdrop-blur-md">
        드래그해 360° 미리보기
      </span>
    </div>
  );
}
