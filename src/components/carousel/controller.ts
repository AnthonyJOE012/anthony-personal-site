/*
  Mutable state shared by the input handlers (HomeCarousel) and the render loop (CarouselScene).
  It lives outside React state so turning the carousel never re-renders React.
*/
export interface RabbitRect {
  left: number;
  top: number;
  right: number;
  bottom: number;
  cx: number;
  depth: number;
}

export interface Rig {
  /** turntable angle the spring is heading to (radians, not wrapped) */
  target: number;
  /** turntable angle on screen */
  value: number;
  velocity: number;
  /** spring stiffness for the current move */
  omega: number;
  dragging: boolean;
  /** set by the scene while the carousel is still turning towards the pointer (pointer follow) */
  swaying: boolean;
  /** first-visit turn, driven by the scene's frame loop from its timestamp to its end */
  introSpin: { from: number; to: number; start: number; duration: number } | null;
  /** hover lift per project rabbit, 0..1, and where each is heading */
  lift: number[];
  liftVelocity: number[];
  liftTarget: number[];
  /** set by the scene */
  invalidate: () => void;
  rect: (project: number) => RabbitRect | null;
  /** called by the scene after each frame is posed (card position, hover re-test) */
  onFrame: (() => void) | null;
}

export function createRig(theta: number, projects: number): Rig {
  return {
    target: theta,
    value: theta,
    velocity: 0,
    omega: 7,
    dragging: false,
    swaying: false,
    introSpin: null,
    lift: new Array(projects).fill(0),
    liftVelocity: new Array(projects).fill(0),
    liftTarget: new Array(projects).fill(0),
    invalidate: () => {},
    rect: () => null,
    onFrame: null,
  };
}
