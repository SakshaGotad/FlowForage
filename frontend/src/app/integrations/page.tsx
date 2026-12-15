'use client';

import React, { useState, useEffect } from 'react';
import { AppShell } from '@/components/layout/AppShell';
import { integrationsApi, connectionsApi } from '@/lib/api';

const DEFAULT_INTEGRATIONS = [
  {
    key: 'github',
    displayName: 'GitHub',
    description: 'Trigger workflows from repository commits, pull requests, and issues. Automate ticket creation.',
    authType: 'oauth2',
  },
  {
    key: 'todoist',
    displayName: 'Todoist',
    description: 'Sync personal task lists, create issues, and manage todo items across projects.',
    authType: 'oauth2',
  },
  {
    key: 'slack',
    displayName: 'Slack',
    description: 'Send automated channel alerts, direct messages, and listen for mention events.',
    authType: 'oauth2',
  },
  {
    key: 'linear',
    displayName: 'Linear',
    description: 'Manage engineering issues, sync project roadmaps, and automate bug triage.',
    authType: 'oauth2',
  },
  {
    key: 'discord',
    displayName: 'Discord',
    description: 'Broadcast community announcements, notifications, and bot messages into text channels.',
    authType: 'bot_token',
  },
  {
    key: 'notion',
    displayName: 'Notion',
    description: 'Create database rows, sync notes, and trigger workflows on page changes.',
    authType: 'oauth2',
  },
];

