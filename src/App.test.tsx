import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import App from './App';

describe('App', () => {
  it(`GIVEN the app
    WHEN it is shown
    THEN it has the placeholder heading`, () => {
    // Arrange: nothing to set up.

    // Act
    render(<App />);

    // Assert
    expect(
      screen.getByRole('heading', { name: 'Calendar Notes' }),
    ).toBeDefined();
  });
});
