import { useState } from 'react';

import type { Meta, StoryObj } from '@storybook/react-vite';

import { SvgCheveronDown } from './icons/v1';
import { SvgInformationCircle, SvgSearchAlternate } from './icons/v2';
import { BigInput, Input, ResponsiveInput } from './Input';
import { theme } from './theme';
import { View } from './View';

const meta = {
  title: 'Components/Input',
  component: Input,
  parameters: {
    layout: 'centered',
  },
  tags: ['autodocs'],
} satisfies Meta<typeof Input>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Default: Story = {
  args: {
    placeholder: 'Enter text...',
  },
  decorators: [
    Story => (
      <View style={{ width: 250 }}>
        <Story />
      </View>
    ),
  ],
  parameters: {
    docs: {
      description: {
        story: 'A basic input field with placeholder text.',
      },
    },
  },
};

export const WithValue: Story = {
  args: {
    defaultValue: 'Hello World',
  },
  decorators: [
    Story => (
      <View style={{ width: 250 }}>
        <Story />
      </View>
    ),
  ],
  parameters: {
    docs: {
      description: {
        story: 'Input with a pre-filled value.',
      },
    },
  },
};

export const Disabled: Story = {
  args: {
    defaultValue: 'Disabled input',
    disabled: true,
  },
  decorators: [
    Story => (
      <View style={{ width: 250 }}>
        <Story />
      </View>
    ),
  ],
  parameters: {
    docs: {
      description: {
        story:
          'Disabled inputs prevent user interaction and display muted text.',
      },
    },
  },
};

export const WithOnEnter: Story = {
  render: function Render() {
    const [submittedValue, setSubmittedValue] = useState('');

    return (
      <View
        style={{
          width: 250,
          display: 'flex',
          flexDirection: 'column',
          gap: 10,
        }}
      >
        <Input
          placeholder="Press Enter to submit"
          onEnter={value => setSubmittedValue(value)}
        />
        {submittedValue && <span>Submitted: {submittedValue}</span>}
      </View>
    );
  },
  parameters: {
    docs: {
      description: {
        story: 'The onEnter callback is triggered when the user presses Enter.',
      },
    },
  },
};

export const WithOnEscape: Story = {
  render: function Render() {
    const [escaped, setEscaped] = useState(false);

    return (
      <View
        style={{
          width: 250,
          display: 'flex',
          flexDirection: 'column',
          gap: 10,
        }}
      >
        <Input
          placeholder="Press Escape to cancel"
          onEscape={() => setEscaped(true)}
        />
        {escaped && <span>Escape pressed!</span>}
      </View>
    );
  },
  parameters: {
    docs: {
      description: {
        story:
          'The onEscape callback is triggered when the user presses Escape.',
      },
    },
  },
};

export const WithOnChangeValue: Story = {
  render: function Render() {
    const [value, setValue] = useState('');

    return (
      <View
        style={{
          width: 250,
          display: 'flex',
          flexDirection: 'column',
          gap: 10,
        }}
      >
        <Input
          placeholder="Type something..."
          onChangeValue={newValue => setValue(newValue)}
        />
        <span>Current value: {value}</span>
      </View>
    );
  },
  parameters: {
    docs: {
      description: {
        story:
          'The onChangeValue callback provides the new value on each keystroke.',
      },
    },
  },
};

export const NumberInput: Story = {
  args: {
    type: 'number',
    placeholder: '0',
  },
  decorators: [
    Story => (
      <View style={{ width: 150 }}>
        <Story />
      </View>
    ),
  ],
  parameters: {
    docs: {
      description: {
        story: 'Input configured for numeric values.',
      },
    },
  },
};

export const PasswordInput: Story = {
  args: {
    type: 'password',
    size: 'extra-large',
    defaultValue: 'correct horse',
    hint: 'Use your Actual password.',
  },
  decorators: [
    Story => (
      <View style={{ width: 250 }}>
        <Story />
      </View>
    ),
  ],
  parameters: {
    docs: {
      description: {
        story:
          'Password input masks the entered text. Sign-in and setup forms use the Extra large size.',
      },
    },
  },
};

