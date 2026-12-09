import type { Meta, StoryObj } from '@storybook/react-vite';

import { Pill } from './Pill';

const meta = {
  title: 'Components/Pill',
  component: Pill,
  parameters: {
    layout: 'centered',
  },
  argTypes: {
    variant: {
      control: 'inline-radio',
      options: ['error', 'warning'],
    },
  },
  tags: ['autodocs'],
} satisfies Meta<typeof Pill>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Overspent: Story = {
  args: { variant: 'error', children: '−45.00' },
  parameters: {
    docs: {
      description: {
        story: 'An overspent budget balance.',
      },
    },
  },
};

export const Underfunded: Story = {
  args: {
    variant: 'warning',
    children: '65.00',
    icon: (
      <svg width={14} height={14} viewBox="0 0 16 16" aria-hidden>
        <circle
          cx={8}
          cy={8}
          r={6}
          fill="none"
          stroke="currentColor"
          strokeWidth={2}
          opacity={0.35}
        />
        <path
          d="M8 2a6 6 0 0 1 5.2 9"
          fill="none"
          stroke="currentColor"
          strokeWidth={2}
          strokeLinecap="round"
        />
      </svg>
    ),
  },
  parameters: {
    docs: {
      description: {
        story: 'A balance short of its goal, with the goal ring as the icon.',
      },
    },
  },
};
