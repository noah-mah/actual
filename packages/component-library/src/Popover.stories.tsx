import { useRef, useState } from 'react';

import type { Meta, StoryObj } from '@storybook/react-vite';

import { Button } from './Button';
import { Menu } from './Menu';
import { Popover } from './Popover';
import { Text } from './Text';
import { theme } from './theme';
import { View } from './View';

const meta = {
  title: 'Components/Popover',
  component: Popover,
  parameters: {
    layout: 'centered',
  },
  tags: ['autodocs'],
} satisfies Meta<typeof Popover>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Default: Story = {
  render: () => {
    const triggerRef = useRef(null);
    const [isOpen, setIsOpen] = useState(false);

    return (
      <>
        <Button ref={triggerRef} onPress={() => setIsOpen(!isOpen)}>
          Toggle Popover
        </Button>
        <Popover
          triggerRef={triggerRef}
          isOpen={isOpen}
          onOpenChange={setIsOpen}
        >
          <PanelContent
            title="Popover content"
            body="Anything goes inside: a menu, a calendar or a form."
          />
        </Popover>
      </>
    );
  },
  parameters: {
    docs: {
      description: {
        story:
          'A basic popover triggered by a button click. It opens below the trigger, aligned to its end, 8 px away, and flips when it runs out of room. Focus moves into the panel; Escape or an outside click closes it and focus returns to the trigger.',
      },
    },
  },
};

export const WithArrow: Story = {
  render: () => {
    const triggerRef = useRef(null);
    const [isOpen, setIsOpen] = useState(false);

    return (
      <>
        <Button ref={triggerRef} onPress={() => setIsOpen(!isOpen)}>
          Details
        </Button>
        <Popover
          triggerRef={triggerRef}
          placement="top"
          showArrow
          isOpen={isOpen}
          onOpenChange={setIsOpen}
          aria-label="Statement balance"
        >
          <PanelContent
            title="Statement balance"
            body="The balance from your latest bank statement."
          />
        </Popover>
      </>
    );
  },
  parameters: {
    docs: {
      description: {
        story:
          'Pass `showArrow` to point the panel at a small trigger. The arrow follows the panel when it flips.',
      },
    },
  },
};

export const WithMenu: Story = {
  render: () => {
    const triggerRef = useRef(null);
    const [isOpen, setIsOpen] = useState(false);

    return (
      <>
        <Button ref={triggerRef} onPress={() => setIsOpen(!isOpen)}>
          Open Menu
        </Button>
        <Popover
          triggerRef={triggerRef}
          isOpen={isOpen}
          onOpenChange={setIsOpen}
        >
          <Menu
            onMenuSelect={() => setIsOpen(false)}
            items={[
              { name: 'edit', text: 'Edit' },
              { name: 'duplicate', text: 'Duplicate' },
              Menu.line,
              { name: 'delete', text: 'Delete' },
            ]}
          />
        </Popover>
      </>
    );
  },
  parameters: {
    docs: {
      description: {
        story:
          'Popover containing a menu, a common pattern for dropdown menus.',
      },
    },
  },
};

export const CustomPlacement: Story = {
  render: () => {
    const triggerRef = useRef(null);
    const [isOpen, setIsOpen] = useState(false);

    return (
      <>
        <Button ref={triggerRef} onPress={() => setIsOpen(!isOpen)}>
          Bottom Start
        </Button>
        <Popover
          triggerRef={triggerRef}
          placement="bottom start"
          isOpen={isOpen}
          onOpenChange={setIsOpen}
        >
          <View style={{ padding: 16 }}>
            This popover is placed at bottom start.
          </View>
        </Popover>
      </>
    );
  },
  parameters: {
    docs: {
      description: {
        story: 'Popover with custom placement.',
      },
    },
  },
};

export const CustomStyle: Story = {
  render: () => {
    const triggerRef = useRef(null);
    const [isOpen, setIsOpen] = useState(false);

    return (
      <>
        <Button ref={triggerRef} onPress={() => setIsOpen(!isOpen)}>
          Styled Popover
        </Button>
        <Popover
          triggerRef={triggerRef}
          isOpen={isOpen}
          onOpenChange={setIsOpen}
          style={{ padding: 15, maxWidth: 250 }}
        >
          <View>
            This popover has custom padding and a constrained max width for
            longer content.
          </View>
        </Popover>
      </>
    );
  },
  parameters: {
    docs: {
      description: {
        story: 'Popover with custom styles applied.',
      },
    },
  },
};

// Paper's example content: a 260 px panel with 16 px padding.
function PanelContent({ title, body }: { title: string; body: string }) {
  return (
    <View style={{ width: 260, padding: 16, gap: 8 }}>
      <Text style={{ fontSize: 14, lineHeight: '20px', fontWeight: 600 }}>
        {title}
      </Text>
      <Text
        style={{
          fontSize: 14,
          lineHeight: '20px',
          color: theme.pageTextLight,
        }}
      >
        {body}
      </Text>
    </View>
  );
}