export const Sizes: Story = {
  render: () => (
    <View style={{ gap: 10 }}>
      <Input size="small" placeholder="Small" />
      <Input size="medium" placeholder="Medium" />
      <Input size="large" placeholder="Large" />
      <Input size="extra-large" placeholder="Extra Large" />
    </View>
  ),
  decorators: [
    Story => (
      <View style={{ width: 250 }}>
        <Story />
      </View>
    ),
  ],
  parameters: {
    docs: {
      description: {
        story:
          'Small, Medium, Large and Extra large are 32, 36, 40 and 44px tall at every width. The heights are minimums. Without a size, Input keeps its compact metrics for dense layouts such as table cells.',
      },
    },
  },
};

export const States: Story = {
  render: () => (
    <View style={{ gap: 10 }}>
      <Input size="medium" defaultValue="Whole Foods" />
      <Input size="medium" placeholder="Payee" />
      <Input size="medium" defaultValue="Whole Foods" disabled />
      <Input size="medium" defaultValue="not-an-email" aria-invalid />
    </View>
  ),
  decorators: [
    Story => (
      <View style={{ width: 300 }}>
        <Story />
      </View>
    ),
  ],
  parameters: {
    docs: {
      description: {
        story:
          'Default, placeholder, disabled and invalid. Hover and focus thicken the outline inwards, so the field never shifts.',
      },
    },
  },
};

export const WithHint: Story = {
  args: {
    size: 'medium',
    placeholder: 'you@example.com',
    hint: 'Used to send account updates.',
  },
  decorators: [
    Story => (
      <View style={{ width: 300 }}>
        <Story />
      </View>
    ),
  ],
  parameters: {
    docs: {
      description: {
        story:
          'Hint text sits under the field and is linked to it with aria-describedby.',
      },
    },
  },
};

export const Invalid: Story = {
  args: {
    size: 'medium',
    defaultValue: 'not-an-email',
    hint: 'Used to send account updates.',
    error: 'Enter a valid email address.',
  },
  decorators: [
    Story => (
      <View style={{ width: 300 }}>
        <Story />
      </View>
    ),
  ],
  parameters: {
    docs: {
      description: {
        story:
          'An error replaces the hint, marks the field invalid and is linked to it. Callers that set aria-invalid themselves get the same invalid styling.',
      },
    },
  },
};

export const WithAdornments: Story = {
  args: {
    size: 'medium',
    placeholder: 'Search transactions',
    leadingAdornment: <SvgSearchAlternate width={16} height={16} />,
    trailingAdornment: <SvgInformationCircle width={16} height={16} />,
  },
  decorators: [
    Story => (
      <View style={{ width: 300 }}>
        <Story />
      </View>
    ),
  ],
  parameters: {
    docs: {
      description: {
        story:
          'Leading and trailing adornments sit inside the field. With adornments, the field fills the width of its container.',
      },
    },
  },
};

export const WithPrefix: Story = {
  args: {
    size: 'medium',
    defaultValue: '(415) 555-0132',
    hint: 'Choose a country code before entering a number.',
    leadingAdornment: (
      <View
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          gap: 2,
          paddingRight: 8,
          borderRight: '1px solid ' + theme.inputBorder,
          color: theme.formInputText,
        }}
      >
        US +1
        <SvgCheveronDown width={16} height={16} />
      </View>
    ),
  },
  decorators: [
    Story => (
      <View style={{ width: 300 }}>
        <Story />
      </View>
    ),
  ],
};

export const BigInputWrapper: Story = {
  render: () => <BigInput placeholder="Search transactions" />,
  decorators: [
    Story => (
      <View style={{ width: 260 }}>
        <Story />
      </View>
    ),
  ],
  parameters: {
    docs: {
      description: {
        story:
          'BigInput is Input at the Extra large size. Existing callers keep working, and an explicit size still wins.',
      },
    },
  },
};

export const ResponsiveInputWrapper: Story = {
  render: () => <ResponsiveInput placeholder="Server URL" />,
  decorators: [
    Story => (
      <View style={{ width: 320 }}>
        <Story />
      </View>
    ),
  ],
  parameters: {
    docs: {
      description: {
        story:
          'ResponsiveInput renders one Input: Medium on wide screens and Extra large below 512px.',
      },
    },
  },
};
