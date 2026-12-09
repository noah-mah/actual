import { useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';

import { Button } from '@actual-app/components/button';
import { SvgDotsHorizontalTriple } from '@actual-app/components/icons/v1';
import {
  SvgArrowButtonDown1,
  SvgArrowButtonUp1,
} from '@actual-app/components/icons/v2';
import { Popover } from '@actual-app/components/popover';
import { theme } from '@actual-app/components/theme';
import { spacing } from '@actual-app/components/tokens';
import { View } from '@actual-app/components/view';
import * as monthUtils from '@actual-app/core/shared/months';
import { css } from '@emotion/css';

import { NotesButton } from '#components/NotesButton';
import { useLocale } from '#hooks/useLocale';

type BudgetSummaryHeaderProps = {
  month: string;
  collapsed: boolean;
  emphasized?: boolean;
  onToggleSummaryCollapse: () => void;
  children: (close: () => void) => ReactNode;
};
export function BudgetSummaryHeader({
  month,
  collapsed,
  emphasized,
  onToggleSummaryCollapse,
  children,
}: BudgetSummaryHeaderProps) {
  const locale = useLocale();
  const { t } = useTranslation();
  const [menuOpen, setMenuOpen] = useState(false);
  const triggerRef = useRef(null);
  const onMenuOpen = () => setMenuOpen(true);
  const onMenuClose = () => setMenuOpen(false);
  const ExpandOrCollapseIcon = collapsed
    ? SvgArrowButtonDown1
    : SvgArrowButtonUp1;
  return (
    <View
      style={{
        padding: `0 ${spacing.lg}px`,
        ...(collapsed
          ? { margin: `${spacing.md}px 0` }
          : { marginTop: spacing.lg }),
      }}
    >
      <View
        style={{
          position: 'absolute',
          left: spacing.md,
          top: 0,
        }}
      >
        <Button
          variant="bare"
          size="small"
          aria-label={
            collapsed ? t('Expand month summary') : t('Collapse month summary')
          }
          className="hover-visible"
          onPress={onToggleSummaryCollapse}
        >
          <ExpandOrCollapseIcon
            width={16}
            height={16}
            style={{ color: theme.textSecondary }}
          />
        </Button>
      </View>

      <div
        className={css([
          {
            textAlign: 'center',
            marginTop: 3,
            fontSize: 16,
            fontWeight: 600,
            textDecorationSkip: 'ink',
          },
          emphasized && { fontWeight: 'bold' },
        ])}
      >
        {monthUtils.format(month, 'MMMM', locale)}
      </div>

      <View
        style={{
          position: 'absolute',
          right: spacing.md,
          top: 0,
          flexDirection: 'row',
          alignItems: 'center',
        }}
      >
        <View>
          <NotesButton
            id={`budget-${month}`}
            width={15}
            height={15}
            tooltipPosition="bottom right"
            defaultColor={theme.pageTextLight}
          />
        </View>
        <View style={{ userSelect: 'none', marginLeft: 2 }}>
          <Button
            ref={triggerRef}
            variant="bare"
            size="small"
            aria-label={t('Menu')}
            onPress={onMenuOpen}
          >
            <SvgDotsHorizontalTriple
              width={16}
              height={16}
              style={{ color: theme.textSecondary }}
            />
          </Button>

          <Popover
            triggerRef={triggerRef}
            isOpen={menuOpen}
            onOpenChange={onMenuClose}
          >
            {children(onMenuClose)}
          </Popover>
        </View>
      </View>
    </View>
  );
}
