'use client';

import React, { useState, useEffect, useRef } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  workflowsApi,
  integrationsApi,
  connectionsApi,
  getStoredUser,
  clearStoredUser,
} from '@/lib/api';

interface WorkflowEditorClientProps {
  id: string;
}

interface SchemaProperty {
  type?: string;
  description?: string;
  properties?: Record<string, SchemaProperty>;
  enum?: string[];
}

interface AppOperation {
  key: string;
  name: string;
  desc: string;
  inputSchema?: {
    type?: string;
    properties?: Record<string, SchemaProperty>;
    required?: string[];
  };
  outputSchema?: {
    type?: string;
    properties?: Record<string, SchemaProperty>;
    required?: string[];
  };
}

interface AppDefinition {
  key: string;
  name: string;
  desc: string;
  authType: string;
  triggers: AppOperation[];
  actions: AppOperation[];
}

interface CanvasNode {
  id: string;
  type: 'trigger' | 'action';
  x: number;
  y: number;
  provider: string;
  operationKey: string;
  operationName: string;
  connectionId?: string;
  inputMapping?: Record<string, any>;
}

const DEFAULT_APPS: AppDefinition[] = [
  {
    key: 'github',
    name: 'GitHub',
    desc: 'Trigger on new issues, commits & PRs',
    authType: 'OAuth 2.0 / PAT',
    triggers: [
      { key: 'issue.created', name: 'Issue Created', desc: 'Triggers when a new issue is opened in a repository' },
      { key: 'issue.closed', name: 'Issue Closed', desc: 'Triggers when an existing issue is marked as closed' },
    ],
    actions: [
      { key: 'issue.create', name: 'Create Issue', desc: 'Creates a new issue in a GitHub repository' },
    ],
  },
  {
    key: 'todoist',
    name: 'Todoist',
    desc: 'Manage tasks, due dates & projects',
    authType: 'API Token',
    triggers: [],
    actions: [
      { key: 'task.create', name: 'Create Task', desc: 'Creates a new task in Todoist' },
    ],
  },
  {
    key: 'slack',
    name: 'Slack',
    desc: 'Post channel alerts & team messages',
    authType: 'OAuth 2.0 / Bot',
    triggers: [
      { key: 'message.received', name: 'New Channel Message', desc: 'Triggers when a message is posted to a channel' },
    ],
    actions: [
      { key: 'message.send', name: 'Send Channel Message', desc: 'Posts a formatted message to a Slack channel' },
    ],
  },
  {
    key: 'linear',
    name: 'Linear',
    desc: 'Sync engineering roadmaps & issues',
    authType: 'OAuth 2.0 / API Key',
    triggers: [
      { key: 'issue.created', name: 'Issue Created', desc: 'Triggers when a new ticket is logged in Linear' },
    ],
    actions: [
      { key: 'issue.create', name: 'Create Issue', desc: 'Creates a new issue in a Linear team' },
    ],
  },
  {
    key: 'discord',
    name: 'Discord',
    desc: 'Post notifications via Discord bot',
    authType: 'Bot Token',
    triggers: [
      { key: 'message.received', name: 'Message Received', desc: 'Triggers when a text channel receives a message' },
    ],
    actions: [
      { key: 'message.send', name: 'Send Channel Message', desc: 'Posts a message to a Discord text channel' },
    ],
  },
  {
    key: 'notion',
    name: 'Notion',
    desc: 'Create database rows & page notes',
    authType: 'Integration Token',
    triggers: [
      { key: 'page.created', name: 'Page Created', desc: 'Triggers when a page is added to a database' },
    ],
    actions: [
      { key: 'page.create', name: 'Create Page / Item', desc: 'Inserts a new page into a database' },
    ],
  },
];

