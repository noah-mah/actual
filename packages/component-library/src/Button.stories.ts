import type { Meta, StoryObj } from '@storybook/react-vite';
import { fn } from 'storybook/test';

import { Button } from './Button';

const meta = {
  title: 'Components/Button',
  component: Button,
  parameters: {
    layout: 'centered',
  },
  tags: ['autodocs'],
  argTypes: {
    onClick: { action: 'clicked' },
  },
  args: { onClick: fn() },
} satisfies Meta<typeof Button>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Primary: Story = {
  args: {
    variant: 'primary',
    bounce: false,
    children: 'Button Text',
  },
  parameters: {
    docs: {
      description: {
        story: `
Primary button variant uses the following theme CSS variables:
  - \`--color-buttonPrimaryText\`
  - \`--color-buttonPrimaryGradientHoverEnd\`
  - \`--color-buttonPrimaryGradientEnd\`
  - \`--color-buttonPrimaryGradientHoverStart\`
  - \`--color-buttonPrimaryGradientHoverMiddle\`
  - \`--color-buttonPrimaryGradientPressedStart\`
  - \`--color-buttonPrimaryGradientPressedEnd\`
  - \`--color-buttonPrimaryDisabledRestText\`
  - \`--color-buttonPrimaryDisabledFillStart\`
  - \`--color-buttonPrimaryDisabledFillEnd\`
  - \`--color-buttonNormalContactShadow\`
`,
      },
    },
  },
};

export const Normal: Story = {
  args: {
    variant: 'normal',
    bounce: false,
    children: 'Button Text',
  },
  parameters: {
    docs: {
      description: {
        story: `
Normal button variant uses the following theme CSS variables:
  - \`--color-buttonNormalText\`
  - \`--color-buttonNormalRestBackground\`
  - \`--color-border\`
  - \`--color-buttonNormalBackgroundHover\`
  - \`--color-buttonNormalBorderHover\`
  - \`--color-buttonNormalBackgroundPressed\`
  - \`--color-buttonNormalBorderPressed\`
  - \`--color-buttonNormalContactShadow\`
  - \`--color-buttonNormalDisabledText\`
  - \`--color-buttonNormalDisabledFill\`
`,
      },
    },
  },
};

export const Bare: Story = {
  args: {
    variant: 'bare',
    bounce: false,
    children: 'Button Text',
  },
  parameters: {
    docs: {
      description: {
        story: `
Bare button variant uses the following theme CSS variables:
  - \`--color-buttonBareText\`
  - \`--color-buttonBareBackground\`
  - \`--color-buttonBareBackgroundHover\`
  - \`--color-buttonBareBackgroundActive\`
  - \`--color-buttonBareDisabledText\`
  - \`--color-buttonBareDisabledBackground\`
`,
      },
    },
  },
};

export const Ghost: Story = {
  args: {
    variant: 'ghost',
    bounce: false,
    children: 'Button Text',
  },
  parameters: {
    docs: {
      description: {
        story: `
Ghost button variant uses the following theme CSS variables:
  - \`--color-buttonGhostText\`
  - \`--color-buttonGhostTextHover\`
  - \`--color-buttonGhostTextPressed\`
  - \`--color-buttonGhostBackground\`
  - \`--color-buttonGhostBackgroundHover\`
  - \`--color-buttonGhostBackgroundPressed\`
  - \`--color-buttonGhostDisabledText\`
  - \`--color-buttonGhostDisabledBackground\`
`,
      },
    },
  },
};

export const Delete: Story = {
  args: {
    variant: 'delete',
    bounce: false,
    children: 'Button Text',
  },
  parameters: {
    docs: {
      description: {
        story: `
Delete button variant, for destructive actions, uses the following theme CSS variables:
  - \`--color-buttonDangerText\`
  - \`--color-buttonDangerGradientHoverEnd\`
  - \`--color-buttonDangerGradientEnd\`
  - \`--color-buttonDangerGradientHoverStart\`
  - \`--color-buttonDangerGradientHoverMiddle\`
  - \`--color-buttonDangerGradientPressedStart\`
  - \`--color-buttonDangerGradientPressedEnd\`
  - \`--color-buttonDangerDisabledText\`
  - \`--color-buttonDangerDisabledFillStart\`
  - \`--color-buttonDangerDisabledGradientEnd\`
  - \`--color-buttonNormalContactShadow\`
`,
      },
    },
  },
};
