import { LoaderCircle } from 'lucide-react';

import { createIcon } from '#icons/createIcon';

// Lucide `loader-circle`. Unlike the other icons, `color` sets the stroke,
// as it did for the old spinner; it falls back to the inherited text color.
export const SvgLoading = createIcon(LoaderCircle, { honorColorProp: true });
