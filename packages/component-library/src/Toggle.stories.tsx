import { useState } from 'react';

import type { Meta, StoryObj } from '@storybook/react-vite';

import { Text } from './Text';
import { Toggle } from './Toggle';
import { View } from './View';

const meta = {
  title: 'Components/Toggle',
  component: Toggle,
  parameters: {
    layout: 'centered',
  },
  argTypes: {
    size: {
      control: 'inline-radio',
      options: ['small', 'medium', 'large'],
    },
  },
  tags: ['autodocs'],
} satisfies Meta<typeof Toggle>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Off: Story = {
  args: {
    id: 'toggle-off',
    isOn: false,
  },
  parameters: {
    docs: {
      description: {
        story: 'Toggle in the off state.',
      },
    },
  },
};

export const On: Story = {
  args: {
    id: 'toggle-on',
    isOn: true,
  },
  parameters: {
    docs: {
      description: {
        story: 'Toggle in the on state.',
      },
    },
  },
};

export const Disabled: Story = {
  args: {
    id: 'toggle-disabled',
    isOn: false,
    isDisabled: true,
  },
  parameters: {
    docs: {
      description: {
        story: 'A disabled toggle that cannot be interacted with.',
      },
    },
  },
};

export const DisabledOn: Story = {
  args: {
    id: 'toggle-disabled-on',
    isOn: true,
    isDisabled: true,
  },
  parameters: {
    docs: {
      description: {
        story: 'A disabled toggle in the on state.',
      },
    },
  },
};

const sizes = ['small', 'medium', 'large'] as const;

export const Sizes: Story = {
  args: {
    id: 'toggle-sizes',
    isOn: false,
  },
  render: function Render() {
    return (
      <View style={{ gap: 16 }}>
        {[false, true].map(isOn => (
          <View
            key={String(isOn)}
            style={{ flexDirection: 'row', alignItems: 'center', gap: 24 }}
          >
            {sizes.map(size => (
              <Toggle
                key={size}
                id={`toggle-size-${size}-${isOn ? 'on' : 'off'}`}
                aria-label={`${size} ${isOn ? 'on' : 'off'}`}
                isOn={isOn}
                size={size}
              />
            ))}
          </View>
        ))}
      </View>
    );
  },
  parameters: {
    docs: {
      description: {
        story:
          'Small (28 × 16) fits compact rows such as menus and lists. Medium (42 × 24) suits settings forms, and Large (56 × 32) gives touch targets more room. Toggles without a size render Small.',
      },
    },
  },
};

export const DisabledSizes: Story = {
  args: {
    id: 'toggle-disabled-sizes',
    isOn: false,
  },
  render: function Render() {
    return (
      <View style={{ gap: 16 }}>
        {[false, true].map(isOn => (
          <View
            key={String(isOn)}
            style={{ flexDirection: 'row', alignItems: 'center', gap: 24 }}
          >
            {sizes.map(size => (
              <Toggle
                key={size}
                id={`toggle-disabled-size-${size}-${isOn ? 'on' : 'off'}`}
                aria-label={`${size} ${isOn ? 'on' : 'off'}`}
                isOn={isOn}
                isDisabled
                size={size}
              />
            ))}
          </View>
        ))}
      </View>
    );
  },
  parameters: {
    docs: {
      description: {
        story: 'Disabled toggles keep their position and show at 50% opacity.',
      },
    },
  },
};

export const Interactive: Story = {
  args: {
    id: 'toggle-interactive',
    isOn: false,
  },
  render: function Render() {
    const [isOn, setIsOn] = useState(false);

    return (
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
        <Toggle
          id="toggle-interactive"
          size="medium"
          isOn={isOn}
          onToggle={setIsOn}
        />
        <label htmlFor="toggle-interactive">
          <Text>{isOn ? 'Enabled' : 'Disabled'}</Text>
        </label>
      </View>
    );
  },
  parameters: {
    docs: {
      description: {
        story:
          'An interactive medium toggle. Click the switch or its label, or focus it and press Space. The thumb moves over 200 ms, or instantly under reduced motion.',
      },
    },
  },
};

export const WithLabels: Story = {
  args: {
    id: 'toggle-labels',
    isOn: false,
  },
  render: function Render() {
    const [notifications, setNotifications] = useState(true);
    const [darkMode, setDarkMode] = useState(false);
    const [autoSave, setAutoSave] = useState(true);

    return (
      <View style={{ gap: 12 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
          <Toggle
            id="toggle-notifications"
            isOn={notifications}
            onToggle={setNotifications}
          />
          <Text>Notifications</Text>
        </View>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
          <Toggle
            id="toggle-dark-mode"
            isOn={darkMode}
            onToggle={setDarkMode}
          />
          <Text>Dark Mode</Text>
        </View>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
          <Toggle
            id="toggle-auto-save"
            isOn={autoSave}
            onToggle={setAutoSave}
          />
          <Text>Auto Save</Text>
        </View>
      </View>
    );
  },
  parameters: {
    docs: {
      description: {
        story: 'Multiple toggles in a settings-style layout.',
      },
    },
  },
};
