/*
  Maps a craft item key from src/data/craft.ts to its interactive component.
  Add a component here (with 'use client' in that file if it uses state or browser APIs);
  CraftView then swaps its placeholder for the component. The keys are checked by
  TypeScript against the craft data.
*/
import type { ComponentType } from 'react';
import type { CraftKey } from '../../data/craft';
import type { Locale } from '../../data/projects';

export type CraftDemoProps = { locale: Locale };
export type CraftDemo = ComponentType<CraftDemoProps>;

export const craftDemos: Partial<Record<CraftKey, CraftDemo>> = {};
