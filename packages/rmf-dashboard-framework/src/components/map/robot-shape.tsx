import { MeshProps, ThreeEvent } from '@react-three/fiber';
import { Euler, Shape, Vector3 } from 'three';

import { RobotData } from './robot-three-maker';

interface RobotShapeProps extends MeshProps {
  position: Vector3;
  rotation: Euler;
  onRobotClick?: (ev: ThreeEvent<MouseEvent>) => void;
  robot: RobotData;
}

// Isosceles triangle pointing along local +x, so it lines up with the same
// heading the rotation prop already encodes for robot icon images.
const NOSE_LENGTH = 0.9;
const TAIL_LENGTH = 0.5;
const HALF_WIDTH = 0.55;

const robotTriangle = new Shape();
robotTriangle.moveTo(NOSE_LENGTH, 0);
robotTriangle.lineTo(-TAIL_LENGTH, HALF_WIDTH);
robotTriangle.lineTo(-TAIL_LENGTH, -HALF_WIDTH);
robotTriangle.closePath();

export const RobotShape = ({
  position,
  rotation,
  onRobotClick,
  robot,
  onPointerOver,
  onPointerOut,
}: RobotShapeProps): JSX.Element => {
  return (
    <mesh
      position={position}
      rotation={rotation}
      onClick={onRobotClick}
      onPointerOver={onPointerOver}
      onPointerOut={onPointerOut}
    >
      <shapeGeometry args={[robotTriangle]} />
      <meshBasicMaterial color={robot.color} />
    </mesh>
  );
};
