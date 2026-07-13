import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import { Logo } from './Logo';
import React from 'react';

describe('Logo Component', () => {
  it('renders correctly with text', () => {
    render(<Logo />);
    expect(screen.getByText('Grill')).toBeInTheDocument();
    expect(screen.getByText('Labs')).toBeInTheDocument();
    expect(screen.getByText('G')).toBeInTheDocument();
    expect(screen.getByText('L')).toBeInTheDocument();
  });

  it('renders correctly without text', () => {
    render(<Logo showText={false} />);
    expect(screen.queryByText('Grill')).not.toBeInTheDocument();
    expect(screen.queryByText('Labs')).not.toBeInTheDocument();
    expect(screen.getByText('G')).toBeInTheDocument();
    expect(screen.getByText('L')).toBeInTheDocument();
  });
});
