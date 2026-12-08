import { useEffect, useRef } from 'react';
import { OrbitControls } from '@react-three/drei';
import { useFrame, useThree } from '@react-three/fiber';
import type { ComponentRef } from 'react';
import { Vector3 } from 'three';

interface ClampedOrbitControlsProps {
  initialCameraPosition?: [number, number, number];
  initialTarget?: [number, number, number];
  minDistance?: number;
  maxDistance?: number;
  minPolarAngle?: number;
  maxPolarAngle?: number;
  minCameraY?: number;
  targetMinY?: number;
  targetMaxY?: number;
  targetXZLimit?: number;
  followPositionRef?: React.MutableRefObject<[number, number]>;
  isFollowActive?: boolean;
}

/**
 * OrbitControls wrapper that sets an initial camera pose on mount and prevents the camera
 * from ever dipping or panning beneath the floor/horizon plane.
 */
export function ClampedOrbitControls({
  initialCameraPosition,
  initialTarget = [0, 1.0, 0],
  minDistance = 3.5,
  maxDistance = 16,
  minPolarAngle = 0.22,
  maxPolarAngle = Math.PI * 0.42,
  minCameraY = 1.25,
  targetMinY = 0.65,
  targetMaxY = 2.1,
  targetXZLimit = 12,
  followPositionRef,
  isFollowActive = false
}: ClampedOrbitControlsProps) {
  const controlsRef = useRef<ComponentRef<typeof OrbitControls>>(null);
  const { camera } = useThree();
  const prevFollowRef = useRef<[number, number] | null>(null);
  const deltaVecRef = useRef(new Vector3());

  useEffect(() => {
    if (initialCameraPosition) {
      camera.position.set(
        initialCameraPosition[0],
        initialCameraPosition[1],
        initialCameraPosition[2]
      );
    }
    const controls = controlsRef.current;
    if (controls) {
      controls.target.set(initialTarget[0], initialTarget[1], initialTarget[2]);
      controls.update();
    }
    if (followPositionRef) {
      prevFollowRef.current = [followPositionRef.current[0], followPositionRef.current[1]];
    }
    // Run only when mounting a new scene/interior
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useFrame(() => {
    const controls = controlsRef.current;
    if (!controls) return;

    if (followPositionRef && isFollowActive) {
      const [fx, fz] = followPositionRef.current;
      const prev = prevFollowRef.current ?? [fx, fz];
      const dx = fx - prev[0];
      const dz = fz - prev[1];
      prevFollowRef.current = [fx, fz];

      if (dx !== 0 || dz !== 0) {
        deltaVecRef.current.set(dx, 0, dz);
        controls.target.add(deltaVecRef.current);
        camera.position.add(deltaVecRef.current);
      }

      const shiftX = (fx - controls.target.x) * 0.08;
      const shiftZ = (fz - controls.target.z) * 0.08;
      if (Math.abs(shiftX) > 0.001 || Math.abs(shiftZ) > 0.001) {
        controls.target.x += shiftX;
        controls.target.z += shiftZ;
        camera.position.x += shiftX;
        camera.position.z += shiftZ;
      }
    }

    // Clamp pan/target vertically and horizontally so view never sinks underneath the deck/floor
    controls.target.y = Math.max(targetMinY, Math.min(targetMaxY, controls.target.y));
    controls.target.x = Math.max(-targetXZLimit, Math.min(targetXZLimit, controls.target.x));
    controls.target.z = Math.max(-targetXZLimit, Math.min(targetXZLimit, controls.target.z));

    if (camera.position.y < minCameraY) {
      camera.position.y = minCameraY;
    }
  });

  return (
    <OrbitControls
      ref={controlsRef}
      makeDefault
      enableDamping
      dampingFactor={0.08}
      enableZoom
      enableRotate
      enablePan
      minDistance={minDistance}
      maxDistance={maxDistance}
      minPolarAngle={minPolarAngle}
      maxPolarAngle={maxPolarAngle}
      target={initialTarget}
    />
  );
}
