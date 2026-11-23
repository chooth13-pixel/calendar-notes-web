import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import App from './App';

describe('App', () => {
  it('given the app, when it is shown, then it has the placeholder heading', () => {
    // Arrange: nothing to set up.

    // Act
    render(<App />);

    // Assert
    expect(
      screen.getByRole('heading', { name: 'Calendar Notes' }),
    ).toBeDefined();
  });
});
