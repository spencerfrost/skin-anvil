// `?inline` makes these data URLs, which is how source skins must be stored
import golem from '../assets/examples/golem.png?inline';
import pharaoh from '../assets/examples/pharaoh.png?inline';
import pirate from '../assets/examples/pirate.png?inline';
import robot from '../assets/examples/robot.png?inline';

// Original skins drawn for this project
export const exampleSkins = [pirate, golem, robot, pharaoh];

// A robot pharaoh with molten arms and a peg leg: which example each part comes
// from. The headdress, the gold armbands and the rock plates over the chest show
// that layers can be picked separately.
export const exampleParts = {
  Head: 2,
  Hat: 3,
  Body: 2,
  Jacket: 1,
  'Left Arm': 1,
  'Left Sleeve': 3,
  'Right Arm': 1,
  'Right Sleeve': 3,
  'Left Leg': 0,
  'Left Pant': 0,
  'Right Leg': 0,
  'Right Pant': 0,
};