export default function IntegrationsPage() {
  const [integrations, setIntegrations] = useState<any[]>(DEFAULT_INTEGRATIONS);
  const [connections, setConnections] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedApp, setSelectedApp] = useState<any | null>(null);
  const [showAddForm, setShowAddForm] = useState(false);
  const [manualToken, setManualToken] = useState('');
  const [manualAccountName, setManualAccountName] = useState('');
  const [connecting, setConnecting] = useState(false);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [search, setSearch] = useState('');

  const loadData = async () => {
    try {
      setLoading(true);
      const [apps, conns] = await Promise.all([
        integrationsApi.list().catch(() => []),
        connectionsApi.list().catch(() => []),
      ]);
      if (apps && apps.length > 0) {
        setIntegrations(apps);
      } else {
        setIntegrations(DEFAULT_INTEGRATIONS);
      }
      setConnections(conns || []);
    } catch (e) {
      console.error(e);
      setIntegrations(DEFAULT_INTEGRATIONS);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    // If running inside a popup callback window from OAuth redirect
    if (typeof window !== 'undefined' && window.opener) {
      const urlParams = new URLSearchParams(window.location.search);
      if (urlParams.get('success') === 'true') {
        const provider = urlParams.get('provider') || '';
        try {
          window.opener.postMessage({ type: 'FLOWFORAGE_OAUTH_SUCCESS', provider }, '*');
        } catch (e) {
          // ignore
        }
        window.close();
        return;
      }
    }

    loadData();

    // Listen for OAuth completion from popup
    const handleMessage = (event: MessageEvent) => {
      if (event.data?.type === 'FLOWFORAGE_OAUTH_SUCCESS') {
        setSuccessMessage(`Successfully connected ${event.data.provider || 'account'}!`);
        loadData();
        setShowAddForm(false);
        setTimeout(() => setSuccessMessage(null), 3000);
      }
    };

    window.addEventListener('message', handleMessage);
    return () => window.removeEventListener('message', handleMessage);
  }, []);

  const openOAuthPopup = (providerKey: string) => {
    const url = connectionsApi.getOAuthConnectUrl(providerKey);
    const width = 600;
    const height = 750;
    const left = window.screenX + (window.outerWidth - width) / 2;
    const top = window.screenY + (window.outerHeight - height) / 2;

    const popup = window.open(
      url,
      `oauth_${providerKey}`,
      `width=${width},height=${height},left=${left},top=${top},status=no,menubar=no,toolbar=no`,
    );

    if (!popup || popup.closed) {
      window.location.href = url;
      return;
    }

    const timer = setInterval(() => {
      if (popup.closed) {
        clearInterval(timer);
        loadData();
      }
    }, 1200);
  };

  const getAppConnections = (providerKey: string) => {
    return connections.filter(
      (c) => c.provider.toLowerCase() === providerKey.toLowerCase(),
    );
  };

  const handleManualConnect = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedApp) return;

    setConnecting(true);
    setErrorMessage(null);

    try {
      const existingCount = getAppConnections(selectedApp.key).length;
      const defaultName = existingCount > 0
        ? `${selectedApp.displayName} Account ${existingCount + 1}`
        : `${selectedApp.displayName} Account`;

      await connectionsApi.createManual({
        provider: selectedApp.key,
        name: manualAccountName.trim() || defaultName,
        credentials: {
          accessToken: manualToken.trim(),
          apiKey: manualToken.trim(),
        },
      });

      setSuccessMessage(`Successfully connected ${selectedApp.displayName}!`);
      setManualToken('');
      setManualAccountName('');
      setShowAddForm(false);
      await loadData();
      setTimeout(() => {
        setSuccessMessage(null);
      }, 2500);
    } catch (err: any) {
      setErrorMessage(err.message || 'Failed to connect account.');
    } finally {
      setConnecting(false);
    }
  };

  const handleDisconnect = async (connectionId: string) => {
    if (!confirm('Are you sure you want to disconnect this account?')) {
      return;
    }
    try {
      await connectionsApi.disconnect(connectionId);
      await loadData();
    } catch (err: any) {
      alert(`Error disconnecting: ${err.message}`);
    }
  };

  const filteredIntegrations = integrations.filter((app) =>
    app.displayName.toLowerCase().includes(search.toLowerCase()) ||
    app.key.toLowerCase().includes(search.toLowerCase()),
  );

  const selectedAppConns = selectedApp ? getAppConnections(selectedApp.key) : [];

  return (
    <AppShell>
      <div className="flex flex-col w-full max-w-7xl mx-auto">
        {/* Header */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-8">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-text-primary">
              Integrations Catalog
            </h1>
            <p className="text-sm text-text-secondary mt-1">
              Connect multiple SaaS accounts (Personal, Work, Team) to power your automations.
            </p>
          </div>

          <div className="flex items-center gap-3">
            <div className="relative">
              <span className="material-symbols-outlined absolute left-3 top-2.5 text-text-muted text-[18px]">
                search
              </span>
              <input
                type="text"
                placeholder="Search integrations..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="w-64 h-9 pl-9 pr-3 rounded-lg bg-surface-card border border-border-subtle text-xs text-text-primary placeholder:text-text-muted focus:outline-none focus:border-text-secondary"
              />
            </div>
          </div>
        </div>

        {/* Integration Cards Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filteredIntegrations.map((app) => {
            const appConns = getAppConnections(app.key);
            const connected = appConns.length > 0;

            return (
              <div
                key={app.key}
                className="bg-surface-card rounded-xl p-6 border border-border-subtle shadow-sm hover:border-border-hover transition-all flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-start justify-between gap-4 mb-4">
                    <div className="w-12 h-12 rounded-xl bg-surface-subtle border border-border-subtle flex items-center justify-center font-bold text-sm text-text-primary capitalize">
                      {app.key.slice(0, 2).toUpperCase()}
                    </div>
                    {connected ? (
                      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-status-success-bg text-status-success">
                        <span className="w-1.5 h-1.5 rounded-full bg-status-success"></span>
                        {appConns.length === 1 ? '1 Account Connected' : `${appConns.length} Accounts Connected`}
                      </span>
                    ) : (
                      <span className="inline-flex items-center px-2.5 py-1 rounded-full text-xs font-medium bg-surface-subtle text-text-muted">
                        Not Connected
                      </span>
                    )}
                  </div>

                  <h3 className="font-semibold text-base text-text-primary mb-1">
                    {app.displayName}
                  </h3>
                  <p className="text-xs text-text-secondary leading-relaxed line-clamp-2 mb-4">
                    {app.description}
                  </p>
                </div>

                <div className="pt-4 border-t border-border-subtle/50 flex items-center justify-between">
                  <span className="text-[11px] font-mono text-text-muted uppercase">
                    {app.authType?.replace('_', ' ')}
                  </span>
                  <button
                    onClick={() => {
                      setSelectedApp(app);
                      setShowAddForm(appConns.length === 0);
                      setErrorMessage(null);
                      setSuccessMessage(null);
                    }}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                      connected
                        ? 'bg-surface-subtle hover:bg-surface-subtle/80 text-text-primary'
                        : 'bg-brand-lime hover:bg-brand-lime-hover text-sidebar-bg'
                    }`}
                  >
                    {connected ? `Manage Accounts (${appConns.length})` : 'Connect'}
                  </button>
                </div>
              </div>
            );
          })}
        </div>

        {/* ===================================================================
            MULTI-ACCOUNT CONNECTION & MANAGEMENT MODAL
        =================================================================== */}
        {selectedApp && (
          <div className="fixed inset-0 z-50 bg-black/40 backdrop-blur-xs flex items-center justify-center p-4">
            <div className="bg-surface-card rounded-2xl w-full max-w-lg border border-border-subtle shadow-xl overflow-hidden animate-in fade-in zoom-in-95 duration-150">
              <div className="p-6 border-b border-border-subtle flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="w-9 h-9 rounded-lg bg-surface-subtle border border-border-subtle flex items-center justify-center font-bold text-xs uppercase">
                    {selectedApp.key.slice(0, 2)}
                  </div>
                  <div>
                    <h3 className="font-semibold text-base text-text-primary">
                      {selectedApp.displayName} Connections
                    </h3>
                    <p className="text-xs text-text-secondary">
                      Multi-account authentication & workspace permissions
                    </p>
                  </div>
                </div>
                <button
                  onClick={() => {
                    setSelectedApp(null);
                    setShowAddForm(false);
                  }}
                  className="p-1 rounded text-text-muted hover:text-text-primary transition-colors"
                >
                  <span className="material-symbols-outlined text-[20px]">
                    close
                  </span>
                </button>
              </div>

              <div className="p-6 max-h-[75vh] overflow-y-auto flex flex-col gap-5">
                {successMessage && (
                  <div className="p-3 rounded-lg bg-status-success-bg text-status-success text-xs font-semibold flex items-center gap-2">
                    <span className="material-symbols-outlined text-[16px]">
                      check_circle
                    </span>
                    <span>{successMessage}</span>
                  </div>
                )}

                {errorMessage && (
                  <div className="p-3 rounded-lg bg-status-error-bg text-status-error text-xs font-semibold flex items-center gap-2">
                    <span className="material-symbols-outlined text-[16px]">
                      error
                    </span>
                    <span>{errorMessage}</span>
                  </div>
                )}

                {/* List Existing Connected Accounts */}
                {selectedAppConns.length > 0 && !showAddForm && (
                  <div className="flex flex-col gap-3">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-semibold text-text-primary">
                        Connected Accounts ({selectedAppConns.length})
                      </span>
                      <button
                        type="button"
                        onClick={() => setShowAddForm(true)}
                        className="text-xs font-semibold text-brand-lime-hover hover:underline flex items-center gap-1"
                      >
                        <span className="material-symbols-outlined text-[14px]">add</span>
                        <span>Add Another Account</span>
                      </button>
                    </div>

                    <div className="flex flex-col gap-2">
                      {selectedAppConns.map((c) => (
                        <div
                          key={c.id}
                          className="p-3.5 rounded-xl bg-surface-subtle/50 border border-border-subtle flex items-center justify-between"
                        >
                          <div className="flex items-center gap-3 min-w-0">
                            <span className="w-2.5 h-2.5 rounded-full bg-status-success shrink-0"></span>
                            <div className="flex flex-col min-w-0">
                              <span className="text-xs font-semibold text-text-primary truncate">
                                {c.displayName || `${selectedApp.displayName} Account`}
                              </span>
                              <span className="text-[10px] text-text-secondary font-mono truncate">
                                {c.externalDisplayName || c.externalAccountId || 'Active Account'} • Connected on{' '}
                                {new Date(c.createdAt).toLocaleDateString()}
                              </span>
                            </div>
                          </div>

                          <button
                            type="button"
                            onClick={() => handleDisconnect(c.id)}
                            className="px-2.5 py-1 rounded bg-status-error-bg text-status-error hover:bg-status-error/20 text-[11px] font-semibold transition-colors shrink-0 ml-3"
                          >
                            Disconnect
                          </button>
                        </div>
                      ))}
                    </div>

                    <div className="flex justify-end gap-3 mt-3 pt-3 border-t border-border-subtle/50">
                      <button
                        type="button"
                        onClick={() => setSelectedApp(null)}
                        className="px-4 py-2 rounded-lg bg-surface-subtle text-xs font-semibold text-text-primary hover:bg-surface-subtle/80"
                      >
                        Done
                      </button>
                      <button
                        type="button"
                        onClick={() => setShowAddForm(true)}
                        className="px-4 py-2 rounded-lg bg-brand-lime hover:bg-brand-lime-hover text-sidebar-bg text-xs font-semibold shadow-xs"
                      >
                        + Add Another Account
                      </button>
                    </div>
                  </div>
                )}

                {/* Connect Account Form (OAuth + Token) */}
                {(showAddForm || selectedAppConns.length === 0) && (
                  <div className="flex flex-col gap-5">
                    {selectedAppConns.length > 0 && (
                      <button
                        type="button"
                        onClick={() => setShowAddForm(false)}
                        className="text-xs font-semibold text-text-secondary hover:text-text-primary self-start flex items-center gap-1"
                      >
                        ← Back to Connected Accounts
                      </button>
                    )}

                    {/* Method 1: 1-Click OAuth */}
                    {selectedApp.authType?.toLowerCase() === 'oauth2' && (
                      <div className="flex flex-col gap-2">
                        <label className="text-xs font-semibold text-text-primary">
                          Method 1: Authorize with OAuth 2.0
                        </label>
                        <p className="text-xs text-text-secondary">
                          Directly authorizes FlowForage through {selectedApp.displayName}&apos;s secure login window.
                        </p>
                        <button
                          type="button"
                          onClick={() => openOAuthPopup(selectedApp.key)}
                          className="w-full h-10 rounded-lg bg-brand-lime hover:bg-brand-lime-hover text-sidebar-bg font-semibold text-xs transition-colors flex items-center justify-center gap-2 shadow-xs mt-1"
                        >
                          <span className="material-symbols-outlined text-[16px]">
                            open_in_new
                          </span>
                          <span>Connect with {selectedApp.displayName} OAuth</span>
                        </button>
                        <p className="text-[11px] text-text-muted leading-tight mt-0.5">
                          Note: Authorizes whichever account is currently active in this browser. To link a different account without switching browser sessions, use Method 2 below.
                        </p>
                      </div>
                    )}

                    {selectedApp.authType?.toLowerCase() === 'oauth2' && (
                      <div className="relative flex items-center justify-center">
                        <div className="w-full border-t border-border-subtle"></div>
                        <span className="bg-surface-card px-3 text-[10px] font-semibold uppercase tracking-wider text-text-muted absolute">
                          Or connect with token
                        </span>
                      </div>
                    )}

                    {/* Method 2: Manual Personal Access Token / API Key */}
                    <form onSubmit={handleManualConnect} className="flex flex-col gap-3">
                      <label className="text-xs font-semibold text-text-primary">
                        {selectedApp.authType?.toLowerCase() === 'oauth2'
                          ? 'Method 2: Personal Access Token / API Secret'
                          : selectedApp.authType === 'bot_token'
                          ? 'Enter Bot Token'
                          : 'Enter Personal Access Token / API Key'}
                      </label>
                      <input
                        type="text"
                        placeholder="Account Label (e.g. Work Account, Personal, Team Bot)"
                        value={manualAccountName}
                        onChange={(e) => setManualAccountName(e.target.value)}
                        className="w-full h-9 px-3 rounded-lg bg-surface-subtle/30 border border-border-subtle text-xs text-text-primary placeholder:text-text-muted focus:outline-none focus:border-text-secondary"
                      />
                      <input
                        type="password"
                        required
                        placeholder={
                          selectedApp.authType === 'bot_token'
                            ? 'Bot Token (e.g. Bot xoxb-... or Snowflake Token)'
                            : 'Personal Access Token / API Secret Key'
                        }
                        value={manualToken}
                        onChange={(e) => setManualToken(e.target.value)}
                        className="w-full h-9 px-3 rounded-lg bg-surface-subtle/30 border border-border-subtle text-xs text-text-primary font-mono placeholder:text-text-muted focus:outline-none focus:border-text-secondary"
                      />
                      <p className="text-[11px] text-text-muted">
                        Stored securely at rest using AES-256-GCM encryption.
                      </p>
                      <div className="flex justify-end gap-2 mt-1">
                        {selectedAppConns.length > 0 && (
                          <button
                            type="button"
                            onClick={() => setShowAddForm(false)}
                            className="px-3.5 py-2 rounded-lg bg-surface-subtle text-xs font-semibold text-text-primary"
                          >
                            Cancel
                          </button>
                        )}
                        <button
                          type="submit"
                          disabled={connecting || !manualToken}
                          className="px-4 py-2 rounded-lg bg-brand-lime hover:bg-brand-lime-hover text-sidebar-bg font-semibold text-xs transition-colors disabled:opacity-50"
                        >
                          {connecting ? 'Saving Token...' : 'Save & Connect'}
                        </button>
                      </div>
                    </form>
                  </div>
                )}
              </div>
            </div>
          </div>
        )}
      </div>
    </AppShell>
  );
}
