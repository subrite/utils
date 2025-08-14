import React from 'react';

// Mock only the React SessionProvider component from next-auth/react
jest.mock('next-auth/react', () => {
  const React = require('react');
  return {
    SessionProvider: jest.fn(({ children }: any) =>
      React.createElement('div', { 'data-mock': 'SessionProvider' }, children),
    ),
  };
});

import { SessionContextProviders } from '../components/SessionProvider';

describe('SessionContextProviders', () => {
  const mockSession: any = { user: { id: 'u1', name: 'Test User' } };

  afterEach(() => {
    jest.clearAllMocks();
  });

  it('renders a React element that wraps children with next-auth SessionProvider', () => {
    const element = SessionContextProviders({
      children: React.createElement('span', null, 'child'),
      session: mockSession,
    });

    expect(React.isValidElement(element)).toBe(true);

    // The returned element should be the mocked SessionProvider
    const { SessionProvider } = require('next-auth/react');
    expect(element.type).toBe(SessionProvider);

    // Children should pass through unchanged
    expect(element.props.children.type).toBe('span');
    expect(element.props.children.props.children).toBe('child');
  });

  it('passes default props to SessionProvider when not specified', () => {
    const element = SessionContextProviders({
      children: 'x',
      session: mockSession,
    });

    expect(element.props.session).toBe(mockSession);
    expect(element.props.refetchOnWindowFocus).toBe(false);
    expect(element.props.refetchInterval).toBe(0);
  });

  it('forwards explicit refetch props to SessionProvider', () => {
    const element = SessionContextProviders({
      children: 'x',
      session: mockSession,
      refetchOnWindowFocus: true,
      refetchInterval: 42,
    });

    expect(element.props.session).toBe(mockSession);
    expect(element.props.refetchOnWindowFocus).toBe(true);
    expect(element.props.refetchInterval).toBe(42);
  });
});