export default function WorkflowEditorClient({ id }: WorkflowEditorClientProps) {
  const router = useRouter();
  const isNew = id === 'new';

  // Workflow meta
  const [workflowName, setWorkflowName] = useState('Sync GitHub Issues to Todoist');
  const [description, setDescription] = useState('Automatically create tasks in Todoist when new GitHub issues are opened.');
  const [status, setStatus] = useState('draft');
  const [saveStatus, setSaveStatus] = useState<'saved' | 'saving' | 'unsaved'>('saved');

  // Canvas nodes with x, y coordinates
  const [nodes, setNodes] = useState<CanvasNode[]>([
    {
      id: 'trigger',
      type: 'trigger',
      x: 320,
      y: 80,
      provider: 'github',
      operationKey: 'issue.created',
      operationName: 'Issue Created',
      connectionId: '',
    },
    {
      id: 'step_1',
      type: 'action',
      x: 320,
      y: 280,
      provider: 'todoist',
      operationKey: 'task.create',
      operationName: 'Create Task',
      connectionId: '',
      inputMapping: {
        content: '{{trigger.output.issue.title}}',
        description: 'Issue #{{trigger.output.issue.number}}: {{trigger.output.issue.body}}',
      },
    },
  ]);

  // Canvas interaction
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>('trigger');
  const [draggingNodeId, setDraggingNodeId] = useState<string | null>(null);
  const [dragOffset, setDragOffset] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [zoom, setZoom] = useState(1);
  const canvasRef = useRef<HTMLDivElement>(null);

  // App & Connection state
  const [apps, setApps] = useState<AppDefinition[]>(DEFAULT_APPS);
  const [focusedField, setFocusedField] = useState<string | null>(null);
  const [connections, setConnections] = useState<any[]>([]);
  const [activeTab, setActiveTab] = useState<'config' | 'test'>('config');

  // In-drawer connection creation
  const [showConnectModal, setShowConnectModal] = useState(false);
  const [connectLabel, setConnectLabel] = useState('');
  const [connectToken, setConnectToken] = useState('');
  const [connecting, setConnecting] = useState(false);
  const [connectMsg, setConnectMsg] = useState<string | null>(null);

  // Test execution state
  const [testing, setTesting] = useState(false);
  const [testResult, setTestResult] = useState<any | null>(null);

  // Publish modal
  const [showPublishModal, setShowPublishModal] = useState(false);

  // Load existing workflow and backend data
  useEffect(() => {
    const storedUser = getStoredUser();
    if (!storedUser) {
      clearStoredUser();
      router.replace('/login');
      return;
    }

    async function load() {
      try {
        const [backendApps, backendConns] = await Promise.all([
          integrationsApi.list().catch(() => []),
          connectionsApi.list().catch(() => []),
        ]);

        if (backendApps && backendApps.length > 0) {
          // Load real triggers & actions (with inputSchema & outputSchema) for all apps
          const enrichedApps = await Promise.all(
            DEFAULT_APPS.map(async (localApp) => {
              const matched = backendApps.find((ba: any) => ba.key === localApp.key);
              const [triggersRes, actionsRes] = await Promise.all([
                integrationsApi.getTriggers(localApp.key).catch(() => null),
                integrationsApi.getActions(localApp.key).catch(() => null),
              ]);

              const mapOp = (op: any): AppOperation => ({
                key: op.key,
                name: op.displayName || op.name || op.key,
                desc: op.description || op.desc || '',
                inputSchema: op.inputSchema,
                outputSchema: op.outputSchema,
              });

              return {
                ...localApp,
                name: matched?.displayName || localApp.name,
                desc: matched?.description || localApp.desc,
                triggers:
                  Array.isArray(triggersRes) && triggersRes.length > 0
                    ? triggersRes.map(mapOp)
                    : localApp.triggers,
                actions:
                  Array.isArray(actionsRes) && actionsRes.length > 0
                    ? actionsRes.map(mapOp)
                    : localApp.actions,
              };
            }),
          );
          setApps(enrichedApps);
        }
        setConnections(backendConns || []);

        if (!isNew) {
          const wf = await workflowsApi.get(id);
          if (wf) {
            setWorkflowName(wf.name);
            setDescription(wf.description || '');
            setStatus(wf.status);

            const updatedNodes: CanvasNode[] = [];
            if (wf.trigger) {
              updatedNodes.push({
                id: 'trigger',
                type: 'trigger',
                x: 320,
                y: 80,
                provider: wf.trigger.provider,
                operationKey: wf.trigger.operationKey,
                operationName: wf.trigger.operationKey === 'issue.created' ? 'Issue Created' : wf.trigger.operationKey,
                connectionId: wf.trigger.connectionId || '',
              });
            }
            if (wf.steps && wf.steps.length > 0) {
              wf.steps.forEach((s: any, idx: number) => {
                updatedNodes.push({
                  id: s.id || `step_${idx + 1}`,
                  type: 'action',
                  x: 320,
                  y: 280 + idx * 180,
                  provider: s.provider,
                  operationKey: s.operationKey,
                  operationName: s.operationKey === 'task.create' ? 'Create Task' : s.operationKey,
                  connectionId: s.connectionId || '',
                  inputMapping: s.inputMapping || {},
                });
              });
            }
            if (updatedNodes.length > 0) {
              setNodes(updatedNodes);
            }
          }
        }
      } catch (e) {
        console.error('Failed to load workflow data', e);
      }
    }
    load();
  }, [id, isNew]);

  // Dragging handlers
  const handlePointerDown = (nodeId: string, e: React.PointerEvent) => {
    e.stopPropagation();
    try {
      (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    } catch (err) {}
    setSelectedNodeId(nodeId);
    setDraggingNodeId(nodeId);

    const node = nodes.find((n) => n.id === nodeId);
    if (node && canvasRef.current) {
      const canvasRect = canvasRef.current.getBoundingClientRect();
      setDragOffset({
        x: (e.clientX - canvasRect.left) / zoom - node.x,
        y: (e.clientY - canvasRect.top) / zoom - node.y,
      });
    }
  };

  const handlePointerMove = (e: React.PointerEvent) => {
    if (!draggingNodeId || !canvasRef.current) return;
    const canvasRect = canvasRef.current.getBoundingClientRect();
    const curX = (e.clientX - canvasRect.left) / zoom - dragOffset.x;
    const curY = (e.clientY - canvasRect.top) / zoom - dragOffset.y;

    setNodes((prev) =>
      prev.map((n) => {
        if (n.id === draggingNodeId) {
          return {
            ...n,
            x: Math.max(20, Math.round(curX / 10) * 10),
            y: Math.max(20, Math.round(curY / 10) * 10),
          };
        }
        return n;
      }),
    );
    setSaveStatus('unsaved');
  };

  const handlePointerUp = (e?: React.PointerEvent) => {
    if (draggingNodeId && e) {
      try {
        (e.currentTarget as HTMLElement).releasePointerCapture(e.pointerId);
      } catch (err) {}
    }
    setDraggingNodeId(null);
  };

  // Selected node
  const activeNode = nodes.find((n) => n.id === selectedNodeId) || nodes[0];
  const activeApp = apps.find((a) => a.key === activeNode?.provider) || apps[0];
  const activeOps = activeNode?.type === 'trigger' ? activeApp?.triggers : activeApp?.actions;
  const activeOperation = activeOps?.find((op) => op.key === activeNode?.operationKey) || activeOps?.[0];

  const buildInitialMapping = (providerKey: string, op?: AppOperation): Record<string, any> => {
    const props = op?.inputSchema?.properties;
    if (!props) return {};
    const initial: Record<string, any> = {};
    for (const [key, prop] of Object.entries(props)) {
      if (providerKey === 'slack' && key === 'channel') {
        initial[key] = '#general';
      } else if (prop.type === 'boolean') {
        initial[key] = false;
      } else {
        initial[key] = '';
      }
    }
    return initial;
  };

  // Extract available {{trigger.output.*}} and {{steps.<id>.output.*}} tokens from preceding nodes
  const getAvailableTokens = () => {
    const tokens: { sourceLabel: string; label: string; token: string }[] = [];
    const activeIdx = nodes.findIndex((n) => n.id === activeNode?.id);
    const precedingNodes = activeIdx > 0 ? nodes.slice(0, activeIdx) : [];

    const extractProps = (
      props: Record<string, SchemaProperty> | undefined,
      prefix: string,
      sourceLabel: string,
    ) => {
      if (!props) return;
      for (const [key, prop] of Object.entries(props)) {
        if (prop.type === 'object' && prop.properties) {
          extractProps(prop.properties, `${prefix}.${key}`, sourceLabel);
        } else {
          tokens.push({
            sourceLabel,
            label: key,
            token: `{{${prefix}.${key}}}`,
          });
        }
      }
    };

    for (const node of precedingNodes) {
      const app = apps.find((a) => a.key === node.provider);
      const ops = node.type === 'trigger' ? app?.triggers : app?.actions;
      const op = ops?.find((o) => o.key === node.operationKey) || ops?.[0];
      const prefix = node.type === 'trigger' ? 'trigger.output' : `steps.${node.id}.output`;
      const sourceLabel =
        node.type === 'trigger'
          ? `Trigger (${app?.name || node.provider})`
          : `Step (${app?.name || node.provider})`;

      if (op?.outputSchema?.properties) {
        extractProps(op.outputSchema.properties, prefix, sourceLabel);
      } else if (node.type === 'trigger' && node.provider === 'github') {
        tokens.push(
          { sourceLabel, label: 'issue.title', token: '{{trigger.output.issue.title}}' },
          { sourceLabel, label: 'issue.number', token: '{{trigger.output.issue.number}}' },
          { sourceLabel, label: 'issue.body', token: '{{trigger.output.issue.body}}' },
          { sourceLabel, label: 'issue.html_url', token: '{{trigger.output.issue.html_url}}' },
        );
      }
    }

    return tokens;
  };

  // Update selected node properties
  const updateActiveNode = (updates: Partial<CanvasNode>) => {
    setNodes((prev) =>
      prev.map((n) => (n.id === activeNode.id ? { ...n, ...updates } : n)),
    );
    setSaveStatus('unsaved');
  };

  // Add or insert an action step anywhere in the pipeline
  const handleAddStep = (insertAtIndex?: number) => {
    const usedProviders = new Set(nodes.map((n) => n.provider));
    const nextApp =
      apps.find((a) => a.actions.length > 0 && !usedProviders.has(a.key)) ||
      apps.find((a) => a.key === 'slack') ||
      apps.find((a) => a.actions.length > 0) ||
      apps[0];

    const defaultOp = nextApp.actions[0];
    const newStepId = `step_${Date.now()}`;

    const targetIndex =
      typeof insertAtIndex === 'number' && insertAtIndex > 0 && insertAtIndex <= nodes.length
        ? insertAtIndex
        : nodes.length;

    const prevNode = nodes[targetIndex - 1];
    const newX = prevNode ? prevNode.x : 320;
    const newY = prevNode ? prevNode.y + 190 : 440;

    const newNode: CanvasNode = {
      id: newStepId,
      type: 'action',
      x: newX,
      y: newY,
      provider: nextApp.key,
      operationKey: defaultOp?.key || 'action',
      operationName: defaultOp?.name || 'Action',
      connectionId: '',
      inputMapping: buildInitialMapping(nextApp.key, defaultOp),
    };

    setNodes((prev) => {
      const before = prev.slice(0, targetIndex);
      const after = prev.slice(targetIndex).map((n) => ({
        ...n,
        y: n.y + 190,
      }));
      return [...before, newNode, ...after];
    });
    setSelectedNodeId(newStepId);
    setFocusedField(null);
    setSaveStatus('unsaved');
  };

  // Remove an action step and compact downstream node positions
  const handleDeleteStep = (nodeId: string, e?: React.MouseEvent) => {
    e?.stopPropagation();
    if (nodes.filter((n) => n.type === 'action').length <= 1) {
      alert('A workflow must have at least one action step.');
      return;
    }
    setNodes((prev) => {
      const idx = prev.findIndex((n) => n.id === nodeId);
      if (idx === -1) return prev;
      return prev
        .filter((n) => n.id !== nodeId)
        .map((n, newIdx) => (newIdx >= idx ? { ...n, y: Math.max(80, n.y - 190) } : n));
    });
    if (selectedNodeId === nodeId) {
      setSelectedNodeId('trigger');
    }
    setSaveStatus('unsaved');
  };

  // Connect new account inline
  const handleInlineConnect = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!connectToken) return;
    setConnecting(true);
    setConnectMsg(null);

    try {
      const label = connectLabel.trim() || `${activeApp.name} Account`;
      const newConn = await connectionsApi.createManual({
        provider: activeNode.provider,
        name: label,
        credentials: {
          accessToken: connectToken,
          apiKey: connectToken,
        },
      });

      const updated = await connectionsApi.list();
      setConnections(updated);
      updateActiveNode({ connectionId: newConn.id });
      setConnectMsg('Account connected successfully!');
      setConnectToken('');
      setConnectLabel('');
      setTimeout(() => {
        setShowConnectModal(false);
        setConnectMsg(null);
      }, 1000);
    } catch (err: any) {
      setConnectMsg(`Error: ${err.message}`);
    } finally {
      setConnecting(false);
    }
  };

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

    const timer = setInterval(async () => {
      if (popup.closed) {
        clearInterval(timer);
        const updated = await connectionsApi.list().catch(() => []);
        setConnections(updated);
        const latest = updated.filter(
          (c: any) => c.provider.toLowerCase() === providerKey.toLowerCase(),
        )[0];
        if (latest) {
          updateActiveNode({ connectionId: latest.id });
          setShowConnectModal(false);
        }
      }
    }, 1200);
  };

  // Save workflow definition to backend
  const handleSave = async (publish = false) => {
    setSaveStatus('saving');
    const newStatus = publish ? 'active' : status;

    const triggerNode = nodes.find((n) => n.type === 'trigger') || nodes[0];
    const actionNodes = nodes.filter((n) => n.type === 'action');

    const payload = {
      name: workflowName,
      description,
      status: newStatus,
      trigger: {
        provider: triggerNode.provider,
        operationKey: triggerNode.operationKey,
        connectionId: triggerNode.connectionId || undefined,
      },
      steps: actionNodes.map((an) => ({
        id: an.id,
        provider: an.provider,
        operationKey: an.operationKey,
        connectionId: an.connectionId || undefined,
        inputMapping: an.inputMapping || {},
      })),
    };

    try {
      if (isNew) {
        const created = await workflowsApi.create(payload);
        setSaveStatus('saved');
        setStatus(newStatus);
        router.push(`/workflows/${created.id}/edit`);
      } else {
        await workflowsApi.update(id, payload);
        setSaveStatus('saved');
        setStatus(newStatus);
      }
    } catch (e: any) {
      alert(`Save failed: ${e.message}`);
      setSaveStatus('unsaved');
    }
  };

  // Test action step
  const handleTestStep = async () => {
    setTesting(true);
    setTestResult(null);

    try {
      const res = await workflowsApi.testStep({
        provider: activeNode.provider,
        operationKey: activeNode.operationKey,
        connectionId: activeNode.connectionId || undefined,
        input: activeNode.inputMapping || {
          content: 'Sample Task from FlowForage Test Panel',
          description: 'Testing provider execution directly from canvas.',
        },
      });
      setTestResult(res);
    } catch (err: any) {
      setTestResult({
        success: false,
        error: { message: err.message },
      });
    } finally {
      setTesting(false);
    }
  };

  // Insert token into input field
  const insertToken = (field: string, token: string) => {
    const curVal = activeNode.inputMapping?.[field] || '';
    const nextVal = (curVal ? curVal + ' ' : '') + token;
    updateActiveNode({
      inputMapping: {
        ...(activeNode.inputMapping || {}),
        [field]: nextVal,
      },
    });
  };

  // Trigger & Action nodes for publishing
  const triggerNode = nodes.find((n) => n.type === 'trigger') || nodes[0];
  const actionNodes = nodes.filter((n) => n.type === 'action');

  return (
    <div
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      className="min-h-screen bg-surface-canvas flex flex-col text-text-primary select-none overflow-hidden"
    >
      {/* =====================================================================
          Top Navigation Toolbar
      ====================================================================== */}
      <header className="h-16 bg-surface-card border-b border-border-subtle px-6 flex items-center justify-between z-40">
        <div className="flex items-center gap-4">
          <Link
            href="/workflows"
            className="p-1.5 rounded-lg hover:bg-surface-subtle text-text-secondary hover:text-text-primary transition-colors flex items-center gap-1 text-xs font-semibold"
          >
            <span className="material-symbols-outlined text-[18px]">
              arrow_back
            </span>
            <span>Workflows</span>
          </Link>

          <div className="h-4 w-px bg-border-subtle"></div>

          <div className="flex items-center gap-2">
            <input
              type="text"
              value={workflowName}
              onChange={(e) => {
                setWorkflowName(e.target.value);
                setSaveStatus('unsaved');
              }}
              className="text-base font-bold text-text-primary bg-transparent hover:bg-surface-subtle/50 px-2 py-1 rounded focus:outline-none focus:bg-surface-subtle/80"
            />
            <span
              className={`px-2 py-0.5 rounded-full text-[10px] font-semibold uppercase ${
                status === 'active'
                  ? 'bg-status-success-bg text-status-success'
                  : 'bg-surface-subtle text-text-muted'
              }`}
            >
              {status}
            </span>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <span className="text-xs text-text-muted font-mono flex items-center gap-1.5 mr-2">
            <span
              className={`w-2 h-2 rounded-full ${
                saveStatus === 'saved'
                  ? 'bg-status-success'
                  : saveStatus === 'saving'
                  ? 'bg-status-warning'
                  : 'bg-text-muted'
              }`}
            ></span>
            <span className="capitalize">{saveStatus}</span>
          </span>

          <button
            onClick={() => handleSave(false)}
            className="h-9 px-3.5 rounded-lg bg-surface-card border border-border-subtle hover:bg-surface-subtle text-text-primary text-xs font-semibold transition-colors"
          >
            Save Draft
          </button>

          <button
            onClick={() => setShowPublishModal(true)}
            className="h-9 px-4 rounded-lg bg-brand-lime hover:bg-brand-lime-hover text-sidebar-bg text-xs font-semibold flex items-center gap-1.5 transition-colors shadow-xs"
          >
            <span className="material-symbols-outlined text-[16px]">publish</span>
            <span>Publish</span>
          </button>
        </div>
      </header>

      {/* =====================================================================
          Main Canvas & Configuration Sidebar Layout
      ====================================================================== */}
      <div className="flex-1 flex overflow-hidden relative">
        {/* Central Draggable Node Canvas */}
        <div
          ref={canvasRef}
          onClick={(e) => {
            if (e.target === e.currentTarget) {
              setSelectedNodeId(null);
            }
          }}
          className="flex-1 relative bg-[radial-gradient(#D3D3C2_1px,transparent_1px)] [background-size:16px_16px] overflow-auto"
          style={{ transform: `scale(${zoom})`, transformOrigin: '0 0' }}
        >
          <div
            className="relative"
            style={{
              minWidth: '100%',
              minHeight: `${Math.max(800, (nodes[nodes.length - 1]?.y || 400) + 260)}px`,
            }}
          >
          {/* Floating Canvas Action to Add More Steps */}
          <div className="absolute top-6 left-6 z-20 flex items-center gap-2">
            <button
              type="button"
              onClick={() => handleAddStep()}
              className="h-9 px-3.5 rounded-xl bg-surface-card border border-border-subtle hover:border-brand-lime text-text-primary text-xs font-semibold flex items-center gap-2 shadow-sm transition-all hover:bg-brand-lime-soft/40"
            >
              <span className="material-symbols-outlined text-[18px] text-brand-lime-hover">add_circle</span>
              <span>Add Action Step</span>
            </button>
            <span className="text-[11px] text-text-muted font-mono bg-surface-card/80 px-2.5 py-1.5 rounded-lg border border-border-subtle/60">
              {nodes.length} {nodes.length === 1 ? 'step' : 'steps'} in pipeline
            </span>
          </div>

          {/* Dynamic Sequential SVG Connector Lines */}
          <svg className="absolute inset-0 w-full h-full pointer-events-none z-0">
            <defs>
              <marker
                id="arrow"
                viewBox="0 0 10 10"
                refX="6"
                refY="5"
                markerWidth="6"
                markerHeight="6"
                orient="auto-start-reverse"
              >
                <path d="M 0 1 L 10 5 L 0 9 z" fill="#695A79" />
              </marker>
            </defs>
            {nodes.slice(0, -1).map((fromNode, i) => {
              const toNode = nodes[i + 1];
              const startX = fromNode.x + 144;
              const startY = fromNode.y + 115;
              const endX = toNode.x + 144;
              const endY = toNode.y;
              return (
                <path
                  key={`connector-${fromNode.id}-${toNode.id}`}
                  d={`M ${startX} ${startY} C ${startX} ${startY + 60}, ${endX} ${endY - 60}, ${endX} ${endY}`}
                  fill="none"
                  stroke="#695A79"
                  strokeWidth="2"
                  strokeDasharray="4 4"
                  markerEnd="url(#arrow)"
                />
              );
            })}
          </svg>

          {/* Insert-Between "+" Buttons on Every Connector */}
          {nodes.slice(0, -1).map((fromNode, i) => {
            const toNode = nodes[i + 1];
            const midX = (fromNode.x + toNode.x) / 2 + 144;
            const midY = (fromNode.y + 115 + toNode.y) / 2;
            return (
              <button
                key={`insert-between-${fromNode.id}-${toNode.id}`}
                type="button"
                title="Insert action step here"
                onClick={(e) => {
                  e.stopPropagation();
                  handleAddStep(i + 1);
                }}
                style={{
                  left: `${midX}px`,
                  top: `${midY}px`,
                  transform: 'translate(-50%, -50%)',
                }}
                className="absolute z-15 w-7 h-7 rounded-full bg-surface-card border border-border-subtle hover:border-brand-lime hover:bg-brand-lime text-text-secondary hover:text-sidebar-bg flex items-center justify-center shadow-sm transition-all"
              >
                <span className="material-symbols-outlined text-[16px]">add</span>
              </button>
            );
          })}

          {/* Render All Draggable Canvas Nodes */}
          {nodes.map((node, nodeIdx) => {
            const isSelected = selectedNodeId === node.id;
            const app = apps.find((a) => a.key === node.provider) || apps[0];

            return (
              <div
                key={node.id}
                onPointerDown={(e) => handlePointerDown(node.id, e)}
                onPointerUp={(e) => handlePointerUp(e)}
                onClick={(e) => {
                  e.stopPropagation();
                  setSelectedNodeId(node.id);
                }}
                style={{
                  transform: `translate3d(${node.x}px, ${node.y}px, 0)`,
                  touchAction: 'none',
                }}
                className={`absolute w-72 bg-surface-card rounded-2xl p-4 cursor-grab active:cursor-grabbing shadow-sm hover:shadow-md transition-shadow z-10 border-2 ${
                  isSelected
                    ? 'border-brand-lime ring-2 ring-brand-lime/30'
                    : 'border-border-subtle'
                }`}
              >
                {/* Node Header */}
                <div className="flex items-center justify-between mb-3">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-text-muted font-mono pointer-events-none">
                    {node.type === 'trigger'
                      ? '1. Trigger Event'
                      : `${nodeIdx + 1}. Action Step`}
                  </span>
                  <div className="flex items-center gap-1.5">
                    <span className="text-[10px] px-2 py-0.5 rounded font-mono font-semibold uppercase bg-surface-subtle text-text-secondary pointer-events-none">
                      {node.provider}
                    </span>
                    {node.type === 'action' && nodes.filter((n) => n.type === 'action').length > 1 && (
                      <button
                        type="button"
                        onPointerDown={(e) => e.stopPropagation()}
                        onClick={(e) => handleDeleteStep(node.id, e)}
                        className="p-1 rounded text-text-muted hover:text-status-error hover:bg-status-error-bg/50 transition-colors cursor-pointer"
                        title="Delete this step"
                      >
                        <span className="material-symbols-outlined text-[15px]">delete</span>
                      </button>
                    )}
                  </div>
                </div>

                {/* Node Content */}
                <div className="flex items-center gap-3 pointer-events-none">
                  <div
                    className={`w-10 h-10 rounded-xl flex items-center justify-center font-bold text-xs uppercase ${
                      node.type === 'trigger'
                        ? 'bg-surface-subtle text-text-primary'
                        : 'bg-brand-lime text-sidebar-bg'
                    }`}
                  >
                    {node.provider.slice(0, 2)}
                  </div>
                  <div className="flex flex-col min-w-0">
                    <span className="font-bold text-sm text-text-primary truncate">
                      {node.operationName}
                    </span>
                    <span className="text-[11px] text-text-secondary truncate">
                      {app.name} integration
                    </span>
                  </div>
                </div>

                {/* Connection Status Pill */}
                <div className="mt-3 pt-2.5 border-t border-border-subtle/50 flex items-center justify-between text-[11px] pointer-events-none">
                  <span className="text-text-muted">Account:</span>
                  <span className="font-medium text-text-primary truncate max-w-[140px]">
                    {node.connectionId
                      ? connections.find((c) => c.id === node.connectionId)?.displayName || 'Connected'
                      : 'Default account'}
                  </span>
                </div>
              </div>
            );
          })}

          {/* Zapier-style "+ Add Step" button right below the last node */}
          {nodes.length > 0 && (
            <button
              type="button"
              onClick={() => handleAddStep()}
              style={{
                left: `${(nodes[nodes.length - 1]?.x || 320) + 144}px`,
                top: `${(nodes[nodes.length - 1]?.y || 280) + 148}px`,
                transform: 'translateX(-50%)',
              }}
              className="absolute z-10 h-9 px-4 rounded-full bg-surface-card border border-border-subtle hover:border-brand-lime hover:bg-brand-lime-soft/50 text-text-primary text-xs font-semibold flex items-center gap-1.5 shadow-sm transition-all"
            >
              <span className="material-symbols-outlined text-[16px] text-brand-lime-hover">
                add
              </span>
              <span>Add Step</span>
            </button>
          )}
          </div>
        </div>

        {/* Zoom Controls (Bottom Left of Canvas) */}
        <div className="absolute bottom-6 left-6 z-30 flex items-center gap-1 bg-surface-card border border-border-subtle rounded-lg p-1 shadow-sm">
          <button
            onClick={() => setZoom((z) => Math.max(0.6, z - 0.1))}
            className="p-1 rounded hover:bg-surface-subtle text-text-secondary"
            title="Zoom Out"
          >
            <span className="material-symbols-outlined text-[16px]">remove</span>
          </button>
          <span className="font-mono text-xs px-2 text-text-secondary">
            {Math.round(zoom * 100)}%
          </span>
          <button
            onClick={() => setZoom((z) => Math.min(1.4, z + 0.1))}
            className="p-1 rounded hover:bg-surface-subtle text-text-secondary"
            title="Zoom In"
          >
            <span className="material-symbols-outlined text-[16px]">add</span>
          </button>
          <button
            onClick={() => setZoom(1)}
            className="p-1 rounded hover:bg-surface-subtle text-text-secondary ml-1"
            title="Reset Zoom"
          >
            <span className="material-symbols-outlined text-[16px]">restart_alt</span>
          </button>
        </div>

        {/* ===================================================================
            Right Contextual Configuration Drawer
        =================================================================== */}
        <aside className="w-96 bg-surface-card border-l border-border-subtle flex flex-col z-30 overflow-hidden shadow-lg">
          {/* Drawer Tabs */}
          <div className="h-12 border-b border-border-subtle px-4 flex items-center justify-between bg-surface-subtle/30">
            <div className="flex gap-2">
              <button
                onClick={() => setActiveTab('config')}
                className={`text-xs font-semibold px-3 py-1.5 rounded-md transition-colors ${
                  activeTab === 'config'
                    ? 'bg-surface-card text-text-primary shadow-xs'
                    : 'text-text-secondary hover:text-text-primary'
                }`}
              >
                Configuration
              </button>
              <button
                onClick={() => setActiveTab('test')}
                className={`text-xs font-semibold px-3 py-1.5 rounded-md transition-colors ${
                  activeTab === 'test'
                    ? 'bg-surface-card text-text-primary shadow-xs'
                    : 'text-text-secondary hover:text-text-primary'
                }`}
              >
                Test Step
              </button>
            </div>
            <span className="font-mono text-[10px] text-text-muted uppercase">
              {activeNode.type}
            </span>
          </div>

          {/* Drawer Body */}
          <div className="flex-1 overflow-y-auto p-5 flex flex-col gap-5">
            {activeTab === 'config' ? (
              <>
                {/* 1. Application Selector Grid */}
                <div>
                  <label className="block text-xs font-semibold text-text-primary mb-2">
                    1. Select Application
                  </label>
                  <div className="grid grid-cols-2 gap-2">
                    {apps.map((app) => {
                      const ops = activeNode.type === 'trigger' ? app.triggers : app.actions;
                      const isDisabled = ops.length === 0;
                      return (
                        <button
                          key={app.key}
                          type="button"
                          disabled={isDisabled}
                          onClick={() => {
                            const defaultOp = ops[0];
                            if (!defaultOp) return;
                            setFocusedField(null);
                            updateActiveNode({
                              provider: app.key,
                              operationKey: defaultOp.key,
                              operationName: defaultOp.name,
                              connectionId: '',
                              inputMapping:
                                activeNode.type === 'action'
                                  ? buildInitialMapping(app.key, defaultOp)
                                  : undefined,
                            });
                          }}
                          className={`p-2.5 rounded-xl border text-left transition-all flex items-center gap-2.5 ${
                            isDisabled
                              ? 'opacity-45 cursor-not-allowed border-border-subtle bg-surface-subtle/10'
                              : activeNode.provider === app.key
                              ? 'border-brand-lime bg-brand-lime-soft/40 shadow-xs'
                              : 'border-border-subtle bg-surface-subtle/20 hover:border-text-secondary'
                          }`}
                        >
                          <div className="w-7 h-7 rounded-lg bg-surface-card border border-border-subtle flex items-center justify-center font-bold text-[11px] uppercase shrink-0">
                            {app.key.slice(0, 2)}
                          </div>
                          <div className="flex flex-col min-w-0">
                            <span className="font-semibold text-xs text-text-primary truncate">
                              {app.name}
                            </span>
                            <span className="text-[10px] text-text-secondary truncate font-mono">
                              {isDisabled ? 'Actions only' : app.authType}
                            </span>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* 2. Operation Selector */}
                <div>
                  <label className="block text-xs font-semibold text-text-primary mb-1.5">
                    2. Select Event / Action
                  </label>
                  {((activeNode.type === 'trigger' ? activeApp.triggers : activeApp.actions) || []).length === 0 ? (
                    <p className="text-xs text-text-muted italic">
                      No operations available for {activeApp.name} in this mode.
                    </p>
                  ) : (
                    <div className="flex flex-col gap-1.5">
                      {((activeNode.type === 'trigger' ? activeApp.triggers : activeApp.actions) || []).map((op) => (
                        <div
                          key={op.key}
                          onClick={() => {
                            setFocusedField(null);
                            updateActiveNode({
                              operationKey: op.key,
                              operationName: op.name,
                              inputMapping:
                                activeNode.type === 'action'
                                  ? buildInitialMapping(activeApp.key, op)
                                  : undefined,
                            });
                          }}
                          className={`p-2.5 rounded-lg border cursor-pointer text-left transition-all ${
                            activeNode.operationKey === op.key
                              ? 'border-brand-lime bg-brand-lime-soft/30'
                              : 'border-border-subtle hover:bg-surface-subtle/40'
                          }`}
                        >
                          <div className="font-semibold text-xs text-text-primary">
                            {op.name}
                          </div>
                          <div className="text-[11px] text-text-secondary mt-0.5">
                            {op.desc}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* 3. Account Connection Selector */}
                <div className="pt-3 border-t border-border-subtle/50">
                  <div className="flex items-center justify-between mb-1.5">
                    <label className="text-xs font-semibold text-text-primary">
                      3. Account Connection
                    </label>
                    <button
                      type="button"
                      onClick={() => setShowConnectModal(true)}
                      className="text-[11px] font-semibold text-text-secondary hover:text-text-primary hover:underline"
                    >
                      + Connect Account
                    </button>
                  </div>

                  <select
                    value={activeNode.connectionId || ''}
                    onChange={(e) => updateActiveNode({ connectionId: e.target.value })}
                    className="w-full h-9 px-3 rounded-lg bg-surface-subtle/30 border border-border-subtle text-xs text-text-primary focus:outline-none"
                  >
                    <option value="">Use Default Workspace Connection</option>
                    {connections
                      .filter((c) => c.provider.toLowerCase() === activeNode.provider.toLowerCase())
                      .map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.displayName} ({c.externalAccountId || 'Connected'})
                        </option>
                      ))}
                  </select>
                </div>

                {/* 4. Dynamic Schema-Driven Field Mapping (if Action step) */}
                {activeNode.type === 'action' && (() => {
                  const schemaProps = activeOperation?.inputSchema?.properties;
                  const requiredFields = new Set(activeOperation?.inputSchema?.required || []);
                  const fieldEntries: [string, SchemaProperty][] = schemaProps
                    ? Object.entries(schemaProps)
                    : [
                        ['content', { type: 'string', description: 'Primary title or content' }],
                        ['description', { type: 'string', description: 'Body or description' }],
                      ];
                  const availableTokens = getAvailableTokens();
                  const targetField = focusedField && fieldEntries.some(([k]) => k === focusedField)
                    ? focusedField
                    : fieldEntries[0]?.[0] || 'content';

                  return (
                    <div className="pt-3 border-t border-border-subtle/50 flex flex-col gap-3">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-semibold text-text-primary">
                          4. Field Mapping ({activeApp.name})
                        </span>
                        <span className="text-[10px] text-text-muted font-mono">
                          Supports Tokens
                        </span>
                      </div>

                      {fieldEntries.map(([fieldKey, prop]) => {
                        const isRequired = requiredFields.has(fieldKey);
                        const isLongText = ['description', 'body', 'text', 'content', 'message'].includes(fieldKey);
                        const val = activeNode.inputMapping?.[fieldKey] ?? '';

                        return (
                          <div key={fieldKey}>
                            <div className="flex items-center justify-between mb-1">
                              <label className="text-[11px] font-semibold text-text-secondary flex items-center gap-1">
                                <span className="font-mono">{fieldKey}</span>
                                {isRequired && <span className="text-status-error">*</span>}
                              </label>
                              {focusedField === fieldKey && (
                                <span className="text-[9px] font-mono text-status-success">
                                  Active
                                </span>
                              )}
                            </div>

                            {prop.type === 'boolean' ? (
                              <label className="flex items-center gap-2 text-xs text-text-primary cursor-pointer">
                                <input
                                  type="checkbox"
                                  checked={Boolean(val)}
                                  onChange={(e) =>
                                    updateActiveNode({
                                      inputMapping: {
                                        ...(activeNode.inputMapping || {}),
                                        [fieldKey]: e.target.checked,
                                      },
                                    })
                                  }
                                />
                                <span>{prop.description || fieldKey}</span>
                              </label>
                            ) : isLongText ? (
                              <textarea
                                rows={2}
                                value={String(val)}
                                placeholder={prop.description || `Enter ${fieldKey}...`}
                                onFocus={() => setFocusedField(fieldKey)}
                                onChange={(e) =>
                                  updateActiveNode({
                                    inputMapping: {
                                      ...(activeNode.inputMapping || {}),
                                      [fieldKey]: e.target.value,
                                    },
                                  })
                                }
                                className="w-full p-2 rounded-lg bg-surface-subtle/30 border border-border-subtle font-mono text-xs text-text-primary focus:outline-none focus:border-brand-lime"
                              />
                            ) : (
                              <input
                                type={prop.type === 'number' ? 'number' : 'text'}
                                value={String(val)}
                                placeholder={prop.description || `Enter ${fieldKey}...`}
                                onFocus={() => setFocusedField(fieldKey)}
                                onChange={(e) =>
                                  updateActiveNode({
                                    inputMapping: {
                                      ...(activeNode.inputMapping || {}),
                                      [fieldKey]: e.target.value,
                                    },
                                  })
                                }
                                className="w-full h-8 px-2.5 rounded-lg bg-surface-subtle/30 border border-border-subtle font-mono text-xs text-text-primary focus:outline-none focus:border-brand-lime"
                              />
                            )}
                            {prop.description && prop.type !== 'boolean' && (
                              <p className="text-[10px] text-text-muted mt-0.5 leading-tight">
                                {prop.description}
                              </p>
                            )}
                          </div>
                        );
                      })}

                      {/* Clickable Data Tokens from Trigger & Previous Steps */}
                      {availableTokens.length > 0 && (
                        <div className="p-2.5 rounded-lg bg-surface-subtle/40 border border-border-subtle">
                          <div className="text-[10px] font-semibold text-text-secondary mb-1.5 flex items-center justify-between">
                            <span>Insert Data into <code className="font-mono text-text-primary">{targetField}</code></span>
                          </div>
                          <div className="flex flex-wrap gap-1">
                            {availableTokens.map((t, idx) => (
                              <button
                                key={`${t.token}-${idx}`}
                                type="button"
                                title={`${t.sourceLabel}: ${t.token}`}
                                onClick={() => insertToken(targetField, t.token)}
                                className="px-1.5 py-0.5 rounded bg-brand-lime-soft text-[10px] font-mono text-status-success font-semibold hover:bg-brand-lime hover:text-sidebar-bg transition-colors"
                              >
                                + {t.sourceLabel.split(' ')[0].toLowerCase()}.{t.label}
                              </button>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })()}
              </>
            ) : (
              /* Test Panel Tab */
              <div className="flex flex-col gap-4">
                <p className="text-xs text-text-secondary leading-relaxed">
                  Test dispatching the <strong className="text-text-primary capitalize">{activeNode.provider}</strong> action with mapped input and credentials:
                </p>

                <button
                  onClick={handleTestStep}
                  disabled={testing}
                  className="w-full h-9 rounded-lg bg-brand-lime hover:bg-brand-lime-hover text-sidebar-bg font-semibold text-xs transition-colors flex items-center justify-center gap-2 shadow-xs disabled:opacity-50"
                >
                  <span className="material-symbols-outlined text-[16px]">science</span>
                  <span>{testing ? 'Executing Test Call...' : 'Run Test Step'}</span>
                </button>

                {testResult && (
                  <div className="flex flex-col gap-2 mt-2">
                    <div className="flex items-center justify-between text-xs font-semibold">
                      <span
                        className={`px-2 py-0.5 rounded-full ${
                          testResult.success
                            ? 'bg-status-success-bg text-status-success'
                            : 'bg-status-error-bg text-status-error'
                        }`}
                      >
                        {testResult.success ? 'Success' : 'Failed'}
                      </span>
                      {testResult.durationMs && (
                        <span className="font-mono text-text-muted">
                          {testResult.durationMs}ms
                        </span>
                      )}
                    </div>

                    <pre className="p-3 rounded-xl bg-sidebar-bg text-sidebar-text font-mono text-[11px] overflow-x-auto max-h-64 border border-[#3A3542]">
                      {JSON.stringify(testResult, null, 2)}
                    </pre>
                  </div>
                )}
              </div>
            )}
          </div>
        </aside>
      </div>

      {/* =====================================================================
          INLINE CONNECT ACCOUNT MODAL
      ====================================================================== */}
      {showConnectModal && (
        <div className="fixed inset-0 z-50 bg-black/40 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-surface-card rounded-2xl w-full max-w-md border border-border-subtle shadow-2xl p-6 flex flex-col gap-4 animate-in fade-in zoom-in-95 duration-150">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-xl bg-surface-subtle border border-border-subtle flex items-center justify-center font-bold text-xs uppercase">
                  {activeNode.provider.slice(0, 2)}
                </div>
                <div>
                  <h3 className="font-bold text-sm text-text-primary">
                    Connect {activeApp.name} Account
                  </h3>
                  <p className="text-[11px] text-text-secondary">
                    Save credential to workspace
                  </p>
                </div>
              </div>
              <button
                onClick={() => setShowConnectModal(false)}
                className="p-1 rounded text-text-muted hover:text-text-primary"
              >
                <span className="material-symbols-outlined text-[18px]">close</span>
              </button>
            </div>

            {connectMsg && (
              <div className={`p-2.5 rounded-lg text-xs font-semibold ${
                connectMsg.includes('success')
                  ? 'bg-status-success-bg text-status-success'
                  : 'bg-status-error-bg text-status-error'
              }`}>
                {connectMsg}
              </div>
            )}

            {['github', 'slack', 'linear', 'notion'].includes(activeNode.provider) && (
              <div className="flex flex-col gap-2 pb-3 border-b border-border-subtle/60">
                <button
                  type="button"
                  onClick={() => openOAuthPopup(activeNode.provider)}
                  className="w-full h-9 rounded-lg bg-brand-lime hover:bg-brand-lime-hover text-sidebar-bg font-semibold text-xs transition-colors flex items-center justify-center gap-2 shadow-xs"
                >
                  <span className="material-symbols-outlined text-[16px]">open_in_new</span>
                  <span>Connect with {activeApp.name} OAuth</span>
                </button>
                <span className="text-[10px] text-center text-text-muted">
                  or enter personal access token below
                </span>
              </div>
            )}

            <form onSubmit={handleInlineConnect} className="flex flex-col gap-3">
              <label className="text-xs font-semibold text-text-primary">
                {activeNode.provider === 'discord' ? 'Discord Bot Token' : 'API Token / Personal Access Key'}
              </label>
              <input
                type="text"
                placeholder="Account Label (e.g. Work GitHub, Personal Slack)"
                value={connectLabel}
                onChange={(e) => setConnectLabel(e.target.value)}
                className="w-full h-9 px-3 rounded-lg bg-surface-subtle/30 border border-border-subtle text-xs text-text-primary focus:outline-none"
              />
              <input
                type="password"
                required
                placeholder="Paste token here..."
                value={connectToken}
                onChange={(e) => setConnectToken(e.target.value)}
                className="w-full h-9 px-3 rounded-lg bg-surface-subtle/30 border border-border-subtle text-xs font-mono text-text-primary focus:outline-none"
              />
              <p className="text-[10px] text-text-muted">
                Encrypted at rest with AES-256-GCM.
              </p>

              <div className="flex justify-end gap-2 mt-2">
                <button
                  type="button"
                  onClick={() => setShowConnectModal(false)}
                  className="px-3 py-1.5 rounded-lg bg-surface-subtle text-xs font-semibold text-text-primary"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={connecting}
                  className="px-4 py-1.5 rounded-lg bg-brand-lime hover:bg-brand-lime-hover text-sidebar-bg font-semibold text-xs disabled:opacity-50"
                >
                  {connecting ? 'Connecting...' : 'Save Connection'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* =====================================================================
          PUBLISH MODAL
      ====================================================================== */}
      {showPublishModal && (
        <div className="fixed inset-0 z-50 bg-black/40 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-surface-card rounded-2xl w-full max-w-md border border-border-subtle shadow-2xl p-6 flex flex-col gap-4 animate-in fade-in zoom-in-95 duration-150">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-brand-lime-soft text-status-success flex items-center justify-center">
                <span className="material-symbols-outlined text-[24px]">
                  rocket_launch
                </span>
              </div>
              <div>
                <h3 className="font-bold text-base text-text-primary">
                  Publish Workflow
                </h3>
                <p className="text-xs text-text-secondary">
                  Ready to activate live execution
                </p>
              </div>
            </div>

            <p className="text-xs text-text-secondary leading-relaxed">
              When published, this workflow will listen for incoming events from{' '}
              <strong className="text-text-primary capitalize">{triggerNode.provider}</strong>{' '}
              and execute actions on{' '}
              <strong className="text-text-primary capitalize">
                {actionNodes.map((a) => a.provider).filter(Boolean).join(', ') || 'configured actions'}
              </strong>.
            </p>

            <div className="p-3 rounded-lg bg-surface-subtle font-mono text-[11px] text-text-secondary flex items-center justify-between">
              <span>Webhook Endpoint:</span>
              <span className="font-semibold text-text-primary">
                /webhooks/{triggerNode.provider}
              </span>
            </div>

            <div className="flex justify-end gap-3 mt-2">
              <button
                type="button"
                onClick={() => setShowPublishModal(false)}
                className="px-4 py-2 rounded-lg bg-surface-subtle text-xs font-semibold text-text-primary"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  handleSave(true);
                  setShowPublishModal(false);
                }}
                className="px-4 py-2 rounded-lg bg-brand-lime hover:bg-brand-lime-hover text-sidebar-bg text-xs font-semibold shadow-xs"
              >
                Publish & Activate
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
