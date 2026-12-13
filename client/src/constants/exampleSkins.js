// `?inline` makes these data URLs, which is how source skins must be stored
import golem from '../assets/examples/golem.png?inline';
import knight from '../assets/examples/knight.png?inline';
import robot from '../assets/examples/robot.png?inline';
import wizard from '../assets/examples/wizard.png?inline';

// Original skins drawn for this project (showcase/src/skins/originals.ts)
export const exampleSkins = [knight, robot, wizard, golem];

// The mix on the social preview card: which example each part comes from
export const exampleParts = {
  Head: 1,
  Hat: 1,
  Body: 0,
  Jacket: 0,
  'Left Arm': 2,
  'Left Sleeve': 2,
  'Right Arm': 2,
  'Right Sleeve': 2,
  'Left Leg': 3,
  'Left Pant': 0,
  'Right Leg': 3,
  'Right Pant': 0,
};
