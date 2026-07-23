import { useLoader } from '@react-three/fiber';
import { Level } from 'api-client';
import React from 'react';
import { Texture, TextureLoader } from 'three';

export interface ImageThreeProps {
  level: Level;
  imageUrl: string;
  /**
   * The floor-plan image (occupancy grid scan) is usually a light/white
   * bitmap. Setting this recolors it in a shader for dark map canvases:
   * light/background pixels become fully transparent (so the page's own
   * dark background shows through, with no visible image rectangle), and
   * dark pixels (walls/obstacles) become light, so the real map/obstacle
   * data still shows clearly against a dark theme.
   */
  invertColors?: boolean;
}

const invertVertexShader = `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const invertFragmentShader = `
  uniform sampler2D map;
  varying vec2 vUv;
  void main() {
    vec4 texColor = texture2D(map, vUv);
    float luminance = dot(texColor.rgb, vec3(0.299, 0.587, 0.114));
    // bright/background pixels -> alpha near 0 (transparent);
    // dark/wall pixels -> alpha near 1 (opaque, recolored light)
    gl_FragColor = vec4(vec3(1.0 - luminance), (1.0 - luminance) * texColor.a);
  }
`;

export const ReactThreeFiberImageMaker = ({
  level,
  imageUrl,
  invertColors,
}: ImageThreeProps): JSX.Element => {
  const texture: Texture | undefined = useLoader(TextureLoader, imageUrl, undefined, (err) => {
    console.error(`Error loading image from ${imageUrl}:`, err);
  });

  const invertUniforms = React.useMemo(() => ({ map: { value: texture } }), [texture]);

  if (!texture) {
    console.error(`Failed to create image texture with ${imageUrl}.`);
    return <></>;
  }

  const image = level.images[0];
  const scale = image.scale;
  const x_offset = (texture.image.width * scale) / 2 + image.x_offset;
  const y_offset = -(texture.image.height * scale) / 2 + image.y_offset;

  return (
    // z is nudged slightly behind 0 (where lanes/nodes/robots are drawn) so
    // this floor-plane mesh can never win a same-depth z-fighting tie
    // against them - with an orthographic top-down camera, exact z=0 for
    // both the floor and the lane lines makes draw order (and therefore
    // which one wins the depth test) effectively undefined/GPU-dependent.
    <mesh position={[x_offset, y_offset, -0.01]}>
      <planeGeometry
        attach="geometry"
        args={[texture.image.width * scale, texture.image.height * scale]}
      />
      {invertColors ? (
        <shaderMaterial
          attach="material"
          uniforms={invertUniforms}
          vertexShader={invertVertexShader}
          fragmentShader={invertFragmentShader}
          transparent
          depthWrite={false}
        />
      ) : (
        <meshBasicMaterial attach="material" map={texture} toneMapped={false} />
      )}
    </mesh>
  );
};
