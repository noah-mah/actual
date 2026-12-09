import type { Meta, StoryObj } from '@storybook/react-vite';

import { Button, ButtonWithLoading } from './Button';
import { SvgAdd, SvgCheveronRight } from './icons/v1';
import { SvgPencil1 } from './icons/v2';
import { theme } from './theme';
import { View } from './View';

const meta = {
  title: 'Components/Button',
  component: Button,
  parameters: {
    layout: 'centered',
  },
  tags: ['autodocs'],
} satisfies Meta<typeof Button>;

export default meta;

type Story = StoryObj<typeof meta>;

const variants = ['normal', 'primary', 'bare', 'ghost', 'delete'] as const;
const sizes = [
  ['small', 24],
  ['medium', 32],
  ['large', 36],
  ['extra-large', 40],
] as const;

export const Default: Story = {
  args: {
    children: 'Button',
  },
  parameters: {
    docs: {
      description: {
        story:
          'A basic button. Without an explicit size it keeps its compact padding instead of a fixed height.',
      },
    },
  },
};

export const Variants: Story = {
  render: () => (
    <View style={{ flexDirection: 'row', gap: 8 }}>
      {variants.map(variant => (
        <Button key={variant} variant={variant} size="large">
          {variant[0].toUpperCase() + variant.slice(1)}
        </Button>
      ))}
    </View>
  ),
  parameters: {
    docs: {
      description: {
        story:
          'Use Primary for the main action and Normal for secondary actions. Ghost gives quiet actions a tinted surface. Bare fits dense tables and toolbars. Reserve Delete for destructive actions.',
      },
    },
  },
};

export const Disabled: Story = {
  render: () => (
    <View style={{ flexDirection: 'row', gap: 8 }}>
      {variants.map(variant => (
        <Button key={variant} variant={variant} size="large" isDisabled>
          {variant[0].toUpperCase() + variant.slice(1)}
        </Button>
      ))}
    </View>
  ),
  parameters: {
    docs: {
      description: {
        story:
          'Disabled buttons drop the contact shadow. Disabled Primary stays neutral and disabled Delete stays red.',
      },
    },
  },
};

export const Sizes: Story = {
  render: () => (
    <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center' }}>
      {sizes.map(([size, height]) => (
        <Button key={size} size={size}>
          {`${size} · ${height}`}
        </Button>
      ))}
    </View>
  ),
  parameters: {
    docs: {
      description: {
        story:
          'Small, medium, large and extra-large are 24, 32, 36 and 40 px tall. Small uses a 4 px radius, medium 8 px, and large and extra-large 10 px.',
      },
    },
  },
};

export const SizeVariantGrid: Story = {
  render: () => (
    <View style={{ gap: 8 }}>
      {sizes.map(([size]) => (
        <View
          key={size}
          style={{ flexDirection: 'row', gap: 8, alignItems: 'center' }}
        >
          <View style={{ width: 90 }}>{size}</View>
          {variants.map(variant => (
            <Button key={variant} size={size} variant={variant}>
              {variant[0].toUpperCase() + variant.slice(1)}
            </Button>
          ))}
        </View>
      ))}
    </View>
  ),
  parameters: {
    docs: {
      description: {
        story: 'Every size across every variant.',
      },
    },
  },
};

export const WithIcons: Story = {
  render: () => (
    <View style={{ gap: 8 }}>
      <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center' }}>
        <Button variant="primary" size="large">
          <SvgAdd width={18} height={18} style={{ marginRight: 4 }} />
          Add transaction
        </Button>
        <Button size="large">
          Continue
          <SvgCheveronRight width={18} height={18} style={{ marginLeft: 4 }} />
        </Button>
      </View>
      <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center' }}>
        {(
          [
            ['small', 14],
            ['medium', 16],
            ['large', 18],
          ] as const
        ).map(([size, iconSize]) => (
          <Button key={size} size={size} aria-label="Edit">
            <SvgPencil1 width={iconSize} height={iconSize} />
          </Button>
        ))}
        {(
          [
            ['small', 14],
            ['medium', 16],
            ['large', 18],
          ] as const
        ).map(([size, iconSize]) => (
          <Button key={size} variant="bare" size={size} aria-label="Edit">
            <SvgPencil1 width={iconSize} height={iconSize} />
          </Button>
        ))}
      </View>
    </View>
  ),
  parameters: {
    docs: {
      description: {
        story:
          'Leading and trailing icons, and icon-only buttons. A sized button with one element child and an `aria-label` renders square. Use 14, 16 and 18 px icons in 24, 32 and 36 px buttons.',
      },
    },
  },
};

export const Menu: Story = {
  render: () => (
    <View
      style={{
        flexDirection: 'row',
        gap: 8,
        padding: 8,
        borderRadius: 8,
        backgroundColor: theme.sidebarBackground,
      }}
    >
      <Button variant="menu">Menu</Button>
      <Button variant="menuSelected">Selected</Button>
      <Button variant="menu" isDisabled>
        Menu
      </Button>
      <Button variant="menuSelected" isDisabled>
        Selected
      </Button>
    </View>
  ),
  parameters: {
    docs: {
      description: {
        story:
          'The `menu` and `menuSelected` variants for actions on the dark sidebar surface. They do not scale on press, and their focus ring uses the sidebar accent.',
      },
    },
  },
};

export const WithLoading: Story = {
  render: () => (
    <View style={{ flexDirection: 'row', gap: 8 }}>
      <ButtonWithLoading size="large">Save</ButtonWithLoading>
      <ButtonWithLoading size="large" variant="primary">
        Save
      </ButtonWithLoading>
      <ButtonWithLoading size="large" isLoading>
        Save
      </ButtonWithLoading>
      <ButtonWithLoading size="large" variant="primary" isLoading>
        Save
      </ButtonWithLoading>
    </View>
  ),
  parameters: {
    docs: {
      description: {
        story:
          'While loading, the label is hidden but keeps its width, and a 20 px spinner takes its place.',
      },
    },
  },
};
