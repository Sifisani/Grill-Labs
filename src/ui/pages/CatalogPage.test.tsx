import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor, fireEvent } from '@testing-library/react';
import React from 'react';

let catalog: any[] = [];
const installStarterPacks = vi.fn(async () => ({ added: 29, skipped: 0 }));
vi.mock('@infra/store/authStore', () => ({ useAuthStore: () => ({ user: { id: 'o1', ownerId: 'o1', role: 'owner' } }) }));
vi.mock('@infra/db', () => ({
  db: {
    subscribe: vi.fn(() => () => {}),
    getCatalog: vi.fn(() => catalog),
    installStarterPacks: (...a: any[]) => (installStarterPacks as any)(...a),
    logActivity: vi.fn(async () => {}),
    addCatalogItem: vi.fn(), updateCatalogItem: vi.fn(), removeCatalogItem: vi.fn(), restoreCatalogItem: vi.fn(),
  },
}));

import { CatalogPage } from './CatalogPage';

const item = (over: any) => ({ id: over.name, ownerId: 'o1', category: 'Beef', defaultUnit: 'kg', isActive: true, ...over });

describe('CatalogPage', () => {
  beforeEach(() => { installStarterPacks.mockClear(); catalog = []; });

  it('starts empty with the starter packs on offer, and adds a pack when asked', async () => {
    render(<CatalogPage />);
    expect(screen.getByText(/Your catalog is empty/)).toBeTruthy();
    expect(screen.getByText('Beef')).toBeTruthy();
    expect(screen.getByText(/0 of 29 added/)).toBeTruthy();
    expect(screen.getByText(/Add everything missing \(141\)/)).toBeTruthy();
    fireEvent.click(screen.getAllByText('Add pack')[0]);
    await waitFor(() => expect(installStarterPacks).toHaveBeenCalledWith(['beef'], expect.objectContaining({ id: 'o1' })));
    await waitFor(() => expect(screen.getByText('Added 29 items to your catalog.')).toBeTruthy());
  });

  it('adds every missing pack with one click', async () => {
    render(<CatalogPage />);
    fireEvent.click(screen.getByText(/Add everything missing/));
    await waitFor(() => expect(installStarterPacks).toHaveBeenCalledWith(['beef', 'lamb', 'pork', 'chicken', 'sausages', 'grocery'], expect.anything()));
  });

  it('lists items grouped by category, shows other names and options, and searches by them', async () => {
    catalog = [
      item({ name: 'Fillet Steak', subcategory: 'Braai / Grilling Cuts', aliases: ['Tenderloin'], starterKey: 'beef-fillet-steak' }),
      item({ name: 'Brisket', subcategory: 'Roasts & Slow Cooking', variants: ['On the bone', 'Boneless'] }),
      item({ name: 'Lamb Shanks', category: 'Lamb', subcategory: 'Roasts & Stews' }),
    ];
    render(<CatalogPage />);
    expect(screen.getByText('Fillet Steak')).toBeTruthy();
    expect(screen.getByText(/Also: Tenderloin/)).toBeTruthy();
    expect(screen.getByText(/Options: On the bone \/ Boneless/)).toBeTruthy();
    expect(screen.getByText('Braai / Grilling Cuts')).toBeTruthy();
    fireEvent.change(screen.getByPlaceholderText(/Search by name/), { target: { value: 'tenderloin' } });
    expect(screen.getByText('Fillet Steak')).toBeTruthy();
    expect(screen.queryByText('Brisket')).toBeNull();
    expect(screen.queryByText('Lamb Shanks')).toBeNull();
  });

  it('shows hidden starter items separately, with a way to restore them', async () => {
    catalog = [
      item({ name: 'Silverside', starterKey: 'beef-silverside', isActive: false }),
      item({ name: 'Topsides', starterKey: 'beef-topsides' }),
    ];
    render(<CatalogPage />);
    expect(screen.queryByText('Silverside')).toBeNull();
    fireEvent.click(screen.getByText(/Hidden items \(1\)/));
    expect(screen.getByText('Silverside')).toBeTruthy();
    expect(screen.getByText('Restore')).toBeTruthy();
    expect(screen.queryByText('Topsides')).toBeNull();
  });
});
