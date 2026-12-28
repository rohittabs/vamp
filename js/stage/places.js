// Where things are in the scene. One unit is the space between two strings.
// x runs along the strings to the bridge, y across them to the floor, z out of the guitar. The strings lie at z = 0.

import { INSTRUMENTS } from '../core/instruments.js';

// The guitar's top lies this far under the strings.
export const TOP = -1.05;

// The space on the page is measured for a guitar's hole.
export const HOLE = INSTRUMENTS.guitar.wood.hole;

// How far a guitar's neck reaches below the middle of the hole on the page, as a part of the hole's radius, when you look down at it.
export const NECK_BELOW = 0.6;

// How big your own two feet are on the floor. The left one taps the beat. You see them from both sides of the guitar.
export const SHOE = [4.7, 11.6];
