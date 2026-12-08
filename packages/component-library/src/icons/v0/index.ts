// Each export keeps the name of the icon it replaced and renders the Lucide
// glyph that the Paper icons page maps it to.
import {
  ArrowLeft,
  ArrowRight,
  ChevronDown,
  Hash,
  Merge,
  Minus,
  Plus,
  Split,
  X,
} from 'lucide-react';

import { createIcon } from '#icons/createIcon';

export const SvgAdd = createIcon(Plus);
export const SvgDelete = createIcon(X);
export const SvgExpandArrow = createIcon(ChevronDown);
export const SvgHash = createIcon(Hash);
export const SvgLeftArrow2 = createIcon(ArrowLeft);
export const SvgMerge = createIcon(Merge);
export const SvgRightArrow2 = createIcon(ArrowRight);
export const SvgSplit = createIcon(Split);
export const SvgSubtract = createIcon(Minus);
