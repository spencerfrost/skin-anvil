// `?inline` makes these data URLs, which is how source skins must be stored
import astronaut from '../assets/examples/astronaut.png?inline';
import golem from '../assets/examples/golem.png?inline';
import knight from '../assets/examples/knight.png?inline';
import ninja from '../assets/examples/ninja.png?inline';
import pirate from '../assets/examples/pirate.png?inline';
import robot from '../assets/examples/robot.png?inline';
import skeleton from '../assets/examples/skeleton.png?inline';
import wizard from '../assets/examples/wizard.png?inline';

// Ready-made skins anyone can start from, in the order they are shown
export const characters = [
  { name: 'Knight', url: knight },
  { name: 'Pirate', url: pirate },
  { name: 'Wizard', url: wizard },
  { name: 'Ninja', url: ninja },
  { name: 'Robot', url: robot },
  { name: 'Astronaut', url: astronaut },
  { name: 'Golem', url: golem },
  { name: 'Skeleton', url: skeleton },
];
