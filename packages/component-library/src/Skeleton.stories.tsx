import type { Meta, StoryObj } from '@storybook/react-vite';

import { Skeleton } from './Skeleton';
import { View } from './View';

const meta = {
  title: 'Components/Skeleton',
  component: Skeleton,
  parameters: {
    layout: 'centered',
  },
  argTypes: {
    shape: {
      control: 'inline-radio',
      options: ['bar', 'block'],
    },
  },
  tags: ['autodocs'],
} satisfies Meta<typeof Skeleton>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Bar: Story = {
  args: { width: 120 },
};

export const Block: Story = {
  args: { width: 12, height: 12, shape: 'block' },
};

export const TableRows: Story = {
  render: () => (
    <View style={{ width: 360, gap: 14 }}>
      {[120, 96, 72, 108].map(width => (
        <View
          key={width}
          style={{ flexDirection: 'row', justifyContent: 'space-between' }}
        >
          <Skeleton width={width} />
          <Skeleton width={52} />
        </View>
      ))}
    </View>
  ),
};
