// Each export keeps the name of the icon it replaced and renders the Lucide
// glyph that the Paper icons page maps it to.
import {
  Calendar,
  CalendarDays,
  Check,
  ChevronLeft,
  ChevronsDown,
  ChevronsLeft,
  ChevronsRight,
  ChevronsUp,
  CircleCheck,
  CircleQuestionMark,
  Cloud,
  CornerDownRight,
  Download,
  Eye,
  EyeOff,
  FileText,
  Info,
  KeyRound,
  Link2,
  Lock,
  Maximize2,
  Menu,
  Minimize2,
  Minus,
  Monitor,
  MoonStar,
  NotebookPen,
  Pencil,
  PencilLine,
  RefreshCw,
  RotateCw,
  Search,
  Sigma,
  Skull,
  SlidersHorizontal,
  Square,
  SquareCheck,
  Star,
  StickyNote,
  Sun,
  TriangleAlert,
  X,
} from 'lucide-react';

import { createIcon } from '#icons/createIcon';
import { CloseParenthesis, OpenParenthesis } from '#icons/parentheses';

export const SvgAlertTriangle = createIcon(TriangleAlert);
export const SvgArrowButtonDown1 = createIcon(ChevronsDown);
export const SvgArrowButtonLeft1 = createIcon(ChevronsLeft);
export const SvgArrowButtonRight1 = createIcon(ChevronsRight);
export const SvgArrowButtonSingleLeft1 = createIcon(ChevronLeft);
export const SvgArrowButtonUp1 = createIcon(ChevronsUp);
export const SvgArrowsExpand3 = createIcon(Maximize2);
export const SvgArrowsShrink3 = createIcon(Minimize2);
export const SvgArrowsSynchronize = createIcon(RefreshCw);
export const SvgCalendar = createIcon(Calendar);
export const SvgCalendar3 = createIcon(CalendarDays);
export const SvgCheck = createIcon(Check);
export const SvgCheckAll = createIcon(SquareCheck);
export const SvgCheckCircle1 = createIcon(CircleCheck);
export const SvgCheckCircleHollow = createIcon(CircleCheck);
export const SvgCloseParenthesis = createIcon(CloseParenthesis, {
  fixedStroke: true,
});
export const SvgCloudUnknown = createIcon(Cloud);
export const SvgCustomNotesPaper = createIcon(NotebookPen);
export const SvgDownAndRightArrow = createIcon(CornerDownRight);
export const SvgDownloadThickBottom = createIcon(Download);
export const SvgEditSkull1 = createIcon(Skull);
export const SvgFavoriteStar = createIcon(Star);
export const SvgHelp = createIcon(CircleQuestionMark);
export const SvgHyperlink2 = createIcon(Link2);
export const SvgInformationCircle = createIcon(Info);
export const SvgKey = createIcon(KeyRound);
export const SvgLockClosed = createIcon(Lock);
export const SvgMoonStars = createIcon(MoonStar);
export const SvgNavigationMenu = createIcon(Menu);
export const SvgNotesPaper = createIcon(StickyNote);
export const SvgNotesPaperText = createIcon(FileText);
export const SvgOpenParenthesis = createIcon(OpenParenthesis, {
  fixedStroke: true,
});
export const SvgPencil1 = createIcon(Pencil);
export const SvgPencilWriteAlternate = createIcon(PencilLine);
export const SvgRefreshArrow = createIcon(RotateCw);
export const SvgRemove = createIcon(X);
export const SvgSearchAlternate = createIcon(Search);
export const SvgSettingsSliderAlternate = createIcon(SlidersHorizontal);
export const SvgSubtract = createIcon(Minus);
export const SvgSum = createIcon(Sigma);
export const SvgSun = createIcon(Sun);
export const SvgSystem = createIcon(Monitor);
export const SvgUncheckAll = createIcon(Square);
export const SvgValidationCheck = createIcon(Check);
export const SvgViewHide = createIcon(EyeOff);
export const SvgViewShow = createIcon(Eye);
