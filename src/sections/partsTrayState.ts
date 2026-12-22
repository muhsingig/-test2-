/**
 * 07 Parts tray — state shared between the DOM controller (sections/partsTray.ts) and the scene
 * module (scenes/PartsTray.ts). Deliberately not in the global store: nothing else reads it.
 */

export interface TrayState {
  /** part under the pointer or the keyboard focus (breathes / turns) */
  hovered: string | null;
  /** part picked up with the tweezers and shown under the loupe */
  selected: string | null;
  /** slugs whose cells are shown by the current filter */
  shown: Set<string>;
}

export const trayState: TrayState = {
  hovered: null,
  selected: null,
  shown: new Set(),
};
